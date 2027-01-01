import { Router } from 'express'
import { admin, getAdminDb } from '../config/firebase.js'
import { requireAuth, requireRole, forbidMedicalAdminAccess } from '../middleware/auth.js'
import { logDocumentEvent, getPatientAuditLogs } from '../services/auditService.js'
import { sendDocumentUploadNotification } from '../services/emailService.js'

const router = Router()

const DOCUMENTS_COLLECTION = 'documents'
const PERMISSIONS_COLLECTION = 'documentPermissions'
const DOCTORS_COLLECTION = 'doctors'
const APPOINTMENTS_COLLECTION = 'appointments'
const NOTIFICATIONS_COLLECTION = 'notifications'

const DURATION_MS = {
  '24h': 24 * 60 * 60 * 1000,
  '7d': 7 * 24 * 60 * 60 * 1000,
  '30d': 30 * 24 * 60 * 60 * 1000,
  until_revoked: null,
}

const permissionId = (documentId, doctorId) => `${documentId}_${doctorId}`

const toIso = (val) => {
  if (!val) return null
  if (typeof val === 'string') return val
  if (val?.toDate) return val.toDate().toISOString()
  if (val instanceof Date) return val.toISOString()
  return null
}

const isPermissionExpired = (perm) => {
  if (!perm?.expiresAt) return false
  const expDate = perm.expiresAt?.toDate ? perm.expiresAt.toDate() : new Date(perm.expiresAt)
  return Number.isFinite(expDate.getTime()) && expDate.getTime() <= Date.now()
}

const serializeDoc = (docSnap) => {
  const data = docSnap.data() || {}
  return {
    id: docSnap.id,
    ...data,
    uploadedAtIso: toIso(data.uploadedAt),
  }
}

// Every route under /api/documents requires auth AND blocks Hospital Admin / Super Admin
router.use(requireAuth, forbidMedicalAdminAccess)

/**
 * GET /api/documents/authorized-doctors
 * Returns doctors the authenticated patient has appointments with (for sharing UI).
 */
router.get('/authorized-doctors', requireRole('patient'), async (req, res) => {
  try {
    const db = getAdminDb()
    const apptsSnap = await db
      .collection(APPOINTMENTS_COLLECTION)
      .where('patientId', '==', req.user.uid)
      .get()

    const doctorIds = new Set()
    apptsSnap.docs.forEach((d) => {
      const data = d.data() || {}
      if (data.doctorId) doctorIds.add(data.doctorId)
    })

    if (doctorIds.size === 0) {
      return res.json({ success: true, doctors: [] })
    }

    const doctors = []
    for (const docId of doctorIds) {
      const docSnap = await db.collection(DOCTORS_COLLECTION).doc(docId).get()
      if (docSnap.exists) {
        const d = docSnap.data() || {}
        if (d.active !== false) {
          doctors.push({
            id: docSnap.id,
            name: d.name || d.fullName || 'Doctor',
            specialization: d.specialization || 'General Physician',
            hospitalId: d.hospitalId || '',
            email: d.email || '',
          })
        }
      }
    }

    return res.json({ success: true, doctors })
  } catch (err) {
    console.error('[Documents] authorized-doctors error:', err)
    return res.status(500).json({ success: false, error: 'Failed to load doctors.' })
  }
})

/**
 * GET /api/documents/audit-logs
 * Returns immutable audit logs for the owning patient (optionally filtered by ?documentId=).
 */
router.get('/audit-logs', requireRole('patient'), async (req, res) => {
  try {
    const documentId = typeof req.query.documentId === 'string' && req.query.documentId.trim()
      ? req.query.documentId.trim()
      : null
    const logs = await getPatientAuditLogs(req.user.uid, documentId, 150)
    return res.json({ success: true, logs })
  } catch (err) {
    console.error('[Documents] audit-logs error:', err)
    return res.status(500).json({ success: false, error: 'Failed to load audit logs.' })
  }
})

/**
 * GET /api/documents/shared-with-me
 * Returns documents currently authorized for the authenticated doctor.
 * Automatically filters out revoked and expired permissions server-side.
 */
