import { useEffect, useState, useContext, useMemo, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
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
  UploadCloud,
  CheckSquare,
  Square,
  X,
} from 'lucide-react'
import { collection, query, where, onSnapshot, getDocs } from 'firebase/firestore'
import { db } from '../../services/firebase'
import { AuthContext } from '../../context/AuthContext'
import { createPatientDocument } from '../../services/documentService'
import {
  uploadFileToCloudinary,
  validateCloudinaryFile,
  PATIENT_DOCUMENT_TYPES,
  MAX_PATIENT_FILE_SIZE,
} from '../../services/cloudinaryService'
import {
  accessDocument,
  getPatientAuditLogs,
  deleteDocumentSecurely,
  getAuthorizedDoctors,
  bulkShareDocuments,
  revokeDocumentAccess,
} from '../../services/consentService'
import { DOCUMENT_CATEGORIES, CATEGORY_LABEL_MAP, analyzeDocument } from '../../services/aiService'
import FilePreviewModal from '../../components/FilePreviewModal'
import ShareDocumentModal from '../../components/ShareDocumentModal'
import DocumentAuditModal from '../../components/DocumentAuditModal'
import DocumentIntelligenceModal from '../../components/DocumentIntelligenceModal'
import { useToast } from '../../components/Toast'
import { formatDoctorName } from '../../utils/userProfile'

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

const DURATION_OPTIONS = [
  { value: '24h', label: '24 hours' },
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
  { value: 'until_revoked', label: 'Until revoked' },
]

const formatDateSafe = (val) => {
  if (!val) return 'Just now'
  const date = val?.toDate ? val.toDate() : new Date(val)
  return Number.isNaN(date.getTime()) ? 'Just now' : date.toLocaleDateString()
}

