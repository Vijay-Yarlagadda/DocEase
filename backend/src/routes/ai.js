import { Router } from 'express'
import { admin, getAdminDb } from '../config/firebase.js'
import { requireAuth, requireRole, forbidMedicalAdminAccess } from '../middleware/auth.js'
import { logDocumentEvent } from '../services/auditService.js'

const router = Router()

const DOCUMENTS_COLLECTION = 'documents'
const PERMISSIONS_COLLECTION = 'documentPermissions'

const VALID_CATEGORIES = {
  prescription: 'Prescription',
  lab_report: 'Laboratory Report',
  xray: 'X-Ray',
  medical_scan: 'Medical Scan',
  other: 'Other Medical Document',
}

const getAiBaseUrl = () => (process.env.AI_SERVICE_URL || 'http://localhost:8000').replace(/\/+$/, '')
const getAiTimeoutMs = () => Number(process.env.AI_SERVICE_TIMEOUT_MS) || 120000

const permissionId = (documentId, doctorId) => `${documentId}_${doctorId}`

const isPermissionExpired = (perm) => {
  if (!perm?.expiresAt) return false
  const exp = perm.expiresAt?.toDate ? perm.expiresAt.toDate() : new Date(perm.expiresAt)
  return Number.isFinite(exp.getTime()) && exp.getTime() <= Date.now()
}

// Block Hospital Admin and Super Admin from ALL AI medical document endpoints
router.use(requireAuth, forbidMedicalAdminAccess)

/**
 * GET /api/ai/status
 * Reports whether the Python AI microservice is reachable and which models are ready.
 */
router.get('/status', async (req, res) => {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 5000)
  try {
    const response = await fetch(`${getAiBaseUrl()}/health`, { signal: controller.signal })
    const data = await response.json()
    return res.status(response.ok ? 200 : 502).json({
      success: response.ok,
      online: response.ok,
      details: data,
    })
  } catch (err) {
    return res.status(200).json({
      success: true,
      online: false,
      error: 'AI microservice is offline. Start uvicorn in ai-service/ on port 8000.',
    })
  } finally {
    clearTimeout(timer)
  }
})

/**
 * POST /api/ai/analyze/:docId
 * Runs CLIP (Zero-Shot) -> EasyOCR -> Field Extraction -> FLAN-T5 on a document stored in Cloudinary
 * and saves results on documents/{docId} WITHOUT altering the original file.
 */
router.post('/analyze/:docId', requireRole('patient', 'doctor'), async (req, res) => {
  const db = getAdminDb()
  const { docId } = req.params
  const docRef = db.collection(DOCUMENTS_COLLECTION).doc(docId)

  try {
    const docSnap = await docRef.get()
    if (!docSnap.exists) {
      return res.status(404).json({ success: false, error: 'Document not found.' })
    }

    const docData = docSnap.data() || {}
    const isOwner = req.user.role === 'patient' && docData.patientUid === req.user.uid

    if (!isOwner) {
      if (req.user.role !== 'doctor') {
        return res.status(403).json({ success: false, error: 'Not authorized to process this document.' })
      }
      const permSnap = await db.collection(PERMISSIONS_COLLECTION).doc(permissionId(docId, req.user.uid)).get()
      if (permSnap.exists) {
        const p = permSnap.data() || {}
        if (p.status !== 'active' || isPermissionExpired(p)) {
          return res.status(403).json({ success: false, error: 'Document access permission is inactive or expired.' })
        }
      } else if (docData.doctorId !== req.user.uid && !(docData.sharedWith || []).includes(req.user.uid)) {
        return res.status(403).json({ success: false, error: 'Not authorized to access this document.' })
      }
    }

    if (!docData.fileUrl) {
      return res.status(400).json({ success: false, error: 'Document has no fileUrl to analyze.' })
    }

    await docRef.update({
      aiStatus: 'processing',
      aiError: null,
      aiUpdatedAt: admin.firestore.FieldValue.serverTimestamp(),
    })

    const headers = { 'Content-Type': 'application/json' }
    if (process.env.AI_SERVICE_API_KEY) {
      headers['X-AI-API-Key'] = process.env.AI_SERVICE_API_KEY
    }

    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), getAiTimeoutMs())
    let aiResponse
    let aiPayload
    try {
      aiResponse = await fetch(`${getAiBaseUrl()}/analyze`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          fileUrl: docData.fileUrl,
          fileName: docData.fileName || '',
          mimeType: docData.mimeType || '',
        }),
        signal: controller.signal,
      })
      aiPayload = await aiResponse.json()
    } finally {
      clearTimeout(timer)
    }

    if (!aiResponse.ok || !aiPayload?.success) {
      const errorMsg = aiPayload?.detail || aiPayload?.error || `AI service returned HTTP ${aiResponse.status}`
      await docRef.update({
        aiStatus: 'failed',
        aiError: errorMsg,
        aiUpdatedAt: admin.firestore.FieldValue.serverTimestamp(),
      })
      return res.status(502).json({ success: false, error: errorMsg })
    }

    const classification = aiPayload.classification || {}
    const predictedCategory = VALID_CATEGORIES[classification.category] ? classification.category : 'other'

    const updates = {
      aiStatus: 'completed',
      aiError: null,
      aiProcessedAt: admin.firestore.FieldValue.serverTimestamp(),
      aiUpdatedAt: admin.firestore.FieldValue.serverTimestamp(),
      aiResult: {
        processingTimeMs: aiPayload.processingTimeMs || 0,
        pageCount: aiPayload.pageCount || 1,
        classification,
        ocr: aiPayload.ocr || {},
        summary: aiPayload.summary || {},
      },
      categoryConfidence: Number(classification.confidence || 0),
      categoryNeedsReview: Boolean(classification.needsManualReview),
    }

    // Preserve manual user override if already set
    if (!docData.categoryOverride) {
      updates.category = predictedCategory
      updates.categoryLabel = VALID_CATEGORIES[predictedCategory]
    }

    await docRef.update(updates)

    await logDocumentEvent({
      documentId: docId,
      documentName: docData.fileName || 'Medical Document',
      patientUid: docData.patientUid,
      actorUid: req.user.uid,
      actorName: req.user.name || req.user.email,
      actorRole: req.user.role,
      action: 'AI_PROCESSED',
      metadata: {
        predictedCategory,
        confidence: classification.confidence || 0,
        modelTrained: Boolean(classification.modelTrained),
        processingTimeMs: aiPayload.processingTimeMs || 0,
      },
    })

    const updatedSnap = await docRef.get()
    return res.json({
      success: true,
      document: { id: updatedSnap.id, ...updatedSnap.data() },
    })
  } catch (err) {
    const isAbort = err?.name === 'AbortError'
    const message = isAbort
      ? 'AI processing timed out. First-time model downloads can take a couple minutes — please retry.'
      : err?.cause?.code === 'ECONNREFUSED' || err?.message?.includes('fetch failed')
        ? 'Could not reach the Python AI service on port 8000. Start it with uvicorn in ai-service/.'
        : err.message || 'AI analysis failed.'

    await docRef.update({
      aiStatus: 'failed',
      aiError: message,
      aiUpdatedAt: admin.firestore.FieldValue.serverTimestamp(),
    }).catch(() => {})

    return res.status(502).json({ success: false, error: message })
  }
})

