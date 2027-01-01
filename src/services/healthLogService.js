import {
  collection,
  doc,
  setDoc,
  getDocs,
  query,
  where,
  serverTimestamp,
} from 'firebase/firestore'
import { db } from './firebase'

const HEALTH_LOGS_COLLECTION = 'healthLogs'

export const toDateKey = (date = new Date()) => {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/**
 * Deterministic log ID per patient per day so saving updates that day's entry cleanly.
 */
const logDocId = (patientUid, dateKey) => `${patientUid}_${dateKey}`

export const saveDailyHealthLog = async (patientUid, dateKey, payload) => {
  if (!patientUid || !dateKey) throw new Error('Patient UID and date are required.')
  const ref = doc(db, HEALTH_LOGS_COLLECTION, logDocId(patientUid, dateKey))
  await setDoc(
    ref,
    {
      patientUid,
      date: dateKey,
      mood: payload.mood || 'okay', // good | okay | low
      symptomScore: Number(payload.symptomScore) || 0, // 0 (none) to 5 (severe)
      waterGlasses: Number(payload.waterGlasses) || 0,
      sleepHours: Number(payload.sleepHours) || 0,
      meals: {
        breakfast: (payload.meals?.breakfast || '').trim(),
        lunch: (payload.meals?.lunch || '').trim(),
        dinner: (payload.meals?.dinner || '').trim(),
        snacks: (payload.meals?.snacks || '').trim(),
      },
      tabletsTaken: Array.isArray(payload.tabletsTaken) ? payload.tabletsTaken : [],
      vitals: {
        weight: (payload.vitals?.weight || '').trim(),
        bloodPressure: (payload.vitals?.bloodPressure || '').trim(),
        bloodSugar: (payload.vitals?.bloodSugar || '').trim(),
      },
      notes: (payload.notes || '').trim(),
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  )
}

export const getPatientHealthLogs = async (patientUid, days = 30) => {
  if (!patientUid) return []
  const q = query(collection(db, HEALTH_LOGS_COLLECTION), where('patientUid', '==', patientUid))
  const snap = await getDocs(q)
  const cutoff = new Date()
  cutoff.setDate(cutoff.getDate() - (days - 1))
  const cutoffKey = toDateKey(cutoff)

  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((log) => (log.date || '') >= cutoffKey)
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
}

/**
 * Safely parse common Indian/clinical frequency strings (e.g. "1-0-1", "1-1-1", "0-0-1",
 * "twice daily", "once daily", "morning & night") into Morning / Afternoon / Night slots.
 */
export const parseMedicationSlots = (frequency = '') => {
  const f = String(frequency).toLowerCase().trim()
  const slots = []

  // Pattern like 1-0-1, 1-1-1, 0-1-0, 1-0-0
  const dashMatch = f.match(/(\d)\s*[-/]\s*(\d)\s*[-/]\s*(\d)/)
  if (dashMatch) {
    if (dashMatch[1] !== '0') slots.push('Morning')
    if (dashMatch[2] !== '0') slots.push('Afternoon')
    if (dashMatch[3] !== '0') slots.push('Night')
    return slots.length ? slots : ['As directed']
  }

  if (f.includes('morning')) slots.push('Morning')
  if (f.includes('afternoon') || f.includes('noon') || f.includes('lunch')) slots.push('Afternoon')
  if (f.includes('night') || f.includes('evening') || f.includes('bedtime')) slots.push('Night')
  if (slots.length) return slots

  if (f.includes('thrice') || f.includes('three') || f.includes('tid') || f.includes('tds')) {
    return ['Morning', 'Afternoon', 'Night']
  }
  if (f.includes('twice') || f.includes('two') || f.includes('bid') || f.includes('bd')) {
    return ['Morning', 'Night']
  }
  if (f.includes('once') || f.includes('od') || f.includes('daily')) {
    return ['Morning']
  }
  return ['As directed']
}

/**
 * Build flat, sorted prescription list and daily Morning/Afternoon/Night intake schedule
 * from all consultation reports for a patient.
 */
export const buildMedicationDashboardData = (reports = []) => {
  const allMedications = []
  const schedule = { Morning: [], Afternoon: [], Night: [], 'As directed': [] }
  const dietNotes = []

  reports.forEach((rep) => {
    const reportDate = rep.createdAt?.toDate
      ? rep.createdAt.toDate().toISOString().split('T')[0]
      : rep.followUpDate || ''

    if (rep.dietAdvice && rep.dietAdvice.trim()) {
      dietNotes.push({
        reportId: rep.id,
        appointmentId: rep.appointmentId,
        diagnosis: rep.diagnosis || 'Consultation',
        date: reportDate,
        advice: rep.dietAdvice.trim(),
      })
    }

    if (Array.isArray(rep.medications) && rep.medications.length > 0) {
      rep.medications.forEach((m, idx) => {
        if (!m?.name?.trim()) return
        const entry = {
          id: `${rep.id}_${idx}`,
          reportId: rep.id,
          appointmentId: rep.appointmentId,
          diagnosis: rep.diagnosis || 'Consultation',
          date: reportDate,
          name: m.name.trim(),
          dosage: m.dosage || '',
          frequency: m.frequency || '',
          duration: m.duration || '',
          instructions: m.instructions || '',
        }
        allMedications.push(entry)
        const slots = parseMedicationSlots(m.frequency)
        slots.forEach((slot) => {
          schedule[slot].push(entry)
        })
      })
    }
  })

  return { allMedications, schedule, dietNotes }
}

/**
 * Generate a printable 30-day patient health & recovery progress report PDF via browser print dialog.
 */
const escapeHtml = (value = '') =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

export const openPrintableProgressReport = ({ patientName, logs, stats, medications = [] }) => {
  const rowsHtml = logs
    .map(
      (log) => `
      <tr>
        <td><strong>${escapeHtml(log.date)}</strong></td>
        <td>${escapeHtml(log.mood || '—')}</td>
        <td>${escapeHtml(log.symptomScore ?? '—')}/5</td>
        <td>${escapeHtml(log.waterGlasses ?? 0)} gl</td>
        <td>${escapeHtml(log.sleepHours ?? 0)} hr</td>
        <td>${escapeHtml((log.tabletsTaken || []).length)}</td>
        <td>${escapeHtml(
          [
            log.meals?.breakfast && `B: ${log.meals.breakfast}`,
            log.meals?.lunch && `L: ${log.meals.lunch}`,
            log.meals?.dinner && `D: ${log.meals.dinner}`,
          ]
            .filter(Boolean)
            .join(' | ') || '—'
        )}</td>
        <td>${escapeHtml(log.notes || '—')}</td>
      </tr>
    `
    )
    .join('')

  const medsHtml = medications.length
    ? medications
        .slice(0, 12)
        .map(
          (m) =>
            `<li><strong>${escapeHtml(m.name)}</strong> ${escapeHtml(m.dosage)} — ${escapeHtml(m.frequency)} (${escapeHtml(m.duration || 'as advised')}) ${m.instructions ? `[${escapeHtml(m.instructions)}]` : ''}</li>`
        )
        .join('')
    : '<li>No structured prescriptions recorded yet.</li>'

  const html = `
  <!doctype html>
  <html>
  <head>
    <meta charset="utf-8" />
    <title>DocEase 30-Day Health Progress — ${escapeHtml(patientName)}</title>
    <style>
      body { font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif; color: #0f172a; margin: 0; padding: 28px; background: #fff; }
      .sheet { max-width: 960px; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 10px; overflow: hidden; }
      .header { background: #0f766e; color: #fff; padding: 20px 26px; display: flex; justify-content: space-between; align-items: flex-start; }
      .header h1 { margin: 0; font-size: 20px; }
      .header p { margin: 4px 0 0; font-size: 12px; color: #ccfbf1; }
      .stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; padding: 16px 26px; background: #f8fafc; border-bottom: 1px solid #e2e8f0; }
      .stat { background: #fff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 12px; }
      .stat small { display: block; font-size: 10px; text-transform: uppercase; color: #64748b; }
      .stat strong { font-size: 18px; color: #0f766e; }
      .section { padding: 16px 26px; border-bottom: 1px solid #e2e8f0; }
      .section h2 { margin: 0 0 10px; font-size: 12px; text-transform: uppercase; letter-spacing: 0.05em; color: #0f766e; }
      table { width: 100%; border-collapse: collapse; font-size: 10.5px; }
      th { text-align: left; background: #f1f5f9; border: 1px solid #cbd5e1; padding: 6px 8px; font-size: 10px; text-transform: uppercase; color: #334155; }
      td { border: 1px solid #e2e8f0; padding: 6px 8px; vertical-align: top; }
      ul { margin: 0; padding-left: 18px; font-size: 12px; line-height: 1.6; }
      .footer { padding: 14px 26px; font-size: 11px; color: #64748b; display: flex; justify-content: space-between; }
      @media print { body { padding: 0; } .sheet { border: none; } }
    </style>
  </head>
  <body>
    <div class="sheet">
      <div class="header">
        <div>
          <h1>30-Day Health &amp; Recovery Progress Report</h1>
          <p>Patient: ${escapeHtml(patientName)} · Exported from DocEase Health Vault</p>
        </div>
        <div style="text-align:right;font-size:12px;">
          <strong>Generated</strong><br/>${escapeHtml(new Date().toLocaleDateString())}
        </div>
      </div>

      <div class="stats">
        <div class="stat"><small>Days Logged</small><strong>${stats.daysLogged} / 30</strong></div>
        <div class="stat"><small>Avg Water</small><strong>${stats.avgWater} gl</strong></div>
        <div class="stat"><small>Avg Sleep</small><strong>${stats.avgSleep} hr</strong></div>
        <div class="stat"><small>Avg Symptom</small><strong>${stats.avgSymptom}/5</strong></div>
      </div>

      <div class="section">
        <h2>Current Prescribed Medications</h2>
        <ul>${medsHtml}</ul>
      </div>

      <div class="section">
        <h2>Daily Check-In Log (Last 30 Days)</h2>
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Mood</th>
              <th>Symptom</th>
              <th>Water</th>
              <th>Sleep</th>
              <th>Pills</th>
              <th>Meals Logged</th>
              <th>Notes</th>
            </tr>
          </thead>
          <tbody>${rowsHtml || '<tr><td colspan="8" style="text-align:center;padding:14px;">No daily entries logged yet.</td></tr>'}</tbody>
        </table>
      </div>

      <div class="footer">
        <span>Self-reported tracking file to assist doctor follow-up consultations. Not a medical diagnosis.</span>
        <span>DocEase</span>
      </div>
    </div>
    <script>window.onload = function() { window.print(); };</script>
  </body>
  </html>
  `

  const win = window.open('', '_blank', 'width=1020,height=740')
  if (!win) return
  win.document.open()
  win.document.write(html)
  win.document.close()
}
