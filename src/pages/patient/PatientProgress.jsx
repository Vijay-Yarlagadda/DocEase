import { useEffect, useState, useContext, useMemo } from 'react'
import { motion } from 'framer-motion'
import {
  Activity,
  Droplets,
  Moon,
  Printer,
  Save,
  Utensils,
  Pill,
  Calendar,
  CheckSquare,
  Square,
  AlertCircle,
} from 'lucide-react'
import DashboardPageHeader from '../../components/dashboard/DashboardPageHeader'
import { AuthContext } from '../../context/AuthContext'
import { useToast } from '../../components/Toast'
import { getReportsForPatient } from '../../services/reportService'
import {
  toDateKey,
  saveDailyHealthLog,
  getPatientHealthLogs,
  buildMedicationDashboardData,
  openPrintableProgressReport,
} from '../../services/healthLogService'
import { getDisplayName } from '../../utils/userProfile'

const EMPTY_FORM = () => ({
  mood: 'good',
  symptomScore: 1,
  waterGlasses: 8,
  sleepHours: 7,
  meals: { breakfast: '', lunch: '', dinner: '', snacks: '' },
  tabletsTaken: [],
  vitals: { weight: '', bloodPressure: '', bloodSugar: '' },
  notes: '',
})

const MOOD_OPTIONS = [
  { value: 'good', label: 'Good', cls: 'bg-teal-50 text-teal-800 border-teal-300 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-700' },
  { value: 'okay', label: 'Okay', cls: 'bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700' },
  { value: 'low', label: 'Low', cls: 'bg-rose-50 text-rose-800 border-rose-300 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-700' },
]

