import { admin, getAdminDb } from '../config/firebase.js'

const AUDIT_LOGS_COLLECTION = 'auditLogs'

/**
 * Append-only immutable audit log writer.
 * Must only be called from the backend (Firestore rules block client writes).
 */
export async function logDocumentEvent({
  documentId,
  documentName = '',
  patientUid,
  actorUid,
  actorName = '',
  actorRole = '',
  action, // SHARED | REVOKED | VIEWED | DOWNLOADED | DELETED | ACCESS_DENIED_EXPIRED | AI_PROCESSED | CATEGORY_UPDATED
  targetUid = null,
  targetName = '',
  metadata = {},
}) {
  try {
    const db = getAdminDb()
    const docRef = await db.collection(AUDIT_LOGS_COLLECTION).add({
      documentId: documentId || '',
      documentName: documentName || '',
      patientUid: patientUid || '',
      actorUid: actorUid || '',
      actorName: actorName || '',
      actorRole: actorRole || '',
      action,
      targetUid,
      targetName,
      metadata,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    })
    return docRef.id
  } catch (err) {
    console.error('[AuditService] Failed to write audit log:', err.message)
    return null
  }
}

export async function getPatientAuditLogs(patientUid, documentId = null, limitCount = 100) {
  const db = getAdminDb()
  let queryRef = db.collection(AUDIT_LOGS_COLLECTION).where('patientUid', '==', patientUid)

  if (documentId) {
    queryRef = queryRef.where('documentId', '==', documentId)
  }

  const snap = await queryRef.get()
  const logs = snap.docs.map((d) => {
    const data = d.data() || {}
    return {
      id: d.id,
      ...data,
      createdAtIso: data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : null,
    }
  })

  // Sort newest first in memory to avoid requiring composite Firestore indexes
  logs.sort((a, b) => (b.createdAtIso || '').localeCompare(a.createdAtIso || ''))
  return logs.slice(0, limitCount)
}
