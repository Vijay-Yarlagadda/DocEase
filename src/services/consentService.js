import api from './api'

export const getAuthorizedDoctors = async () => {
  const res = await api.get('/documents/authorized-doctors')
  return res.data.doctors || []
}

export const getDocumentPermissions = async (docId) => {
  const res = await api.get(`/documents/${docId}/permissions`)
  return res.data.permissions || []
}

export const shareDocument = async (docId, doctorId, duration = '7d') => {
  const res = await api.post(`/documents/${docId}/share`, { doctorId, duration })
  return res.data.permission
}

export const bulkShareDocuments = async (documentIds, doctorId, duration = '7d') => {
  const res = await api.post('/documents/bulk-share', { documentIds, doctorId, duration })
  return res.data
}

export const revokeDocumentAccess = async (docId, doctorId) => {
  const res = await api.post(`/documents/${docId}/revoke`, { doctorId })
  return res.data
}

export const accessDocument = async (docId, mode = 'view') => {
  const res = await api.get(`/documents/${docId}/access`, { params: { mode } })
  return res.data.document
}

export const getSharedDocumentsForDoctor = async () => {
  const res = await api.get('/documents/shared-with-me')
  return res.data.documents || []
}

export const getPatientAuditLogs = async (documentId = null) => {
  const params = documentId ? { documentId } : {}
  const res = await api.get('/documents/audit-logs', { params })
  return res.data.logs || []
}

export const deleteDocumentSecurely = async (docId) => {
  const res = await api.delete(`/documents/${docId}`)
  return res.data
}