const PatientProgress = () => {
  const { user } = useContext(AuthContext)
  const { showSuccess, showError } = useToast()

  const [selectedDate, setSelectedDate] = useState(toDateKey())
  const [logs, setLogs] = useState([])
  const [medications, setMedications] = useState([])
  const [form, setForm] = useState(EMPTY_FORM())
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const loadData = async () => {
    if (!user?.uid) return
    setLoading(true)
    try {
      const logList = await getPatientHealthLogs(user.uid, 30)
      setLogs(logList)

      try {
        const reps = await getReportsForPatient(user.uid)
        const { allMedications } = buildMedicationDashboardData(reps)
        setMedications(allMedications)
      } catch (e) {
        console.warn('[Progress] Could not load reports for tablet checklist:', e.message)
      }

      const existing = logList.find((l) => l.date === selectedDate)
      if (existing) {
        setForm({
          mood: existing.mood || 'okay',
          symptomScore: existing.symptomScore ?? 0,
          waterGlasses: existing.waterGlasses ?? 0,
          sleepHours: existing.sleepHours ?? 0,
          meals: {
            breakfast: existing.meals?.breakfast || '',
            lunch: existing.meals?.lunch || '',
            dinner: existing.meals?.dinner || '',
            snacks: existing.meals?.snacks || '',
          },
          tabletsTaken: Array.isArray(existing.tabletsTaken) ? existing.tabletsTaken : [],
          vitals: {
            weight: existing.vitals?.weight || '',
            bloodPressure: existing.vitals?.bloodPressure || '',
            bloodSugar: existing.vitals?.bloodSugar || '',
          },
          notes: existing.notes || '',
        })
      }
    } catch (err) {
      showError(err.message || 'Failed to load 30-day progress logs.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [user?.uid])

  // Populate form when switching date
  useEffect(() => {
    const existing = logs.find((l) => l.date === selectedDate)
    if (existing) {
      setForm({
        mood: existing.mood || 'okay',
        symptomScore: existing.symptomScore ?? 0,
        waterGlasses: existing.waterGlasses ?? 0,
        sleepHours: existing.sleepHours ?? 0,
        meals: {
          breakfast: existing.meals?.breakfast || '',
          lunch: existing.meals?.lunch || '',
          dinner: existing.meals?.dinner || '',
          snacks: existing.meals?.snacks || '',
        },
        tabletsTaken: Array.isArray(existing.tabletsTaken) ? existing.tabletsTaken : [],
        vitals: {
          weight: existing.vitals?.weight || '',
          bloodPressure: existing.vitals?.bloodPressure || '',
          bloodSugar: existing.vitals?.bloodSugar || '',
        },
        notes: existing.notes || '',
      })
    } else {
      setForm(EMPTY_FORM())
    }
  }, [selectedDate, logs])

  const stats = useMemo(() => {
    const count = logs.length
    if (count === 0) {
      return { daysLogged: 0, avgWater: '0', avgSleep: '0', avgSymptom: '0' }
    }
    const totalWater = logs.reduce((s, l) => s + Number(l.waterGlasses || 0), 0)
    const totalSleep = logs.reduce((s, l) => s + Number(l.sleepHours || 0), 0)
    const totalSym = logs.reduce((s, l) => s + Number(l.symptomScore || 0), 0)
    return {
      daysLogged: count,
      avgWater: (totalWater / count).toFixed(1),
      avgSleep: (totalSleep / count).toFixed(1),
      avgSymptom: (totalSym / count).toFixed(1),
    }
  }, [logs])

  // Build 30-day grid (oldest -> today)
  const last30Days = useMemo(() => {
    const logMap = new Map(logs.map((l) => [l.date, l]))
    const list = []
    for (let i = 29; i >= 0; i--) {
      const d = new Date()
      d.setDate(d.getDate() - i)
      const key = toDateKey(d)
      list.push({ key, label: d.getDate(), log: logMap.get(key) || null })
    }
    return list
  }, [logs])

  const toggleTablet = (medId) => {
    setForm((prev) => {
      const exists = prev.tabletsTaken.includes(medId)
      return {
        ...prev,
        tabletsTaken: exists
          ? prev.tabletsTaken.filter((id) => id !== medId)
          : [...prev.tabletsTaken, medId],
      }
    })
  }

  const handleSave = async (e) => {
    e.preventDefault()
    if (!user?.uid) return
    setSaving(true)
    try {
      await saveDailyHealthLog(user.uid, selectedDate, form)
      showSuccess(`Saved check-in for ${selectedDate}.`)
      const refreshed = await getPatientHealthLogs(user.uid, 30)
      setLogs(refreshed)
    } catch (err) {
      showError(err.message || 'Failed to save daily check-in.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <DashboardPageHeader
        role="patient"
        title="30-Day Health Progress"
        subtitle="Track daily medicines, meals, hydration, sleep, and symptoms — and export a clean 30-day report for your doctor."
        action={
          <button
            type="button"
            onClick={() =>
              openPrintableProgressReport({
                patientName: getDisplayName(user),
                logs,
                stats,
                medications,
              })
            }
            className="btn-primary inline-flex items-center gap-2 text-sm"
          >
            <Printer className="w-4 h-4" />
            Export 30-Day PDF
          </button>
        }
      />

      {/* 4 KPI summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="dashboard-card">
          <p className="text-xs text-slate-500 dark:text-slate-400">Days Logged</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">{stats.daysLogged} / 30</p>
        </div>
        <div className="dashboard-card">
          <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1"><Droplets className="w-3.5 h-3.5 text-sky-600" /> Avg Water</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">{stats.avgWater} gl</p>
        </div>
        <div className="dashboard-card">
          <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1"><Moon className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" /> Avg Sleep</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">{stats.avgSleep} hr</p>
        </div>
        <div className="dashboard-card">
          <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1"><Activity className="w-3.5 h-3.5 text-primary dark:text-teal-400" /> Avg Symptom</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">{stats.avgSymptom}/5</p>
        </div>
      </div>

      {/* 30-Day Calendar Activity Strip */}
      <div className="dashboard-card mb-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Calendar className="w-4 h-4 text-primary dark:text-teal-400" />
            Last 30 Days Tracker (click any day to view or log)
          </h2>
          <div className="flex items-center gap-3 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded bg-teal-600 inline-block" /> Good</span>
            <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded bg-amber-500 inline-block" /> Okay</span>
            <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded bg-rose-500 inline-block" /> Low</span>
            <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded bg-slate-200 dark:bg-slate-800 inline-block" /> Not logged</span>
          </div>
        </div>
        <div className="grid grid-cols-10 sm:grid-cols-15 gap-1.5" style={{ gridTemplateColumns: 'repeat(10, minmax(0, 1fr))' }}>
          {last30Days.map(({ key, label, log }) => {
            const bg = !log
              ? 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'
              : log.mood === 'good'
                ? 'bg-teal-600 text-white border-teal-700'
                : log.mood === 'okay'
                  ? 'bg-amber-500 text-white border-amber-600'
                  : 'bg-rose-500 text-white border-rose-600'
            const active = selectedDate === key
            return (
              <button
                key={key}
                type="button"
                onClick={() => setSelectedDate(key)}
                title={log ? `${key}: ${log.mood}, Symptom ${log.symptomScore}/5` : `${key}: Not logged`}
                className={`h-9 rounded-lg border text-xs font-semibold transition-all ${bg} ${active ? 'ring-2 ring-slate-900 dark:ring-white' : ''}`}
              >
                {label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Daily Check-in Form */}
      <motion.form
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        onSubmit={handleSave}
        className="dashboard-card space-y-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Daily Check-In</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Save your medicines, meals, hydration, and symptoms for {selectedDate}</p>
          </div>
          <input
            type="date"
            max={toDateKey()}
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="dashboard-input text-sm w-auto"
          />
        </div>

        {loading ? (
          <div className="h-40 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
        ) : (
          <>
            {/* Mood & Basic metrics */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">How did you feel?</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {MOOD_OPTIONS.map((m) => (
                    <button
                      key={m.value}
                      type="button"
                      onClick={() => setForm({ ...form, mood: m.value })}
                      className={`py-2 rounded-lg text-xs font-semibold border transition-colors ${
                        form.mood === m.value
                          ? m.cls
                          : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Symptom Severity (0–5)
                </label>
                <input
                  type="number"
                  min="0"
                  max="5"
                  value={form.symptomScore}
                  onChange={(e) => setForm({ ...form, symptomScore: e.target.value })}
                  className="dashboard-input text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Water (glasses)</label>
                <input
                  type="number"
                  min="0"
                  max="30"
                  value={form.waterGlasses}
                  onChange={(e) => setForm({ ...form, waterGlasses: e.target.value })}
                  className="dashboard-input text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Sleep (hours)</label>
                <input
                  type="number"
                  min="0"
                  max="24"
                  step="0.5"
                  value={form.sleepHours}
                  onChange={(e) => setForm({ ...form, sleepHours: e.target.value })}
                  className="dashboard-input text-sm"
                />
              </div>
            </div>

            {/* Prescribed Tablets Checklist */}
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                <Pill className="w-3.5 h-3.5 text-primary dark:text-teal-400" />
                Prescribed Tablets Taken on {selectedDate}
              </h3>
              {medications.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950 border border-dashed border-slate-300 dark:border-slate-700 rounded-lg p-3">
                  No structured prescriptions found yet — once your doctor issues a digital prescription, medicines appear here as a daily checklist!
                </p>
              ) : (
                <div className="grid sm:grid-cols-2 gap-2">
                  {medications.slice(0, 12).map((m) => {
                    const checked = form.tabletsTaken.includes(m.id)
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => toggleTablet(m.id)}
                        className={`flex items-center gap-2.5 p-3 rounded-lg border text-left text-xs transition-colors ${
                          checked
                            ? 'bg-teal-50 dark:bg-teal-950/50 border-teal-300 dark:border-teal-700 text-teal-900 dark:text-teal-200'
                            : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {checked ? <CheckSquare className="w-4 h-4 text-primary dark:text-teal-400 shrink-0" /> : <Square className="w-4 h-4 text-slate-400 shrink-0" />}
                        <span className="min-w-0 truncate">
                          <strong>{m.name}</strong> {m.dosage} · {m.frequency}
                        </span>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Day-to-Day Meals */}
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                <Utensils className="w-3.5 h-3.5 text-primary dark:text-teal-400" />
                Day-to-Day Meals (Optional)
              </h3>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {['breakfast', 'lunch', 'dinner', 'snacks'].map((meal) => (
                  <div key={meal}>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1 capitalize">{meal}</label>
                    <input
                      type="text"
                      placeholder={`e.g., ${meal === 'breakfast' ? 'Idli & fruit' : meal === 'lunch' ? 'Dal, rice & salad' : meal === 'dinner' ? 'Light soup & roti' : 'Nuts / tea'}`}
                      value={form.meals[meal]}
                      onChange={(e) => setForm({ ...form, meals: { ...form.meals, [meal]: e.target.value } })}
                      className="dashboard-input text-xs py-2"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Vitals & Notes */}
            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Weight (optional)</label>
                <input
                  type="text"
                  placeholder="e.g., 68 kg"
                  value={form.vitals.weight}
                  onChange={(e) => setForm({ ...form, vitals: { ...form.vitals, weight: e.target.value } })}
                  className="dashboard-input text-xs py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Blood Pressure (optional)</label>
                <input
                  type="text"
                  placeholder="e.g., 120/80"
                  value={form.vitals.bloodPressure}
                  onChange={(e) => setForm({ ...form, vitals: { ...form.vitals, bloodPressure: e.target.value } })}
                  className="dashboard-input text-xs py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Blood Sugar (optional)</label>
                <input
                  type="text"
                  placeholder="e.g., 98 mg/dL"
                  value={form.vitals.bloodSugar}
                  onChange={(e) => setForm({ ...form, vitals: { ...form.vitals, bloodSugar: e.target.value } })}
                  className="dashboard-input text-xs py-2"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Daily Notes / Symptoms</label>
              <textarea
                rows="2"
                placeholder="Any side effects, pain changes, or questions for your next doctor visit..."
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="dashboard-input text-sm resize-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5" />
                Self-tracking data stays private in your Health Vault to help you and your doctor monitor recovery.
              </p>
              <button type="submit" disabled={saving} className="btn-primary inline-flex items-center gap-2 text-sm disabled:opacity-60">
                <Save className="w-4 h-4" />
                {saving ? 'Saving...' : 'Save Check-In'}
              </button>
            </div>
          </>
        )}
      </motion.form>
    </div>
  )
}

export default PatientProgress
