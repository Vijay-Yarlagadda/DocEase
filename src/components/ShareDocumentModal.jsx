import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Share2, ShieldCheck, Clock, Ban, UserCheck } from 'lucide-react'
import {
  getAuthorizedDoctors,
  getDocumentPermissions,
  shareDocument,
  revokeDocumentAccess,
} from '../services/consentService'
import { useToast } from './Toast'
import { formatDoctorName } from '../utils/userProfile'

const DURATION_OPTIONS = [
  { value: '24h', label: '24 hours' },
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
  { value: 'until_revoked', label: 'Until revoked' },
]

const STATUS_BADGE = {
  active: 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800',
  expired: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  revoked: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
}

const formatExpiry = (perm) => {
  if (perm.status === 'revoked') return 'Revoked'
  if (!perm.expiresAtIso) return 'Until revoked'
  const d = new Date(perm.expiresAtIso)
  return perm.status === 'expired'
    ? `Expired ${d.toLocaleDateString()}`
    : `Expires ${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
}

const ShareDocumentModal = ({ document: docItem, onClose }) => {
  const [doctors, setDoctors] = useState([])
  const [permissions, setPermissions] = useState([])
  const [selectedDoctorId, setSelectedDoctorId] = useState('')
  const [duration, setDuration] = useState('7d')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [revokingId, setRevokingId] = useState(null)
  const { showSuccess, showError } = useToast()

  const loadData = async () => {
    if (!docItem?.id) return
    setLoading(true)
    try {
      const [docsList, permList] = await Promise.all([
        getAuthorizedDoctors(),
        getDocumentPermissions(docItem.id),
      ])
      setDoctors(docsList)
      setPermissions(permList)
      if (docsList.length > 0 && !selectedDoctorId) {
        setSelectedDoctorId(docsList[0].id)
      }
    } catch (err) {
      showError(err?.response?.data?.error || err.message || 'Make sure the backend server is running on port 5000.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (docItem?.id) {
      loadData()
    }
  }, [docItem?.id])

  const handleShare = async (e) => {
    e.preventDefault()
    if (!selectedDoctorId) {
      showError('Please select a doctor to share with.')
      return
    }
    setSubmitting(true)
    try {
      await shareDocument(docItem.id, selectedDoctorId, duration)
      showSuccess('Access granted and logged in your audit trail.')
      await loadData()
    } catch (err) {
      showError(err?.response?.data?.error || err.message || 'Failed to share document.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleRevoke = async (doctorId) => {
    setRevokingId(doctorId)
    try {
      await revokeDocumentAccess(docItem.id, doctorId)
      showSuccess('Access revoked immediately.')
      await loadData()
    } catch (err) {
      showError(err?.response?.data?.error || err.message || 'Failed to revoke access.')
    } finally {
      setRevokingId(null)
    }
  }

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
                <div className="p-2 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-primary dark:text-teal-400">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">Manage Document Access</h2>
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

            <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
              <form onSubmit={handleShare} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Authorized Doctor
                  </label>
                  {loading ? (
                    <div className="h-10 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse" />
                  ) : doctors.length === 0 ? (
                    <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-3 text-xs text-slate-600 dark:text-slate-400">
                      Book an appointment with a doctor first to share records with them.
                    </div>
                  ) : (
                    <select
                      value={selectedDoctorId}
                      onChange={(e) => setSelectedDoctorId(e.target.value)}
                      className="dashboard-input text-sm"
                    >
                      {doctors.map((d) => (
                        <option key={d.id} value={d.id}>
                          {formatDoctorName(d.name)} — {d.specialization}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Access Duration
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {DURATION_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setDuration(opt.value)}
                        className={`px-3 py-2 rounded-lg text-xs font-medium border transition-colors ${
                          duration === opt.value
                            ? 'bg-primary text-white border-primary'
                            : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting || doctors.length === 0}
                  className="btn-primary w-full inline-flex items-center justify-center gap-2 text-sm disabled:opacity-50"
                >
                  <Share2 className="w-4 h-4" />
                  {submitting ? 'Granting Access...' : 'Grant Access'}
                </button>
              </form>

              <div className="border-t border-slate-200 dark:border-slate-800 pt-5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
                  Sharing History &amp; Active Permissions
                </h3>
                {loading ? (
                  <div className="space-y-2">
                    {[1, 2].map((i) => (
                      <div key={i} className="h-14 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse" />
                    ))}
                  </div>
                ) : permissions.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400 py-4 text-center border border-dashed border-slate-200 dark:border-slate-700 rounded-lg">
                    Not shared via consent firewall yet.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {permissions.map((perm) => (
                      <div
                        key={perm.id}
                        className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <UserCheck className="w-4 h-4 text-slate-500 shrink-0" />
                            <span className="text-sm font-medium text-slate-900 dark:text-white truncate">
                              {formatDoctorName(perm.doctorName)}
                            </span>
                            <span className={`px-2 py-0.5 text-[10px] font-semibold uppercase rounded border ${STATUS_BADGE[perm.status] || STATUS_BADGE.active}`}>
                              {perm.status}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {formatExpiry(perm)}
                          </p>
                        </div>

                        {perm.status === 'active' && (
                          <button
                            onClick={() => handleRevoke(perm.doctorId)}
                            disabled={revokingId === perm.doctorId}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 dark:hover:bg-rose-900/50 transition-colors disabled:opacity-50 shrink-0"
                          >
                            <Ban className="w-3.5 h-3.5" />
                            {revokingId === perm.doctorId ? 'Revoking...' : 'Revoke'}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                Privacy enforcement: Hospital Admins and Super Admins cannot access your private medical records. Every grant, view, download, and revocation is recorded in an immutable audit log.
              </p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export default ShareDocumentModal