router.get('/shared-with-me', requireRole('doctor'), async (req, res) => {
  try {
    const db = getAdminDb()
    const doctorUid = req.user.uid
    const docsMap = new Map()

    // 1. Explicit consent permissions
    const permSnap = await db
      .collection(PERMISSIONS_COLLECTION)
      .where('doctorId', '==', doctorUid)
      .where('status', '==', 'active')
      .get()

    for (const pSnap of permSnap.docs) {
      const perm = pSnap.data() || {}
      if (isPermissionExpired(perm)) {
        // Lazily expire & remove doctor from sharedWith
        await pSnap.ref.update({
          status: 'expired',
          expiredAt: admin.firestore.FieldValue.serverTimestamp(),
        })
        await db.collection(DOCUMENTS_COLLECTION).doc(perm.documentId).update({
          sharedWith: admin.firestore.FieldValue.arrayRemove(doctorUid),
        }).catch(() => {})
        continue
      }

      const docSnap = await db.collection(DOCUMENTS_COLLECTION).doc(perm.documentId).get()
      if (!docSnap.exists) continue
      const serialized = serializeDoc(docSnap)
      docsMap.set(docSnap.id, {
        ...serialized,
        shareStatus: 'active',
        sharedAtIso: toIso(perm.grantedAt),
        expiresAtIso: toIso(perm.expiresAt),
        duration: perm.duration || 'until_revoked',
      })
    }

    // 2. Documents directly uploaded by this doctor or linked via appointment with legacy flow
    const directSnap = await db
      .collection(DOCUMENTS_COLLECTION)
      .where('doctorId', '==', doctorUid)
      .get()

    for (const dSnap of directSnap.docs) {
      if (docsMap.has(dSnap.id)) continue
      const data = dSnap.data() || {}

      // If an explicit permission record exists and is revoked/expired, enforce it strictly!
      const pCheck = await db.collection(PERMISSIONS_COLLECTION).doc(permissionId(dSnap.id, doctorUid)).get()
      if (pCheck.exists) {
        const pData = pCheck.data() || {}
        if (pData.status === 'revoked' || pData.status === 'expired' || isPermissionExpired(pData)) {
          continue
        }
      }

      docsMap.set(dSnap.id, {
        ...serializeDoc(dSnap),
        shareStatus: data.uploadedByRole === 'doctor' ? 'authored' : 'appointment_linked',
        expiresAtIso: null,
        duration: 'until_revoked',
      })
    }

    const documents = Array.from(docsMap.values()).sort((a, b) =>
      (b.uploadedAtIso || '').localeCompare(a.uploadedAtIso || '')
    )

    return res.json({ success: true, documents })
  } catch (err) {
    console.error('[Documents] shared-with-me error:', err)
    return res.status(500).json({ success: false, error: 'Failed to load shared documents.' })
  }
})

/**
 * POST /api/documents/bulk-share
 * Patient grants access to multiple selected documents for one specific doctor in a single action.
 */
router.post('/bulk-share', requireRole('patient'), async (req, res) => {
  try {
    const db = getAdminDb()
    const { documentIds, doctorId, duration = '7d' } = req.body || {}

    if (!Array.isArray(documentIds) || documentIds.length === 0) {
      return res.status(400).json({ success: false, error: 'Select at least one document to share.' })
    }
    if (documentIds.length > 50) {
      return res.status(400).json({ success: false, error: 'Cannot share more than 50 documents at once.' })
    }
    if (!doctorId || typeof doctorId !== 'string') {
      return res.status(400).json({ success: false, error: 'doctorId is required.' })
    }
    if (!Object.prototype.hasOwnProperty.call(DURATION_MS, duration)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid duration. Allowed: 24h, 7d, 30d, until_revoked.',
      })
    }

    const doctorSnap = await db.collection(DOCTORS_COLLECTION).doc(doctorId).get()
    if (!doctorSnap.exists || doctorSnap.data()?.active === false) {
      return res.status(404).json({ success: false, error: 'Selected doctor was not found or is inactive.' })
    }
    const doctorData = doctorSnap.data() || {}
    const ms = DURATION_MS[duration]
    const expiresAt = ms ? admin.firestore.Timestamp.fromMillis(Date.now() + ms) : null

    const shared = []
    const skipped = []

    for (const docId of [...new Set(documentIds)]) {
      const docRef = db.collection(DOCUMENTS_COLLECTION).doc(docId)
      const docSnap = await docRef.get()
      if (!docSnap.exists) {
        skipped.push({ docId, reason: 'not_found' })
        continue
      }
      const docData = docSnap.data() || {}
      if (docData.patientUid !== req.user.uid) {
        skipped.push({ docId, reason: 'not_owner' })
        continue
      }

      const permRef = db.collection(PERMISSIONS_COLLECTION).doc(permissionId(docId, doctorId))
      await permRef.set({
        documentId: docId,
        documentName: docData.fileName || 'Medical Document',
        patientUid: req.user.uid,
        doctorId,
        doctorName: doctorData.name || 'Doctor',
        doctorSpecialization: doctorData.specialization || '',
        duration,
        status: 'active',
        grantedAt: admin.firestore.FieldValue.serverTimestamp(),
        expiresAt,
        revokedAt: null,
      })

      await docRef.update({
        sharedWith: admin.firestore.FieldValue.arrayUnion(doctorId),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      })

      await logDocumentEvent({
        documentId: docId,
        documentName: docData.fileName || 'Medical Document',
        patientUid: req.user.uid,
        actorUid: req.user.uid,
        actorName: req.user.name || req.user.email,
        actorRole: 'patient',
        action: 'SHARED',
        targetUid: doctorId,
        targetName: doctorData.name || 'Doctor',
        metadata: {
          duration,
          bulk: true,
          expiresAt: expiresAt ? expiresAt.toDate().toISOString() : null,
        },
      })

      shared.push(docId)
    }

    if (shared.length > 0) {
      db.collection(NOTIFICATIONS_COLLECTION).add({
        recipientId: doctorId,
        type: 'document',
        title: `${shared.length} Medical ${shared.length === 1 ? 'Record' : 'Records'} Shared`,
        message: `${req.user.name || 'A patient'} granted you access to ${shared.length} medical ${shared.length === 1 ? 'document' : 'documents'}.`,
        link: '/doctor/records',
        read: false,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      }).catch((e) => console.warn('[Documents] bulk notification skipped:', e.message))

      if (doctorData.email) {
        sendDocumentUploadNotification(doctorData.email, doctorData.name, req.user.name || 'A patient')
          .catch((e) => console.warn('[Documents] bulk email skipped:', e.message))
      }
    }

    return res.status(200).json({
      success: true,
      sharedCount: shared.length,
      sharedIds: shared,
      skipped,
    })
  } catch (err) {
    console.error('[Documents] bulk-share error:', err)
    return res.status(500).json({ success: false, error: 'Failed to share selected documents.' })
  }
})

