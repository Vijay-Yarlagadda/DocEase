import { useState, useEffect, useContext, useMemo } from 'react'
import { motion } from 'framer-motion'
import {
  Calendar,
  FileText,
  Clock,
  Plus,
  ChevronRight,
  Pill,
  Utensils,
  Activity,
  Sun,
  Sunset,
  Moon,
  AlertCircle,
} from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import DashboardPageHeader from '../../components/dashboard/DashboardPageHeader'
import StatCard from '../../components/dashboard/StatCard'
import { getPatientAppointments } from '../../services/appointmentService'
import { getReportsForPatient } from '../../services/reportService'
import { buildMedicationDashboardData } from '../../services/healthLogService'
import { AuthContext } from '../../context/AuthContext'
import { useToast } from '../../components/Toast'

const GENERAL_DIET_TIPS = [
  'Take prescribed medicines at the same time each day with water unless your doctor says otherwise.',
  'Prefer balanced home-cooked meals with protein, vegetables, and whole grains during recovery.',
  'Stay hydrated (around 7–9 glasses of water daily unless fluid-restricted by your doctor).',
  'Log your daily meals, sleep, and symptoms inside the 30-Day Progress Tracker for your follow-up visit.',
]

const SLOT_META = {
  Morning: { icon: Sun, cls: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800' },
  Afternoon: { icon: Sunset, cls: 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800' },
  Night: { icon: Moon, cls: 'bg-slate-100 text-slate-800 border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700' },
}

const PatientDashboard = () => {
  const { user } = useContext(AuthContext)
  const { showError } = useToast()
  const navigate = useNavigate()

  const [appointments, setAppointments] = useState([])
  const [reports, setReports] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user?.uid) return
    const fetchDashboardData = async () => {
      try {
        const appts = await getPatientAppointments(user.uid)
        appts.sort((a, b) => new Date(a.appointmentDate) - new Date(b.appointmentDate))
        setAppointments(appts)

        try {
          const reps = await getReportsForPatient(user.uid)
          setReports(reps)
        } catch (repErr) {
          console.warn('[PatientDashboard] Reports fetch fallback:', repErr.message)
          setReports([])
        }
      } catch (err) {
        showError(err?.message || 'Failed to load dashboard data')
      } finally {
        setLoading(false)
      }
    }
    fetchDashboardData()
  }, [user?.uid])

  const upcomingAppts = appointments.filter(
    (a) => new Date(a.appointmentDate) >= new Date(new Date().setHours(0, 0, 0, 0)) && a.status !== 'cancelled'
  )
  const pastAppts = appointments.filter(
    (a) => new Date(a.appointmentDate) < new Date(new Date().setHours(0, 0, 0, 0)) || a.status === 'completed'
  )

  const { allMedications, schedule, dietNotes } = useMemo(
    () => buildMedicationDashboardData(reports),
    [reports]
  )

  const handlePastAppointmentsClick = () => {
    if (pastAppts.length === 1) {
      navigate(`/patient/appointments/${pastAppts[0].id}`)
    } else {
      const hasCompleted = pastAppts.some((a) => a.status === 'completed')
      navigate(`/patient/appointments?tab=${hasCompleted ? 'completed' : 'missed'}`)
    }
  }

  const stats = [
    { icon: Calendar, label: 'Upcoming Appointments', value: upcomingAppts.length.toString(), change: 'Scheduled', iconBg: 'bg-sky-700', onClick: () => navigate('/patient/appointments') },
    { icon: Pill, label: 'Prescribed Medicines', value: allMedications.length.toString(), change: 'Across visits', iconBg: 'bg-teal-700', onClick: () => navigate('/patient/timeline') },
    { icon: Clock, label: 'Past Appointments', value: pastAppts.length.toString(), change: 'History', iconBg: 'bg-slate-800', onClick: handlePastAppointmentsClick },
    { icon: Activity, label: '30-Day Progress', value: 'Track', change: 'Open Report', iconBg: 'bg-emerald-700', onClick: () => navigate('/patient/progress') },
  ]

  const quickActions = [
    { icon: Calendar, label: 'Book Appointment', to: '/patient/hospitals' },
    { icon: FileText, label: 'My Records Vault', to: '/patient/documents' },
    { icon: Activity, label: '30-Day Progress Tracker', to: '/patient/progress' },
    { icon: Clock, label: 'Medical Timeline', to: '/patient/timeline' },
  ]

  return (
    <div>
      <DashboardPageHeader
        role="patient"
        title="Patient Dashboard"
        subtitle="Track appointments, full prescription list, daily tablet intake, diet guidance, and 30-day recovery progress."
        action={
          <Link to="/patient/hospitals" className="btn-primary inline-flex items-center text-sm">
            <Plus className="w-4 h-4 mr-2" />
            Book Appointment
          </Link>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5 mb-8">
        {stats.map((stat, index) => (
          <StatCard key={stat.label} {...stat} delay={index * 0.05} />
        ))}
      </div>

      {/* Upcoming Appointments + Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="lg:col-span-2 dashboard-card"
        >
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Upcoming Appointments</h2>
            <Link to="/patient/appointments" className="text-sm font-medium text-primary dark:text-teal-400 hover:underline">
              View all
            </Link>
          </div>

          <div className="space-y-3">
            {loading ? (
              [1, 2].map((i) => <div key={i} className="h-20 animate-pulse bg-slate-100 dark:bg-slate-800 rounded-xl" />)
            ) : upcomingAppts.length === 0 ? (
              <div className="text-center py-8 text-sm text-slate-500 border border-dashed border-slate-200 dark:border-slate-700 rounded-xl">
                No upcoming appointments scheduled.
              </div>
            ) : (
              upcomingAppts.slice(0, 4).map((appointment) => (
                <Link
                  key={appointment.id}
                  to={`/patient/appointments/${appointment.id}`}
                  className="flex items-center justify-between p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 border-l-4 border-l-primary hover:border-slate-300 dark:hover:border-slate-700 transition-colors group"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="p-2 rounded-lg bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800">
                      <Calendar className="w-4 h-4 text-primary dark:text-teal-400" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-slate-900 dark:text-white truncate">{appointment.doctorName}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {appointment.hospitalName} &bull; {appointment.appointmentDate} at {appointment.appointmentTime}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-primary shrink-0" />
                </Link>
              ))
            )}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.05 }}
          className="dashboard-card"
        >
          <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-4">Quick Actions</h2>
          <div className="space-y-2.5">
            {quickActions.map((action) => {
              const Icon = action.icon
              return (
                <Link
                  key={action.label}
                  to={action.to}
                  className="w-full flex items-center gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-primary dark:hover:border-teal-600 transition-colors group"
                >
                  <div className="p-2 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700">
                    <Icon className="w-4 h-4 text-primary dark:text-teal-400" />
                  </div>
                  <span className="font-medium text-sm text-slate-900 dark:text-slate-200">{action.label}</span>
                </Link>
              )
            })}
          </div>
        </motion.div>
      </div>

      {/* Complete Prescription List (Across All Doctor Visits) */}
      <div className="dashboard-card mb-8">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Pill className="w-5 h-5 text-primary dark:text-teal-400" />
            My Prescription List
          </h2>
          <Link to="/patient/timeline" className="text-xs font-semibold text-primary dark:text-teal-400 hover:underline">
            View Full Timeline
          </Link>
        </div>

        {loading ? (
          <div className="h-24 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
        ) : allMedications.length === 0 ? (
          <div className="text-center py-8 text-sm text-slate-500 border border-dashed border-slate-200 dark:border-slate-700 rounded-xl">
            No prescribed medicines yet. After a doctor issues a consultation report, all your prescriptions appear here automatically.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <tr>
                  <th className="px-3.5 py-2.5 font-semibold">Medicine</th>
                  <th className="px-3.5 py-2.5 font-semibold">Dosage</th>
                  <th className="px-3.5 py-2.5 font-semibold">Frequency</th>
                  <th className="px-3.5 py-2.5 font-semibold">Duration</th>
                  <th className="px-3.5 py-2.5 font-semibold">Instructions</th>
                  <th className="px-3.5 py-2.5 font-semibold">Visit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {allMedications.map((m) => (
                  <tr key={m.id} className="text-slate-700 dark:text-slate-200">
                    <td className="px-3.5 py-2.5 font-semibold text-slate-900 dark:text-white">{m.name}</td>
                    <td className="px-3.5 py-2.5">{m.dosage || '—'}</td>
                    <td className="px-3.5 py-2.5">{m.frequency || '—'}</td>
                    <td className="px-3.5 py-2.5">{m.duration || '—'}</td>
                    <td className="px-3.5 py-2.5 text-slate-500 dark:text-slate-400">{m.instructions || '—'}</td>
                    <td className="px-3.5 py-2.5">
                      {m.appointmentId ? (
                        <Link to={`/patient/appointments/${m.appointmentId}`} className="text-primary dark:text-teal-400 font-medium hover:underline">
                          {m.date || 'View Rx'}
                        </Link>
                      ) : (
                        m.date || '—'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Daily Tablet Intake Suggestions + Diet & Recovery Suggestions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="dashboard-card">
          <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
            <Clock className="w-5 h-5 text-primary dark:text-teal-400" />
            Daily Tablet Intake Schedule
          </h2>
          {allMedications.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Your Morning / Afternoon / Night pill schedule builds automatically from your prescribed frequencies (e.g., <code>1-0-1</code>, <code>Twice daily</code>).
            </p>
          ) : (
            <div className="space-y-3">
              {['Morning', 'Afternoon', 'Night'].map((slot) => {
                const items = schedule[slot] || []
                const meta = SLOT_META[slot]
                const Icon = meta.icon
                return (
                  <div key={slot} className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 bg-slate-50 dark:bg-slate-950">
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-semibold ${meta.cls}`}>
                        <Icon className="w-3 h-3" /> {slot}
                      </span>
                      <span className="text-[11px] text-slate-500">{items.length} {items.length === 1 ? 'medicine' : 'medicines'}</span>
                    </div>
                    {items.length === 0 ? (
                      <p className="text-xs text-slate-400">None scheduled</p>
                    ) : (
                      <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-200">
                        {items.map((m) => (
                          <li key={`${slot}-${m.id}`}>
                            <strong>{m.name}</strong> {m.dosage} {m.instructions ? `— ${m.instructions}` : ''}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <div className="dashboard-card">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Utensils className="w-5 h-5 text-primary dark:text-teal-400" />
              Diet &amp; Recovery Suggestions
            </h2>
            <Link to="/patient/progress" className="text-xs font-semibold text-primary dark:text-teal-400 hover:underline">
              Log Today&apos;s Meals
            </Link>
          </div>

          {dietNotes.length > 0 && (
            <div className="space-y-2.5 mb-4">
              {dietNotes.slice(0, 3).map((note) => (
                <div key={note.reportId} className="rounded-lg border border-teal-200 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/40 p-3">
                  <p className="text-[11px] font-semibold text-teal-800 dark:text-teal-300 uppercase mb-1">
                    Doctor Advice · {note.diagnosis}
                  </p>
                  <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">{note.advice}</p>
                </div>
              ))}
            </div>
          )}

          <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300 list-disc list-inside leading-relaxed">
            {GENERAL_DIET_TIPS.map((tip, i) => (
              <li key={i}>{tip}</li>
            ))}
          </ul>

          <p className="mt-4 flex items-start gap-1.5 text-[11px] text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-lg px-3 py-2">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            General wellness guidance only — always follow your doctor&apos;s exact dosage and diet instructions.
          </p>
        </div>
      </div>
    </div>
  )
}

export default PatientDashboard