const PatientDocuments = () => {
  const { user } = useContext(AuthContext)
  const [documents, setDocuments] = useState([])
  const [doctorMap, setDoctorMap] = useState({})
  const [authorizedDoctors, setAuthorizedDoctors] = useState([])
  const [auditLogs, setAuditLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [logsLoading, setLogsLoading] = useState(false)
  const [activeTab, setActiveTab] = useState('vault')
  const [previewDocument, setPreviewDocument] = useState(null)
  const [shareTarget, setShareTarget] = useState(null)
  const [auditTarget, setAuditTarget] = useState(null)
  const [aiTarget, setAiTarget] = useState(null)
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [expandedGroups, setExpandedGroups] = useState({})

  // Multi-file upload state
  const [dragActive, setDragActive] = useState(false)
  const [uploadingQueue, setUploadingQueue] = useState([]) // [{ name, status: 'uploading'|'done'|'error' }]
  const fileInputRef = useRef(null)

  // Bulk select & share state
  const [selectedIds, setSelectedIds] = useState([])
  const [showBulkModal, setShowBulkModal] = useState(false)
  const [bulkDoctorId, setBulkDoctorId] = useState('')
  const [bulkDuration, setBulkDuration] = useState('7d')
  const [bulkSharing, setBulkSharing] = useState(false)
  const [revokingKey, setRevokingKey] = useState(null)

  const { showSuccess, showError } = useToast()

  // Real-time Firestore listener for patient's documents
  useEffect(() => {
    if (!user?.uid) {
      setLoading(false)
      return undefined
    }

    setLoading(true)
    const q = query(collection(db, 'documents'), where('patientUid', '==', user.uid))
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const docs = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => {
            const ta = a.uploadedAt?.toDate ? a.uploadedAt.toDate().getTime() : 0
            const tb = b.uploadedAt?.toDate ? b.uploadedAt.toDate().getTime() : 0
            return tb - ta
          })
        setDocuments(docs)
        setLoading(false)
      },
      (err) => {
        console.error('[PatientDocuments] onSnapshot error:', err)
        showError(err.message || 'Failed to load documents')
        setLoading(false)
      }
    )

    // Load doctor names map once for readable chips
    getDocs(collection(db, 'doctors'))
      .then((snap) => {
        const map = {}
        snap.docs.forEach((d) => {
          const data = d.data() || {}
          map[d.id] = data.name || data.fullName || 'Doctor'
        })
        setDoctorMap(map)
      })
      .catch(() => {})

    // Load authorized doctors for bulk share picker
    getAuthorizedDoctors()
      .then((list) => {
        setAuthorizedDoctors(list)
        if (list.length > 0) setBulkDoctorId(list[0].id)
      })
      .catch(() => {})

    return () => unsubscribe()
  }, [user?.uid])

  // Auto-expand groups when docs load
  useEffect(() => {
    setExpandedGroups((prev) => {
      const next = { ...prev }
      documents.forEach((d) => {
        const key = d.doctorId && doctorMap[d.doctorId] ? doctorMap[d.doctorId] : 'Private Vault'
        if (next[key] === undefined) next[key] = true
      })
      return next
    })
  }, [documents, doctorMap])

  const fetchAllLogs = async () => {
    setLogsLoading(true)
    try {
      const logs = await getPatientAuditLogs()
      setAuditLogs(logs)
    } catch (err) {
      showError(err?.response?.data?.error || err.message || 'Failed to load access logs.')
    } finally {
      setLogsLoading(false)
    }
  }

  useEffect(() => {
    if (activeTab === 'activity' && user?.uid) {
      fetchAllLogs()
    }
  }, [activeTab, user?.uid])

  // Multi-file upload directly to Private Health Vault (doctorId: null -> strictly private until shared!)
  const handleUploadFiles = async (fileList) => {
    const files = Array.from(fileList || [])
    if (files.length === 0) return

    const validFiles = []
    for (const file of files) {
      const check = validateCloudinaryFile({
        file,
        allowedTypes: PATIENT_DOCUMENT_TYPES,
        maxSize: MAX_PATIENT_FILE_SIZE,
        label: file.name,
      })
      if (!check.valid) {
        showError(check.error)
        continue
      }
      validFiles.push(file)
    }
    if (validFiles.length === 0) return

    setUploadingQueue(validFiles.map((f) => ({ name: f.name, status: 'uploading' })))

    let successCount = 0
    for (let i = 0; i < validFiles.length; i++) {
      const file = validFiles[i]
      try {
        const uploadResult = await uploadFileToCloudinary({
          file,
          folder: `patient-documents/${user.uid}/vault`,
        })

        const newDocId = await createPatientDocument({
          appointmentId: null,
          patientUid: user.uid,
          patientName: user.name || user.fullName || '',
          patientEmail: user.email || '',
          doctorId: null, // Private until explicitly shared with a specific doctor!
          hospitalId: null,
          fileName: file.name,
          fileUrl: uploadResult.secure_url,
          mimeType: file.type,
          uploadedByRole: 'patient',
        })

        successCount += 1
        setUploadingQueue((prev) =>
          prev.map((item, idx) => (idx === i ? { ...item, status: 'done' } : item))
        )

        // Trigger AI analysis non-blocking
        analyzeDocument(newDocId).catch((e) =>
          console.warn('[AI Auto-Analyze] Skipped or offline:', e.message)
        )
      } catch (err) {
        console.error('Upload error:', file.name, err)
        setUploadingQueue((prev) =>
          prev.map((item, idx) => (idx === i ? { ...item, status: 'error' } : item))
        )
        showError(`Failed to upload ${file.name}`)
      }
    }

    if (successCount > 0) {
      showSuccess(`Uploaded ${successCount} private ${successCount === 1 ? 'document' : 'documents'}. Use Share to grant doctor access.`)
    }
    setTimeout(() => setUploadingQueue([]), 2500)
  }

  const handleDrop = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    if (e.dataTransfer.files?.length) {
      handleUploadFiles(e.dataTransfer.files)
    }
  }

  const toggleSelect = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const visibleDocuments = useMemo(
    () =>
      categoryFilter === 'all'
        ? documents
        : documents.filter((d) => (d.category || 'other') === categoryFilter),
    [documents, categoryFilter]
  )

  const allSelected =
    visibleDocuments.length > 0 && visibleDocuments.every((d) => selectedIds.includes(d.id))

  const toggleSelectAll = () => {
    if (allSelected) setSelectedIds([])
    else setSelectedIds(visibleDocuments.map((d) => d.id))
  }

  const handleBulkShareSubmit = async (e) => {
    e.preventDefault()
    if (!bulkDoctorId || selectedIds.length === 0) return
    setBulkSharing(true)
    try {
      const result = await bulkShareDocuments(selectedIds, bulkDoctorId, bulkDuration)
      showSuccess(`Shared ${result.sharedCount} ${result.sharedCount === 1 ? 'document' : 'documents'} with ${formatDoctorName(doctorMap[bulkDoctorId] || 'Doctor')}.`)
      setSelectedIds([])
      setShowBulkModal(false)
    } catch (err) {
      showError(err?.response?.data?.error || err.message || 'Bulk share failed.')
    } finally {
      setBulkSharing(false)
    }
  }

  const handleQuickRevoke = async (docId, doctorId) => {
    const key = `${docId}_${doctorId}`
    setRevokingKey(key)
    try {
      await revokeDocumentAccess(docId, doctorId)
      showSuccess(`Revoked ${formatDoctorName(doctorMap[doctorId] || 'Doctor')} immediately.`)
    } catch (err) {
      showError(err?.response?.data?.error || err.message || 'Failed to revoke access.')
    } finally {
      setRevokingKey(null)
    }
  }

  const handleOpenDocument = async (docItem, mode = 'view') => {
    try {
      const verified = await accessDocument(docItem.id, mode)
      const url = verified?.fileUrl || docItem.fileUrl
      if (mode === 'download') window.open(url, '_blank', 'noopener,noreferrer')
      else setPreviewDocument({ ...docItem, fileUrl: url })
    } catch (err) {
      if (err?.code === 'ERR_NETWORK' || err?.message?.includes('backend')) {
        if (mode === 'download') window.open(docItem.fileUrl, '_blank', 'noopener,noreferrer')
        else setPreviewDocument(docItem)
        return
      }
      showError(err?.response?.data?.error || err.message || 'Unable to access document.')
    }
  }

  const handleDelete = async (docItem) => {
    const confirmed = window.confirm(`Delete "${docItem.fileName}" permanently? Audit trail remains preserved.`)
    if (!confirmed) return
    try {
      await deleteDocumentSecurely(docItem.id)
      setSelectedIds((prev) => prev.filter((id) => id !== docItem.id))
      showSuccess('Document deleted successfully.')
    } catch (err) {
      showError(err?.response?.data?.error || err.message || 'Failed to delete document.')
    }
  }

  const groupedDocuments = useMemo(() => {
    return visibleDocuments.reduce((acc, d) => {
      const key = d.doctorId && doctorMap[d.doctorId] ? doctorMap[d.doctorId] : 'Private Vault'
      if (!acc[key]) acc[key] = []
      acc[key].push(d)
      return acc
    }, {})
  }, [visibleDocuments, doctorMap])

  const toggleGroup = (name) => {
    setExpandedGroups((prev) => ({ ...prev, [name]: !prev[name] }))
  }

  return (
    <div>
      {/* Header + Tabs */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="dashboard-card mb-6"
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
              <ShieldCheck className="w-6 h-6 text-primary dark:text-teal-400" />
              Medical Records Vault
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Live
              </span>
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Upload multiple documents privately, share selected records with specific doctors in 1 click, and revoke access anytime.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,image/*"
              className="hidden"
              onChange={(e) => {
                handleUploadFiles(e.target.files)
                e.target.value = ''
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="btn-primary inline-flex items-center gap-2 text-sm"
            >
              <UploadCloud className="w-4 h-4" />
              Upload Multiple
            </button>
            <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-700 dark:text-slate-300">
              <Archive className="w-4 h-4" />
              {documents.length} {documents.length === 1 ? 'file' : 'files'}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 mt-5 border-t border-slate-200 dark:border-slate-800 pt-4">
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

          {activeTab === 'vault' && visibleDocuments.length > 0 && (
            <button
              type="button"
              onClick={toggleSelectAll}
              className="btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs"
            >
              {allSelected ? <CheckSquare className="w-3.5 h-3.5 text-primary" /> : <Square className="w-3.5 h-3.5" />}
              {allSelected ? 'Clear Selection' : 'Select All'}
            </button>
          )}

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

      {/* Drag & drop multi-upload zone */}
      {activeTab === 'vault' && (
        <div
          onDragOver={(e) => {
            e.preventDefault()
            setDragActive(true)
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`mb-6 cursor-pointer rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
            dragActive
              ? 'border-primary bg-teal-50 dark:bg-teal-950/40'
              : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-primary/60'
          }`}
        >
          <UploadCloud className="w-6 h-6 mx-auto text-primary dark:text-teal-400 mb-1.5" />
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
            Drag &amp; drop multiple PDFs, lab reports, prescriptions, or X-rays here — or click to browse
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            Uploaded privately to your Health Vault. Only doctors you explicitly select can view them.
          </p>

          {uploadingQueue.length > 0 && (
            <div className="mt-4 max-w-md mx-auto space-y-1.5 text-left" onClick={(e) => e.stopPropagation()}>
              {uploadingQueue.map((item, idx) => (
                <div key={`${item.name}-${idx}`} className="flex items-center justify-between text-xs px-3 py-1.5 rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <span className="truncate mr-2 text-slate-700 dark:text-slate-300">{item.name}</span>
                  <span className={`font-semibold shrink-0 ${
                    item.status === 'done' ? 'text-emerald-600' : item.status === 'error' ? 'text-rose-600' : 'text-primary'
                  }`}>
                    {item.status === 'done' ? 'Uploaded' : item.status === 'error' ? 'Failed' : 'Uploading...'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Bulk share action bar */}
      <AnimatePresence>
        {activeTab === 'vault' && selectedIds.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-900 dark:bg-teal-950 text-white border border-slate-800 dark:border-teal-800 px-4 py-3"
          >
            <span className="text-sm font-medium">
              {selectedIds.length} {selectedIds.length === 1 ? 'document' : 'documents'} selected
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowBulkModal(true)}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-dark text-white transition-colors"
              >
                <Share2 className="w-3.5 h-3.5" />
                Share Selected with Doctor
              </button>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="px-3 py-1.5 rounded-lg text-xs text-slate-300 hover:text-white hover:bg-slate-800"
              >
                Cancel
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Vault List / Activity Tab */}
      {activeTab === 'vault' ? (
        <div className="dashboard-card">
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => <div key={i} className="h-20 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />)}
            </div>
          ) : visibleDocuments.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No medical documents found yet. Use the upload box above to add multiple records privately.
            </div>
          ) : (
            <div className="space-y-6">
              {Object.entries(groupedDocuments).map(([groupName, docs]) => {
                const isExpanded = expandedGroups[groupName] !== false
                return (
                  <div key={groupName} className="space-y-3">
                    <button
                      onClick={() => toggleGroup(groupName)}
                      className="w-full text-left text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2 hover:opacity-80"
                    >
                      <div className="flex items-center gap-2">
                        <User className="w-4 h-4 text-primary dark:text-teal-400" />
                        {groupName === 'Private Vault' ? groupName : formatDoctorName(groupName)}
                        <span className="text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">
                          {docs.length} {docs.length === 1 ? 'file' : 'files'}
                        </span>
                      </div>
                      {isExpanded ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                    </button>

                    {isExpanded && (
                      <div className="grid gap-3 pt-1">
                        {docs.map((docItem) => {
                          const isSelected = selectedIds.includes(docItem.id)
                          const sharedList = Array.isArray(docItem.sharedWith) ? docItem.sharedWith : []
                          return (
                            <div
                              key={docItem.id}
                              className={`rounded-xl border p-4 transition-colors ${
                                isSelected
                                  ? 'border-primary bg-teal-50/40 dark:bg-teal-950/20'
                                  : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950'
                              }`}
                            >
                              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                                <div className="flex items-start gap-3 min-w-0">
                                  <button
                                    type="button"
                                    onClick={() => toggleSelect(docItem.id)}
                                    className="mt-2.5 text-slate-500 hover:text-primary shrink-0"
                                    aria-label={`Select ${docItem.fileName}`}
                                  >
                                    {isSelected ? <CheckSquare className="w-5 h-5 text-primary dark:text-teal-400" /> : <Square className="w-5 h-5" />}
                                  </button>

                                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-primary dark:bg-teal-950/60 dark:text-teal-400 border border-teal-200 dark:border-teal-800 mt-0.5">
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
                                    </div>

                                    {/* Inline 1-Click Revoke Chips */}
                                    {sharedList.length > 0 && (
                                      <div className="flex flex-wrap items-center gap-1.5 mt-2">
                                        {sharedList.map((docUid) => {
                                          const revKey = `${docItem.id}_${docUid}`
                                          return (
                                            <span
                                              key={docUid}
                                              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-teal-200 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/50 text-[11px] font-medium text-teal-800 dark:text-teal-300"
                                            >
                                              <span>{formatDoctorName(doctorMap[docUid] || 'Doctor')}</span>
                                              <button
                                                type="button"
                                                disabled={revokingKey === revKey}
                                                onClick={() => handleQuickRevoke(docItem.id, docUid)}
                                                className="inline-flex items-center gap-0.5 text-rose-700 dark:text-rose-300 hover:underline font-semibold disabled:opacity-50"
                                                title="Revoke access immediately"
                                              >
                                                <X className="w-3 h-3" />
                                                {revokingKey === revKey ? '...' : 'Revoke'}
                                              </button>
                                            </span>
                                          )
                                        })}
                                      </div>
                                    )}
                                  </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-2 shrink-0">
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
                                  <button onClick={() => setAuditTarget(docItem)} className="btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs">
                                    <History className="w-3.5 h-3.5" />
                                    Log
                                  </button>
                                  <button onClick={() => handleOpenDocument(docItem, 'view')} className="btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs">
                                    <Eye className="w-3.5 h-3.5" />
                                    Preview
                                  </button>
                                  <button onClick={() => handleOpenDocument(docItem, 'download')} className="btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs">
                                    <Download className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => handleDelete(docItem)}
                                    className="p-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50"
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
        </div>
      ) : (
        <div className="dashboard-card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">Immutable Vault Access Activity</h2>
            <button onClick={fetchAllLogs} className="btn-secondary px-3 py-1.5 text-xs">Refresh</button>
          </div>
          {logsLoading ? (
            <div className="space-y-3">{[1, 2, 3].map((i) => <div key={i} className="h-14 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />)}</div>
          ) : auditLogs.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-10 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl">
              No access events recorded yet.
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
                  <div key={entry.id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold uppercase rounded border ${meta.badge}`}>
                          <Icon className="w-3 h-3" /> {meta.label}
                        </span>
                        <span className="text-sm font-medium text-slate-900 dark:text-white truncate">{entry.documentName || 'Document'}</span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        {entry.actorName || 'User'} ({entry.actorRole}){entry.targetName ? ` → ${entry.targetName}` : ''}
                      </p>
                    </div>
                    <span className="text-xs text-slate-500 whitespace-nowrap">
                      {entry.createdAtIso ? new Date(entry.createdAtIso).toLocaleString() : '—'}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* Bulk Share Modal */}
      <AnimatePresence>
        {showBulkModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[105] flex items-center justify-center p-4 bg-slate-950/60"
            onClick={() => setShowBulkModal(false)}
          >
            <motion.form
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              onSubmit={handleBulkShareSubmit}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl p-6 space-y-5"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Share {selectedIds.length} Selected {selectedIds.length === 1 ? 'Document' : 'Documents'}
                </h2>
                <button type="button" onClick={() => setShowBulkModal(false)} className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Select Specific Doctor</label>
                {authorizedDoctors.length === 0 ? (
                  <p className="text-xs text-slate-500 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
                    Book an appointment with a doctor first to share records with them.
                  </p>
                ) : (
                  <select
                    value={bulkDoctorId}
                    onChange={(e) => setBulkDoctorId(e.target.value)}
                    className="dashboard-input text-sm"
                  >
                    {authorizedDoctors.map((d) => (
                      <option key={d.id} value={d.id}>
                        {formatDoctorName(d.name)} — {d.specialization}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Access Duration</label>
                <div className="grid grid-cols-2 gap-2">
                  {DURATION_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setBulkDuration(opt.value)}
                      className={`px-3 py-2 rounded-lg text-xs font-medium border ${
                        bulkDuration === opt.value
                          ? 'bg-primary text-white border-primary'
                          : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={bulkSharing || authorizedDoctors.length === 0}
                className="btn-primary w-full text-sm disabled:opacity-50"
              >
                {bulkSharing ? 'Sharing...' : `Grant Access to ${selectedIds.length} ${selectedIds.length === 1 ? 'Document' : 'Documents'}`}
              </button>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      <FilePreviewModal document={previewDocument} onClose={() => setPreviewDocument(null)} />
      <ShareDocumentModal document={shareTarget} onClose={() => setShareTarget(null)} />
      <DocumentAuditModal document={auditTarget} onClose={() => setAuditTarget(null)} />
      <DocumentIntelligenceModal
        document={aiTarget}
        canEdit
        onClose={() => setAiTarget(null)}
        onUpdated={(updatedDoc) => setAiTarget(updatedDoc)}
      />
    </div>
  )
}

export default PatientDocuments