/**
 * GET /api/documents/:docId/permissions
 * Patient views all sharing permissions for their document.
 */
router.get('/:docId/permissions', requireRole('patient'), async (req, res) => {
  try {
    const db = getAdminDb()
    const { docId } = req.params
    const docSnap = await db.collection(DOCUMENTS_COLLECTION).doc(docId).get()

    if (!docSnap.exists) {
      return res.status(404).json({ success: false, error: 'Document not found.' })
    }
    if (docSnap.data().patientUid !== req.user.uid) {
      return res.status(403).json({ success: false, error: 'Only the document owner can view permissions.' })
    }

    const permSnap = await db
      .collection(PERMISSIONS_COLLECTION)
      .where('documentId', '==', docId)
      .get()

    const permissions = []
    for (const p of permSnap.docs) {
      const data = p.data() || {}
      let status = data.status || 'active'
      if (status === 'active' && isPermissionExpired(data)) {
        status = 'expired'
        await p.ref.update({ status: 'expired' })
        await docSnap.ref.update({
          sharedWith: admin.firestore.FieldValue.arrayRemove(data.doctorId),
        }).catch(() => {})
      }
      permissions.push({
        id: p.id,
        documentId: data.documentId,
        doctorId: data.doctorId,
        doctorName: data.doctorName || 'Doctor',
        doctorSpecialization: data.doctorSpecialization || '',
        duration: data.duration || 'until_revoked',
        status,
        grantedAtIso: toIso(data.grantedAt),
        expiresAtIso: toIso(data.expiresAt),
        revokedAtIso: toIso(data.revokedAt),
      })
    }

    permissions.sort((a, b) => (b.grantedAtIso || '').localeCompare(a.grantedAtIso || ''))
    return res.json({ success: true, permissions })
  } catch (err) {
    console.error('[Documents] permissions error:', err)
    return res.status(500).json({ success: false, error: 'Failed to load document permissions.' })
  }
})

/**
 * POST /api/documents/:docId/share
 * Patient grants time-limited or revocable access to an authorized doctor.
 */
