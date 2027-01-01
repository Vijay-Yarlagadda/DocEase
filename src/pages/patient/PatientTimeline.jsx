import { useEffect, useState, useContext, useMemo } from 'react'
import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import {
  Calendar,
  FileText,
  Stethoscope,
  History,
  FileSearch,
  ChevronRight,
  Tag,
} from 'lucide-react'
import { collection, query, where, onSnapshot } from 'firebase/firestore'
import { db } from '../../services/firebase'
import DashboardPageHeader from '../../components/dashboard/DashboardPageHeader'
import DocumentIntelligenceModal from '../../components/DocumentIntelligenceModal'
import { AuthContext } from '../../context/AuthContext'
import { CATEGORY_LABEL_MAP } from '../../services/aiService'
import { formatDoctorName } from '../../utils/userProfile'
import { useToast } from '../../components/Toast'

const toDateMs = (val) => {
  if (!val) return 0
  if (typeof val === 'string') {
    const t = Date.parse(val)
    return Number.isNaN(t) ? 0 : t
  }
  if (val?.toDate) return val.toDate().getTime()
  if (val instanceof Date) return val.getTime()
  return 0
}

const formatDisplayDate = (ms) => {
  if (!ms) return 'Date unavailable'
  return new Date(ms).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

const FILTER_TABS = [
  { id: 'all', label: 'All Events' },
  { id: 'appointment', label: 'Appointments' },
  { id: 'document', label: 'Documents' },
  { id: 'report', label: 'Reports & Rx' },
]

const TYPE_META = {
  appointment: {
    label: 'Appointment',
    icon: Calendar,
    iconBg: 'bg-teal-50 text-primary border-teal-200 dark:bg-teal-950/60 dark:text-teal-400 dark:border-teal-800',
  },
  document: {
    label: 'Medical Document',
    icon: FileText,
    iconBg: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-400 dark:border-sky-800',
  },
  report: {
    label: 'Consultation Report',
    icon: Stethoscope,
    iconBg: 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700',
  },
}

const PatientTimeline = () => {
  const { user } = useContext(AuthContext)
  const { showError } = useToast()

  const [appointments, setAppointments] = useState([])
  const [documents, setDocuments] = useState([])
  const [reports, setReports] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')
  const [aiTarget, setAiTarget] = useState(null)

  useEffect(() => {
    if (!user?.uid) return
    setLoading(true)

    const ready = { appts: false, docs: false, reps: false }
    const markReady = (key) => {
      ready[key] = true
      if (ready.appts && ready.docs && ready.reps) {
        setLoading(false)
      }
    }

    const apptsQuery = query(collection(db, 'appointments'), where('patientId', '==', user.uid))
    const docsQuery = query(collection(db, 'documents'), where('patientUid', '==', user.uid))
    const reportsQuery = query(collection(db, 'reports'), where('patientId', '==', user.uid))

    const unsubAppts = onSnapshot(
      apptsQuery,
      (snap) => {
        setAppointments(snap.docs.map((d) => ({ id: d.id, ...d.data() })))
        markReady('appts')
      },
      (err) => {
        showError(err.message || 'Failed to load appointments.')
        markReady('appts')
      }
    )

    const unsubDocs = onSnapshot(
      docsQuery,
      (snap) => {
        setDocuments(snap.docs.map((d) => ({ id: d.id, ...d.data() })))
        markReady('docs')
      },
      (err) => {
        showError(err.message || 'Failed to load medical documents.')
        markReady('docs')
      }
    )

    const unsubReports = onSnapshot(
      reportsQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
        list.sort((a, b) => (toDateMs(b.createdAt) || toDateMs(b.updatedAt)) - (toDateMs(a.createdAt) || toDateMs(a.updatedAt)))
        setReports(list)
        markReady('reps')
      },
      (err) => {
        console.warn('[Timeline] Reports listener fallback:', err.message)
        setReports([])
        markReady('reps')
      }
    )

    return () => {
      unsubAppts()
      unsubDocs()
      unsubReports()
    }
  }, [user?.uid])

  const events = useMemo(() => {
    const list = []

    appointments.forEach((a) => {
      const sortMs = toDateMs(a.appointmentDate) || toDateMs(a.createdAt)
      list.push({
        id: `appt-${a.id}`,
        type: 'appointment',
        sortMs,
        title: `Appointment with ${formatDoctorName(a.doctorName)}`,
        subtitle: `${a.hospitalName || 'Hospital'} · ${a.appointmentDate || ''} ${a.appointmentTime ? `at ${a.appointmentTime}` : ''}`.trim(),
        badge: a.status || 'pending',
        link: `/patient/appointments/${a.id}`,
      })
    })

    documents.forEach((d) => {
      const sortMs = toDateMs(d.uploadedAt) || toDateMs(d.createdAt)
      list.push({
        id: `doc-${d.id}`,
        type: 'document',
        sortMs,
        title: d.fileName || 'Medical Document',
        subtitle: d.uploadedByRole === 'doctor' ? 'Uploaded by doctor (Prescription/Record)' : 'Uploaded to your Health Vault',
        category: d.category || null,
        summary: d.aiResult?.summary?.summary || '',
        rawDoc: d,
      })
    })

    reports.forEach((r) => {
      const sortMs = toDateMs(r.createdAt) || toDateMs(r.updatedAt)
      const medCount = Array.isArray(r.medications) ? r.medications.length : 0
      list.push({
        id: `rep-${r.id}`,
        type: 'report',
        sortMs,
        title: r.diagnosis || 'Consultation Report',
        subtitle: medCount > 0 ? `${medCount} prescribed ${medCount === 1 ? 'medication' : 'medications'}` : 'Digital consultation report & prescription',
        summary: r.recommendations || '',
        link: r.appointmentId ? `/patient/appointments/${r.appointmentId}` : null,
      })
    })

    const filtered = filter === 'all' ? list : list.filter((e) => e.type === filter)
    return filtered.sort((a, b) => b.sortMs - a.sortMs)
  }, [appointments, documents, reports, filter])

  return (
    <div>
      <DashboardPageHeader
        role="patient"
        title="Medical History Timeline"
        subtitle="Chronological record of your appointments, uploaded documents, AI summaries, and digital prescriptions."
        action={
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            Live Updates
          </span>
        }
      />

      <div className="flex flex-wrap items-center gap-2 mb-6">
        {FILTER_TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setFilter(tab.id)}
            className={`px-4 py-2 rounded-lg text-sm font-medium border transition-colors ${
              filter === tab.id
                ? 'bg-primary text-white border-primary'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="dashboard-card"
      >
        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-20 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
            ))}
          </div>
        ) : events.length === 0 ? (
          <div className="py-12 text-center border border-dashed border-slate-300 dark:border-slate-700 rounded-xl">
            <History className="w-8 h-8 mx-auto text-slate-400 mb-3" />
            <p className="text-sm text-slate-600 dark:text-slate-400">
              No medical history events match this filter yet.
            </p>
          </div>
        ) : (
          <div className="relative pl-6 border-l-2 border-slate-200 dark:border-slate-800 space-y-5">
            {events.map((event) => {
              const meta = TYPE_META[event.type]
              const Icon = meta.icon
              return (
                <div key={event.id} className="relative">
                  <span
                    className={`absolute -left-[37px] top-3 flex h-7 w-7 items-center justify-center rounded-full border ${meta.iconBg}`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </span>

                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4">
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                            {meta.label}
                          </span>
                          {event.badge && (
                            <span className="px-2 py-0.5 text-[10px] font-semibold uppercase rounded border border-teal-200 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300">
                              {event.badge}
                            </span>
                          )}
                          {event.category && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200">
                              <Tag className="w-3 h-3" />
                              {CATEGORY_LABEL_MAP[event.category] || event.category}
                            </span>
                          )}
                        </div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">{event.title}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{event.subtitle}</p>
                        {event.summary && (
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5 leading-relaxed line-clamp-3">
                            {event.summary}
                          </p>
                        )}
                      </div>

                      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                        <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {formatDisplayDate(event.sortMs)}
                        </span>
                        {event.type === 'document' && event.rawDoc && (
                          <button
                            onClick={() => setAiTarget(event.rawDoc)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-primary text-white hover:bg-primary-dark transition-colors"
                          >
                            <FileSearch className="w-3 h-3" />
                            AI Insights
                          </button>
                        )}
                        {event.link && (
                          <Link
                            to={event.link}
                            className="inline-flex items-center gap-0.5 text-xs font-semibold text-primary dark:text-teal-400 hover:underline"
                          >
                            View details <ChevronRight className="w-3.5 h-3.5" />
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </motion.div>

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

export default PatientTimeline
