import api from './api'

export const DOCUMENT_CATEGORIES = [
  { value: 'prescription', label: 'Prescription' },
  { value: 'lab_report', label: 'Laboratory Report' },
  { value: 'xray', label: 'X-Ray' },
  { value: 'medical_scan', label: 'Medical Scan' },
  { value: 'other', label: 'Other Medical Document' },
]

export const CATEGORY_LABEL_MAP = {
  prescription: 'Prescription',
  lab_report: 'Laboratory Report',
  xray: 'X-Ray',
  medical_scan: 'Medical Scan',
  other: 'Other Medical Document',
}

export const getAiServiceStatus = async () => {
  const res = await api.get('/ai/status')
  return res.data
}

export const analyzeDocument = async (docId) => {
  // First-time EasyOCR + FLAN-T5 downloads can take longer than the default 10s timeout
  const res = await api.post(`/ai/analyze/${docId}`, {}, { timeout: 130000 })
  return res.data.document
}

export const overrideDocumentCategory = async (docId, category) => {
  const res = await api.patch(`/ai/category/${docId}`, { category })
  return res.data
}

export const saveVerifiedOcrText = async (docId, verifiedText) => {
  const res = await api.patch(`/ai/ocr-text/${docId}`, { verifiedText })
  return res.data
}