router.post('/:docId/share', requireRole('patient'), async (req, res) => {
  try {
    const db = getAdminDb()
    const { docId } = req.params
    const { doctorId, duration = '7d' } = req.body || {}

    if (!doctorId || typeof doctorId !== 'string') {
      return res.status(400).json({ success: false, error: 'doctorId is required.' })
    }
    if (!Object.prototype.hasOwnProperty.call(DURATION_MS, duration)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid duration. Allowed: 24h, 7d, 30d, until_revoked.',
      })
    }

    const docRef = db.collection(DOCUMENTS_COLLECTION).doc(docId)
    const docSnap = await docRef.get()
    if (!docSnap.exists) {
      return res.status(404).json({ success: false, error: 'Document not found.' })
    }

    const docData = docSnap.data() || {}
    if (docData.patientUid !== req.user.uid) {
      return res.status(403).json({ success: false, error: 'Only the owning patient can share this document.' })
    }

    const doctorSnap = await db.collection(DOCTORS_COLLECTION).doc(doctorId).get()
    if (!doctorSnap.exists || doctorSnap.data()?.active === false) {
      return res.status(404).json({ success: false, error: 'Selected doctor was not found or is inactive.' })
    }
    const doctorData = doctorSnap.data() || {}

    const ms = DURATION_MS[duration]
    const expiresAt = ms ? admin.firestore.Timestamp.fromMillis(Date.now() + ms) : null

    const permRef = db.collection(PERMISSIONS_COLLECTION).doc(permissionId(docId, doctorId))
    await permRef.set({
      documentId: docId,
      documentName: docData.fileName || 'Medical Document',
      patientUid: req.user.uid,
      doctorId,
      doctorName: doctorData.name || 'Doctor',
      doctorSpecialization: doctorData.specialization || '',
      duration,
      status: 'active',
      grantedAt: admin.firestore.FieldValue.serverTimestamp(),
      expiresAt,
      revokedAt: null,
    })

    await docRef.update({
      sharedWith: admin.firestore.FieldValue.arrayUnion(doctorId),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    })

    await logDocumentEvent({
      documentId: docId,
      documentName: docData.fileName || 'Medical Document',
      patientUid: req.user.uid,
      actorUid: req.user.uid,
      actorName: req.user.name || req.user.email,
      actorRole: 'patient',
      action: 'SHARED',
      targetUid: doctorId,
      targetName: doctorData.name || 'Doctor',
      metadata: {
        duration,
        expiresAt: expiresAt ? expiresAt.toDate().toISOString() : null,
      },
    })

    // Non-blocking in-app notification + Resend email
    db.collection(NOTIFICATIONS_COLLECTION).add({
      recipientId: doctorId,
      type: 'document',
      title: 'Medical Record Shared',
      message: `${req.user.name || 'A patient'} shared "${docData.fileName || 'a document'}" with you.`,
      link: '/doctor/records',
      read: false,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    }).catch((e) => console.warn('[Documents] notification skipped:', e.message))

    if (doctorData.email) {
      sendDocumentUploadNotification(doctorData.email, doctorData.name, req.user.name || 'A patient')
        .catch((e) => console.warn('[Documents] email skipped:', e.message))
    }

    return res.status(200).json({
      success: true,
      permission: {
        id: permRef.id,
        documentId: docId,
        doctorId,
        doctorName: doctorData.name || 'Doctor',
        doctorSpecialization: doctorData.specialization || '',
        duration,
        status: 'active',
        expiresAtIso: expiresAt ? expiresAt.toDate().toISOString() : null,
      },
    })
  } catch (err) {
    console.error('[Documents] share error:', err)
    return res.status(500).json({ success: false, error: 'Failed to share document.' })
  }
})

/**
 * POST /api/documents/:docId/revoke
 * Patient immediately revokes a doctor's access to a document.
 */
