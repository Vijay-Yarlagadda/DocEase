import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, History, Eye, Download, Share2, Ban, Trash2, AlertTriangle, FileSearch, Tag } from 'lucide-react'
import { getPatientAuditLogs } from '../services/consentService'
import { useToast } from './Toast'

const ACTION_META = {
  SHARED: { label: 'Access Granted', icon: Share2, badge: 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800' },
  REVOKED: { label: 'Access Revoked', icon: Ban, badge: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800' },
  VIEWED: { label: 'Viewed', icon: Eye, badge: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800' },
  DOWNLOADED: { label: 'Downloaded', icon: Download, badge: 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700' },
  DELETED: { label: 'Deleted', icon: Trash2, badge: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800' },
  ACCESS_DENIED_EXPIRED: { label: 'Expired Access Blocked', icon: AlertTriangle, badge: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800' },
  AI_PROCESSED: { label: 'AI Analyzed', icon: FileSearch, badge: 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800' },
  CATEGORY_UPDATED: { label: 'Category Updated', icon: Tag, badge: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800' },
}

const DocumentAuditModal = ({ document: docItem, onClose }) => {
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const { showError } = useToast()

  useEffect(() => {
    if (!docItem?.id) return
    setLoading(true)
    getPatientAuditLogs(docItem.id)
      .then(setLogs)
      .catch((err) => showError(err?.response?.data?.error || err.message || 'Failed to load audit logs.'))
      .finally(() => setLoading(false))
  }, [docItem?.id])

  return (
    <AnimatePresence>
      {docItem && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/60"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.18 }}
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                  <History className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">Access Audit Trail</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{docItem.fileName}</p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 max-h-[65vh] overflow-y-auto">
              {loading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="h-14 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse" />
                  ))}
                </div>
              ) : logs.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-8 border border-dashed border-slate-200 dark:border-slate-700 rounded-lg">
                  No access events recorded for this document yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {logs.map((entry) => {
                    const meta = ACTION_META[entry.action] || {
                      label: entry.action,
                      icon: History,
                      badge: 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700',
                    }
                    const Icon = meta.icon
                    return (
                      <div
                        key={entry.id}
                        className="flex items-start justify-between gap-3 p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
                      >
                        <div className="min-w-0">
                          <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[10px] font-semibold uppercase rounded border ${meta.badge}`}>
                            <Icon className="w-3 h-3" />
                            {meta.label}
                          </span>
                          <p className="text-sm text-slate-800 dark:text-slate-200 mt-1.5">
                            <span className="font-medium">{entry.actorName || 'User'}</span>{' '}
                            <span className="text-xs text-slate-500">({entry.actorRole})</span>
                            {entry.targetName ? ` → ${entry.targetName}` : ''}
                          </p>
                        </div>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                          {entry.createdAtIso ? new Date(entry.createdAtIso).toLocaleString() : '—'}
                        </span>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export default DocumentAuditModal
