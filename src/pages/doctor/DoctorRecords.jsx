import { useEffect, useState, useContext } from 'react'
import { motion } from 'framer-motion'
import { FileText, Download, Eye, ShieldCheck, Clock, FileSearch, Tag } from 'lucide-react'
import { AuthContext } from '../../context/AuthContext'
import { getSharedDocumentsForDoctor, accessDocument } from '../../services/consentService'
import { CATEGORY_LABEL_MAP } from '../../services/aiService'
import FilePreviewModal from '../../components/FilePreviewModal'
import DocumentIntelligenceModal from '../../components/DocumentIntelligenceModal'
import { useToast } from '../../components/Toast'

const DoctorRecords = () => {
  const { user } = useContext(AuthContext)
  const [documents, setDocuments] = useState([])
  const [loading, setLoading] = useState(true)
  const [previewDocument, setPreviewDocument] = useState(null)
  const [aiTarget, setAiTarget] = useState(null)
  const [backendError, setBackendError] = useState('')
  const { showError } = useToast()

  const fetchDocuments = async () => {
    setLoading(true)
    setBackendError('')
    try {
      const docs = await getSharedDocumentsForDoctor()
      setDocuments(docs)
    } catch (err) {
      const msg = err?.response?.data?.error || err.message || 'Failed to load authorized patient records.'
      setBackendError(msg)
      showError(msg)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!user) return
    fetchDocuments()
  }, [user])

  const handleOpen = async (docItem, mode = 'view') => {
    try {
      const verified = await accessDocument(docItem.id, mode)
      const url = verified?.fileUrl || docItem.fileUrl
      if (mode === 'download') {
        window.open(url, '_blank', 'noopener,noreferrer')
      } else {
        setPreviewDocument({ ...docItem, fileUrl: url })
      }
    } catch (err) {
      showError(err?.response?.data?.error || err.message || 'Access denied or expired.')
      fetchDocuments()
    }
  }

  return (
    <div>
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="dashboard-card mb-6"
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
              <ShieldCheck className="w-6 h-6 text-sky-700 dark:text-sky-400" />
              Authorized Patient Records
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Only records actively shared with you (or linked to your consultations) appear here. Every view and download is logged for patient privacy.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-700 dark:text-slate-300">
            <span>{documents.length} authorized files</span>
          </div>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.05 }}
        className="dashboard-card"
      >
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((index) => (
              <div key={index} className="h-20 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
            ))}
          </div>
        ) : backendError ? (
          <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-6 text-center text-sm text-amber-800 dark:text-amber-200">
            <p className="font-semibold mb-1">Backend Verification Required</p>
            <p>{backendError}</p>
            <button onClick={fetchDocuments} className="btn-secondary mt-4 px-4 py-2 text-xs">
              Retry
            </button>
          </div>
        ) : documents.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No patient documents are currently shared with you.
          </div>
        ) : (
          <div className="grid gap-3">
            {documents.map((docItem) => (
              <div
                key={docItem.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4"
              >
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-400 border border-sky-200 dark:border-sky-800">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{docItem.fileName}</p>
                      <div className="flex items-center gap-2 flex-wrap mt-1 text-xs text-slate-500 dark:text-slate-400">
                        <span>{docItem.patientName || docItem.patientEmail || 'Patient'}</span>
                        {docItem.category && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-medium">
                            <Tag className="w-3 h-3" />
                            {CATEGORY_LABEL_MAP[docItem.category] || docItem.category}
                          </span>
                        )}
                        {docItem.expiresAtIso ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 font-medium">
                            <Clock className="w-3 h-3" />
                            Expires {new Date(docItem.expiresAtIso).toLocaleDateString()}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded border border-teal-200 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 font-medium capitalize">
                            {(docItem.shareStatus || 'authorized').replace('_', ' ')}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => setAiTarget(docItem)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-sky-700 hover:bg-sky-800 text-white transition-colors"
                    >
                      <FileSearch className="w-3.5 h-3.5" />
                      AI Summary
                    </button>
                    <button
                      onClick={() => handleOpen(docItem, 'view')}
                      className="btn-secondary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Preview
                    </button>
                    <button
                      onClick={() => handleOpen(docItem, 'download')}
                      className="btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </motion.div>

      <FilePreviewModal document={previewDocument} onClose={() => setPreviewDocument(null)} />
      <DocumentIntelligenceModal
        document={aiTarget}
        canEdit={false}
        onClose={() => setAiTarget(null)}
        onUpdated={(updatedDoc) => {
          setDocuments((prev) => prev.map((d) => (d.id === updatedDoc.id ? { ...d, ...updatedDoc } : d)))
          setAiTarget(updatedDoc)
        }}
      />
    </div>
  )
}

export default DoctorRecords