router.post('/:docId/revoke', requireRole('patient'), async (req, res) => {
  try {
    const db = getAdminDb()
    const { docId } = req.params
    const { doctorId } = req.body || {}

    if (!doctorId || typeof doctorId !== 'string') {
      return res.status(400).json({ success: false, error: 'doctorId is required.' })
    }

    const docRef = db.collection(DOCUMENTS_COLLECTION).doc(docId)
    const docSnap = await docRef.get()
    if (!docSnap.exists) {
      return res.status(404).json({ success: false, error: 'Document not found.' })
    }

    const docData = docSnap.data() || {}
    if (docData.patientUid !== req.user.uid) {
      return res.status(403).json({ success: false, error: 'Only the owning patient can revoke access.' })
    }

    const permRef = db.collection(PERMISSIONS_COLLECTION).doc(permissionId(docId, doctorId))
    const permSnap = await permRef.get()
    const doctorName = permSnap.exists ? permSnap.data().doctorName || 'Doctor' : 'Doctor'

    await permRef.set(
      {
        documentId: docId,
        patientUid: req.user.uid,
        doctorId,
        doctorName,
        status: 'revoked',
        revokedAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    )

    await docRef.update({
      sharedWith: admin.firestore.FieldValue.arrayRemove(doctorId),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    })

    await logDocumentEvent({
      documentId: docId,
      documentName: docData.fileName || 'Medical Document',
      patientUid: req.user.uid,
      actorUid: req.user.uid,
      actorName: req.user.name || req.user.email,
      actorRole: 'patient',
      action: 'REVOKED',
      targetUid: doctorId,
      targetName: doctorName,
    })

    return res.json({ success: true, message: 'Access revoked successfully.' })
  } catch (err) {
    console.error('[Documents] revoke error:', err)
    return res.status(500).json({ success: false, error: 'Failed to revoke access.' })
  }
})

/**
 * GET /api/documents/:docId/access?mode=view|download
 * Backend-verified access gate + immutable audit logging.
 */
router.get('/:docId/access', requireRole('patient', 'doctor'), async (req, res) => {
  try {
    const db = getAdminDb()
    const { docId } = req.params
    const mode = req.query.mode === 'download' ? 'download' : 'view'

    const docRef = db.collection(DOCUMENTS_COLLECTION).doc(docId)
    const docSnap = await docRef.get()
    if (!docSnap.exists) {
      return res.status(404).json({ success: false, error: 'Document not found.' })
    }

    const docData = docSnap.data() || {}
    const isOwner = req.user.role === 'patient' && docData.patientUid === req.user.uid

    if (!isOwner) {
      // Doctor must have active non-expired permission OR be legacy/authored doctor without revoked permission
      const permRef = db.collection(PERMISSIONS_COLLECTION).doc(permissionId(docId, req.user.uid))
      const permSnap = await permRef.get()

      if (permSnap.exists) {
        const perm = permSnap.data() || {}
        if (perm.status === 'revoked') {
          return res.status(403).json({
            success: false,
            error: 'Access to this medical record has been revoked by the patient.',
          })
        }
        if (perm.status === 'expired' || isPermissionExpired(perm)) {
          await permRef.update({ status: 'expired' }).catch(() => {})
          await docRef.update({ sharedWith: admin.firestore.FieldValue.arrayRemove(req.user.uid) }).catch(() => {})
          await logDocumentEvent({
            documentId: docId,
            documentName: docData.fileName || 'Medical Document',
            patientUid: docData.patientUid,
            actorUid: req.user.uid,
            actorName: req.user.name || req.user.email,
            actorRole: 'doctor',
            action: 'ACCESS_DENIED_EXPIRED',
          })
          return res.status(403).json({
            success: false,
            error: 'Your temporary access to this medical record has expired.',
          })
        }
      } else {
        const isDirectLink = docData.doctorId === req.user.uid
        const inSharedWith = Array.isArray(docData.sharedWith) && docData.sharedWith.includes(req.user.uid)
        if (!isDirectLink && !inSharedWith) {
          return res.status(403).json({
            success: false,
            error: 'You are not authorized to access this medical record.',
          })
        }
      }
    }

    await logDocumentEvent({
      documentId: docId,
      documentName: docData.fileName || 'Medical Document',
      patientUid: docData.patientUid,
      actorUid: req.user.uid,
      actorName: req.user.name || req.user.email,
      actorRole: req.user.role,
      action: mode === 'download' ? 'DOWNLOADED' : 'VIEWED',
    })

    return res.json({
      success: true,
      document: serializeDoc(docSnap),
    })
  } catch (err) {
    console.error('[Documents] access error:', err)
    return res.status(500).json({ success: false, error: 'Failed to verify document access.' })
  }
})

/**
 * DELETE /api/documents/:docId
 * Patient owner deletes document and cleans up associated permissions while preserving audit log.
 */
router.delete('/:docId', requireRole('patient'), async (req, res) => {
  try {
    const db = getAdminDb()
    const { docId } = req.params
    const docRef = db.collection(DOCUMENTS_COLLECTION).doc(docId)
    const docSnap = await docRef.get()

    if (!docSnap.exists) {
      return res.status(404).json({ success: false, error: 'Document not found.' })
    }

    const docData = docSnap.data() || {}
    if (docData.patientUid !== req.user.uid) {
      return res.status(403).json({ success: false, error: 'Only the owning patient can delete this document.' })
    }

    const permsSnap = await db.collection(PERMISSIONS_COLLECTION).where('documentId', '==', docId).get()
    const batch = db.batch()
    permsSnap.docs.forEach((p) => batch.delete(p.ref))
    batch.delete(docRef)
    await batch.commit()

    await logDocumentEvent({
      documentId: docId,
      documentName: docData.fileName || 'Medical Document',
      patientUid: req.user.uid,
      actorUid: req.user.uid,
      actorName: req.user.name || req.user.email,
      actorRole: 'patient',
      action: 'DELETED',
    })

    return res.json({ success: true, message: 'Document deleted successfully.' })
  } catch (err) {
    console.error('[Documents] delete error:', err)
    return res.status(500).json({ success: false, error: 'Failed to delete document.' })
  }
})

export default router
