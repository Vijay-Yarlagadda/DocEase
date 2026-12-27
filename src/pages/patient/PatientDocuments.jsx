import { useEffect, useState, useContext, useMemo } from 'react'
import { motion } from 'framer-motion'
import {
  FileText,
  Download,
  Archive,
  User,
  ChevronDown,
  ChevronUp,
  Eye,
  Share2,
  History,
  Trash2,
  ShieldCheck,
  Ban,
  AlertTriangle,
  FileSearch,
  Tag,
} from 'lucide-react'
import { AuthContext } from '../../context/AuthContext'
import { getPatientDocuments } from '../../services/documentService'
import { getPatientAppointments } from '../../services/appointmentService'
import {
  accessDocument,
  getPatientAuditLogs,
  deleteDocumentSecurely,
} from '../../services/consentService'
import FilePreviewModal from '../../components/FilePreviewModal'
import ShareDocumentModal from '../../components/ShareDocumentModal'
import DocumentAuditModal from '../../components/DocumentAuditModal'
import DocumentIntelligenceModal from '../../components/DocumentIntelligenceModal'
import { DOCUMENT_CATEGORIES, CATEGORY_LABEL_MAP } from '../../services/aiService'
import { useToast } from '../../components/Toast'
import { db } from '../../services/firebase'
import { doc, getDoc } from 'firebase/firestore'
import { getDisplayName, formatDoctorName } from '../../utils/userProfile'