/**
 * PATCH /api/ai/category/:docId
 * Human-in-the-loop manual category override by the owning patient.
 */
router.patch('/category/:docId', requireRole('patient'), async (req, res) => {
  try {
    const db = getAdminDb()
    const { docId } = req.params
    const { category } = req.body || {}

    if (!category || !VALID_CATEGORIES[category]) {
      return res.status(400).json({
        success: false,
        error: `Invalid category. Allowed: ${Object.keys(VALID_CATEGORIES).join(', ')}.`,
      })
    }

    const docRef = db.collection(DOCUMENTS_COLLECTION).doc(docId)
    const docSnap = await docRef.get()
    if (!docSnap.exists) {
      return res.status(404).json({ success: false, error: 'Document not found.' })
    }

    const docData = docSnap.data() || {}
    if (docData.patientUid !== req.user.uid) {
      return res.status(403).json({ success: false, error: 'Only the owning patient can update document category.' })
    }

    await docRef.update({
      category,
      categoryLabel: VALID_CATEGORIES[category],
      categoryOverride: true,
      categoryNeedsReview: false,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    })

    await logDocumentEvent({
      documentId: docId,
      documentName: docData.fileName || 'Medical Document',
      patientUid: req.user.uid,
      actorUid: req.user.uid,
      actorName: req.user.name || req.user.email,
      actorRole: 'patient',
      action: 'CATEGORY_UPDATED',
      metadata: { category, categoryLabel: VALID_CATEGORIES[category] },
    })

    return res.json({
      success: true,
      category,
      categoryLabel: VALID_CATEGORIES[category],
    })
  } catch (err) {
    console.error('[AI Route] category update error:', err)
    return res.status(500).json({ success: false, error: 'Failed to update category.' })
  }
})

/**
 * PATCH /api/ai/ocr-text/:docId
 * Stores patient-verified OCR text separately so raw AI OCR output stays preserved.
 */
router.patch('/ocr-text/:docId', requireRole('patient'), async (req, res) => {
  try {
    const db = getAdminDb()
    const { docId } = req.params
    const { verifiedText } = req.body || {}

    if (typeof verifiedText !== 'string') {
      return res.status(400).json({ success: false, error: 'verifiedText string is required.' })
    }

    const docRef = db.collection(DOCUMENTS_COLLECTION).doc(docId)
    const docSnap = await docRef.get()
    if (!docSnap.exists) {
      return res.status(404).json({ success: false, error: 'Document not found.' })
    }

    if (docSnap.data().patientUid !== req.user.uid) {
      return res.status(403).json({ success: false, error: 'Only the owning patient can edit verified text.' })
    }

    await docRef.update({
      verifiedOcrText: verifiedText,
      ocrVerifiedAt: admin.firestore.FieldValue.serverTimestamp(),
    })

    return res.json({ success: true, verifiedOcrText: verifiedText })
  } catch (err) {
    console.error('[AI Route] ocr-text update error:', err)
    return res.status(500).json({ success: false, error: 'Failed to save verified OCR text.' })
  }
})

export default router