const ACTION_LABELS = {
  SHARED: { label: 'Access Granted', icon: Share2, badge: 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800' },
  REVOKED: { label: 'Access Revoked', icon: Ban, badge: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800' },
  VIEWED: { label: 'Viewed', icon: Eye, badge: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800' },
  DOWNLOADED: { label: 'Downloaded', icon: Download, badge: 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700' },
  DELETED: { label: 'Deleted', icon: Trash2, badge: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800' },
  ACCESS_DENIED_EXPIRED: { label: 'Expired Blocked', icon: AlertTriangle, badge: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800' },
  AI_PROCESSED: { label: 'AI Analyzed', icon: FileSearch, badge: 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800' },
  CATEGORY_UPDATED: { label: 'Category Updated', icon: Tag, badge: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800' },
}

const formatDateSafe = (val) => {
  if (!val) return '—'
  const date = val?.toDate ? val.toDate() : new Date(val)
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString()
}

const PatientDocuments = () => {
  const { user } = useContext(AuthContext)
  const [documents, setDocuments] = useState([])
  const [auditLogs, setAuditLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [logsLoading, setLogsLoading] = useState(false)
  const [activeTab, setActiveTab] = useState('vault') // vault | activity
  const [previewDocument, setPreviewDocument] = useState(null)
  const [shareTarget, setShareTarget] = useState(null)
  const [auditTarget, setAuditTarget] = useState(null)
  const [aiTarget, setAiTarget] = useState(null)
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [expandedGroups, setExpandedGroups] = useState({})
  const { showSuccess, showError } = useToast()

  const toggleGroup = (doctorName) => {
    setExpandedGroups((prev) => ({
      ...prev,
      [doctorName]: !prev[doctorName],
    }))
  }

  const fetchDocuments = async () => {
    if (!user?.uid) {
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const docs = await getPatientDocuments(user?.uid)

      const appointmentIds = [...new Set(docs.map((d) => d.appointmentId).filter(Boolean))]
      const appointmentMap = {}
      for (const id of appointmentIds) {
        try {
          const apptDoc = await getDoc(doc(db, 'appointments', id))
          if (apptDoc.exists()) {
            appointmentMap[id] = apptDoc.data().doctorName
          }
        } catch (e) {
          console.error(e)
        }
      }

      const doctorIds = [...new Set(docs.map((d) => d.doctorId).filter(Boolean))]
      const doctorMap = {}
      for (const id of doctorIds) {
        try {
          const doctorDoc = await getDoc(doc(db, 'doctors', id))
          if (doctorDoc.exists()) {
            doctorMap[id] = getDisplayName(doctorDoc.data())
          }
        } catch (e) {
          console.error(e)
        }
      }

      const appts = await getPatientAppointments(user?.uid)
      const latestAppt = appts.sort((a, b) => new Date(b.appointmentDate) - new Date(a.appointmentDate))[0]
      const defaultDoctorName = latestAppt ? latestAppt.doctorName : 'Personal Records'

      const docsWithDoctor = docs.map((d) => ({
        ...d,
        doctorName: d.doctorName || appointmentMap[d.appointmentId] || doctorMap[d.doctorId] || defaultDoctorName,
      }))

      setDocuments(docsWithDoctor)
      // Auto-expand groups on load for quick scanning
      const initialExpanded = {}
      docsWithDoctor.forEach((d) => {
        initialExpanded[d.doctorName || 'Personal Records'] = true
      })
      setExpandedGroups(initialExpanded)
    } catch (err) {
      showError(err.message || 'Failed to load documents')
    } finally {
      setLoading(false)
    }
  }

  const fetchAllLogs = async () => {
    setLogsLoading(true)
    try {
      const logs = await getPatientAuditLogs()
      setAuditLogs(logs)
    } catch (err) {
      showError(err?.response?.data?.error || err.message || 'Start the backend server on port 5000 to view access logs.')
    } finally {
      setLogsLoading(false)
    }
  }

  const handleOpenDocument = async (docItem, mode = 'view') => {
    try {
      // Route through backend to verify consent and append immutable audit log
      const verified = await accessDocument(docItem.id, mode)
      const url = verified?.fileUrl || docItem.fileUrl
      if (mode === 'download') {
        window.open(url, '_blank', 'noopener,noreferrer')
      } else {
        setPreviewDocument({ ...docItem, fileUrl: url })
      }
    } catch (err) {
      // Graceful fallback for document owner if backend is offline locally
      if (err?.code === 'ERR_NETWORK' || err?.message?.includes('backend')) {
        if (mode === 'download') {
          window.open(docItem.fileUrl, '_blank', 'noopener,noreferrer')
        } else {
          setPreviewDocument(docItem)
        }
        return
      }
      showError(err?.response?.data?.error || err.message || 'Unable to access document.')
    }
  }

  const handleDelete = async (docItem) => {
    const confirmed = window.confirm(`Delete "${docItem.fileName}" permanently? Your audit trail will be preserved.`)
    if (!confirmed) return
    try {
      await deleteDocumentSecurely(docItem.id)
      setDocuments((prev) => prev.filter((d) => d.id !== docItem.id))
      showSuccess('Document deleted successfully.')
    } catch (err) {
      showError(err?.response?.data?.error || err.message || 'Failed to delete document.')
    }
  }

  const groupedDocuments = useMemo(() => {
    const filtered = categoryFilter === 'all'
      ? documents
      : documents.filter((d) => (d.category || 'other') === categoryFilter)
    return filtered.reduce((acc, d) => {
      const key = d.doctorName || 'Personal Records'
      if (!acc[key]) acc[key] = []
      acc[key].push(d)
      return acc
    }, {})
  }, [documents, categoryFilter])

  useEffect(() => {
    if (!user) return
    fetchDocuments()
  }, [user])

  useEffect(() => {
    if (activeTab === 'activity' && user) {
      fetchAllLogs()
    }
  }, [activeTab, user])

  const documentCountText = useMemo(() => {
    if (documents.length === 0) return 'No documents'
    return `${documents.length} ${documents.length === 1 ? 'document' : 'documents'}`
  }, [documents.length])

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
              <ShieldCheck className="w-6 h-6 text-primary dark:text-teal-400" />
              Medical Records Vault
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Manage your medical documents, control doctor access permissions, and review every access event.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-700 dark:text-slate-300">
            <Archive className="w-4 h-4" />
            {documentCountText}
          </div>
        </div>

        <div className="flex items-center gap-2 mt-5 border-t border-slate-200 dark:border-slate-800 pt-4">
          <button
            onClick={() => setActiveTab('vault')}
            className={`px-4 py-2 rounded-lg text-sm font-medium border transition-colors ${
              activeTab === 'vault'
                ? 'bg-primary text-white border-primary'
                : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            My Records
          </button>
          <button
            onClick={() => setActiveTab('activity')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border transition-colors ${
              activeTab === 'activity'
                ? 'bg-primary text-white border-primary'
                : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <History className="w-4 h-4" />
            Access Activity
          </button>
          {activeTab === 'vault' && documents.length > 0 && (
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="dashboard-input text-xs py-2 ml-auto w-auto max-w-[200px]"
              aria-label="Filter by document category"
            >
              <option value="all">All Categories</option>
              {DOCUMENT_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          )}
        </div>
      </motion.div>

      {activeTab === 'vault' ? (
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
          ) : documents.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              You haven&apos;t uploaded any medical documents yet. Open an approved appointment to upload records.
            </div>
          ) : (
            <div className="space-y-6">
              {Object.entries(groupedDocuments).map(([doctorName, docs]) => {
                const isExpanded = expandedGroups[doctorName]
                return (
                  <div key={doctorName} className="space-y-3">
                    <button
                      onClick={() => toggleGroup(doctorName)}
                      className="w-full text-left text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2 hover:opacity-80 transition-opacity"
                    >
                      <div className="flex items-center gap-2">
                        <User className="w-4 h-4 text-primary dark:text-teal-400" />
                        {doctorName === 'Personal Records' ? doctorName : formatDoctorName(doctorName)}
                        <span className="inline-flex items-center justify-center text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md ml-1">
                          {docs.length} {docs.length === 1 ? 'file' : 'files'}
                        </span>
                      </div>
                      {isExpanded ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                    </button>

                    {isExpanded && (
                      <div className="grid gap-3 pt-1">
                        {docs.map((docItem) => {
                          const sharedCount = Array.isArray(docItem.sharedWith) ? docItem.sharedWith.length : 0
                          return (
                            <div
                              key={docItem.id}
                              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4"
                            >
                              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                                <div className="flex items-center gap-3.5 min-w-0">
                                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-primary dark:bg-teal-950/60 dark:text-teal-400 border border-teal-200 dark:border-teal-800">
                                    <FileText className="h-5 w-5" />
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{docItem.fileName}</p>
                                    <div className="flex items-center gap-2 flex-wrap mt-1 text-xs text-slate-500 dark:text-slate-400">
                                      <span>Uploaded {formatDateSafe(docItem.uploadedAt)}</span>
                                      {docItem.category && (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-medium">
                                          <Tag className="w-3 h-3" />
                                          {CATEGORY_LABEL_MAP[docItem.category] || docItem.category}
                                        </span>
                                      )}
                                      {docItem.aiStatus === 'completed' && (
                                        <span className="px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 font-medium">
                                          AI Ready
                                        </span>
                                      )}
                                      {docItem.aiStatus === 'processing' && (
                                        <span className="px-2 py-0.5 rounded border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 font-medium">
                                          Processing...
                                        </span>
                                      )}
                                      {docItem.aiStatus === 'failed' && (
                                        <span className="px-2 py-0.5 rounded border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 font-medium">
                                          AI Failed
                                        </span>
                                      )}
                                      {sharedCount > 0 && (
                                        <span className="px-2 py-0.5 rounded border border-teal-200 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 font-medium">
                                          Shared with {sharedCount} {sharedCount === 1 ? 'doctor' : 'doctors'}
                                        </span>
                                      )}
                                      {docItem.uploadedByRole === 'doctor' && (
                                        <span className="px-2 py-0.5 rounded border border-sky-200 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 font-medium">
                                          Doctor Upload
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                  <button
                                    onClick={() => setAiTarget(docItem)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-primary bg-primary text-white hover:bg-primary-dark transition-colors"
                                  >
                                    <FileSearch className="w-3.5 h-3.5" />
                                    AI Insights
                                  </button>
                                  <button
                                    onClick={() => setShareTarget(docItem)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-teal-200 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-900/50 transition-colors"
                                  >
                                    <Share2 className="w-3.5 h-3.5" />
                                    Access
                                  </button>
                                  <button
                                    onClick={() => setAuditTarget(docItem)}
                                    className="btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
                                    title="View Access Log"
                                  >
                                    <History className="w-3.5 h-3.5" />
                                    Log
                                  </button>
                                  <button
                                    onClick={() => handleOpenDocument(docItem, 'view')}
                                    className="btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
                                    title="Preview Document"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                    Preview
                                  </button>
                                  <button
                                    onClick={() => handleOpenDocument(docItem, 'download')}
                                    className="btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
                                    title="Download Document"
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                    Download
                                  </button>
                                  <button
                                    onClick={() => handleDelete(docItem)}
                                    className="p-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
                                    title="Delete Document"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </motion.div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="dashboard-card"
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">Immutable Vault Access Activity</h2>
            <button onClick={fetchAllLogs} className="btn-secondary px-3 py-1.5 text-xs">
              Refresh
            </button>
          </div>
          {logsLoading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-14 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
              ))}
            </div>
          ) : auditLogs.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-10 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl">
              No access events recorded yet. Every grant, view, download, and revocation appears here.
            </p>
          ) : (
            <div className="space-y-2.5">
              {auditLogs.map((entry) => {
                const meta = ACTION_LABELS[entry.action] || {
                  label: entry.action,
                  icon: History,
                  badge: 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700',
                }
                const Icon = meta.icon
                return (
                  <div
                    key={entry.id}
                    className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold uppercase rounded border ${meta.badge}`}>
                          <Icon className="w-3 h-3" />
                          {meta.label}
                        </span>
                        <span className="text-sm font-medium text-slate-900 dark:text-white truncate">
                          {entry.documentName || 'Document'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        {entry.actorName || 'User'} ({entry.actorRole})
                        {entry.targetName ? ` → ${entry.targetName}` : ''}
                      </p>
                    </div>
                    <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {entry.createdAtIso ? new Date(entry.createdAtIso).toLocaleString() : '—'}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </motion.div>
      )}

      <FilePreviewModal document={previewDocument} onClose={() => setPreviewDocument(null)} />
      <ShareDocumentModal
        document={shareTarget}
        onClose={() => {
          setShareTarget(null)
          fetchDocuments()
        }}
      />
      <DocumentAuditModal document={auditTarget} onClose={() => setAuditTarget(null)} />
      <DocumentIntelligenceModal
        document={aiTarget}
        canEdit
        onClose={() => setAiTarget(null)}
        onUpdated={(updatedDoc) => {
          setDocuments((prev) => prev.map((d) => (d.id === updatedDoc.id ? { ...d, ...updatedDoc } : d)))
          setAiTarget(updatedDoc)
        }}
      />
    </div>
  )
}

export default PatientDocuments
