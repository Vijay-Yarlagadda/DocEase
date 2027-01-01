import { Printer, Pill, Calendar, CheckCircle2, FileText } from 'lucide-react'
import { formatDoctorName } from '../utils/userProfile'

const escapeHtml = (value = '') =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

export function openPrintablePrescription({ appointment, report }) {
  const medications = Array.isArray(report?.medications) ? report.medications : []
  const doctorLabel = formatDoctorName(appointment?.doctorName || '')
  const hospitalName = appointment?.hospitalName || 'DocEase Care Provider'
  const patientName = appointment?.patientName || 'Patient'
  const visitDate = appointment?.appointmentDate || new Date().toISOString().split('T')[0]

  const medRowsHtml = medications.length
    ? medications
        .map(
          (m, idx) => `
          <tr>
            <td>${idx + 1}</td>
            <td><strong>${escapeHtml(m.name)}</strong></td>
            <td>${escapeHtml(m.dosage || '—')}</td>
            <td>${escapeHtml(m.frequency || '—')}</td>
            <td>${escapeHtml(m.duration || '—')}</td>
            <td>${escapeHtml(m.instructions || '—')}</td>
          </tr>
        `
        )
        .join('')
    : `<tr><td colspan="6" style="white-space:pre-line;padding:12px;">${escapeHtml(report?.prescription || 'No medications listed.')}</td></tr>`

  const html = `
  <!doctype html>
  <html>
  <head>
    <meta charset="utf-8" />
    <title>DocEase Prescription — ${escapeHtml(patientName)}</title>
    <style>
      body { font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif; color: #0f172a; margin: 0; padding: 32px; background: #ffffff; }
      .sheet { max-width: 820px; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 10px; overflow: hidden; }
      .header { background: #0f766e; color: #ffffff; padding: 20px 28px; display: flex; justify-content: space-between; align-items: flex-start; }
      .header h1 { margin: 0; font-size: 20px; }
      .header p { margin: 4px 0 0; font-size: 12px; color: #ccfbf1; }
      .meta { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; padding: 18px 28px; background: #f8fafc; border-bottom: 1px solid #e2e8f0; font-size: 13px; }
      .meta strong { color: #334155; display: block; font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 2px; }
      .section { padding: 18px 28px; border-bottom: 1px solid #e2e8f0; }
      .section h2 { margin: 0 0 10px; font-size: 13px; text-transform: uppercase; letter-spacing: 0.05em; color: #0f766e; }
      .section p { margin: 0; font-size: 13px; line-height: 1.6; white-space: pre-line; }
      table { width: 100%; border-collapse: collapse; font-size: 12px; }
      th { text-align: left; background: #f1f5f9; border: 1px solid #cbd5e1; padding: 8px 10px; font-size: 11px; text-transform: uppercase; color: #334155; }
      td { border: 1px solid #e2e8f0; padding: 8px 10px; vertical-align: top; }
      .footer { padding: 20px 28px; display: flex; justify-content: space-between; align-items: flex-end; font-size: 12px; color: #64748b; }
      .sig { text-align: right; }
      .sig-line { border-top: 1px solid #334155; width: 190px; margin-bottom: 6px; margin-left: auto; }
      @media print { body { padding: 0; } .sheet { border: none; } }
    </style>
  </head>
  <body>
    <div class="sheet">
      <div class="header">
        <div>
          <h1>${escapeHtml(hospitalName)}</h1>
          <p>Digital Consultation Report &amp; Prescription — Issued via DocEase</p>
        </div>
        <div style="text-align:right;">
          <strong style="font-size:14px;">${escapeHtml(doctorLabel)}</strong>
          <p>Visit Date: ${escapeHtml(visitDate)}</p>
        </div>
      </div>

      <div class="meta">
        <div><strong>Patient Name</strong>${escapeHtml(patientName)}</div>
        <div><strong>Appointment Time</strong>${escapeHtml(appointment?.appointmentTime || '—')}</div>
        <div><strong>Hospital</strong>${escapeHtml(hospitalName)}</div>
        <div><strong>Follow-Up Date</strong>${escapeHtml(report?.followUpDate || 'As advised')}</div>
      </div>

      ${report?.symptoms ? `<div class="section"><h2>Presenting Symptoms</h2><p>${escapeHtml(report.symptoms)}</p></div>` : ''}

      <div class="section">
        <h2>Diagnosis</h2>
        <p>${escapeHtml(report?.diagnosis || '—')}</p>
      </div>

      <div class="section">
        <h2>Rx — Prescribed Medications</h2>
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Medicine</th>
              <th>Dosage</th>
              <th>Frequency</th>
              <th>Duration</th>
              <th>Instructions</th>
            </tr>
          </thead>
          <tbody>${medRowsHtml}</tbody>
        </table>
      </div>

      ${report?.dietAdvice ? `<div class="section"><h2>Diet &amp; Tablet Intake Advice</h2><p>${escapeHtml(report.dietAdvice)}</p></div>` : ''}

      ${report?.recommendations ? `<div class="section"><h2>Follow-Up Recommendations</h2><p>${escapeHtml(report.recommendations)}</p></div>` : ''}

      <div class="footer">
        <div>Generated digitally via DocEase Health Vault.<br/>Reference ID: ${escapeHtml(report?.id || appointment?.id || '')}</div>
        <div class="sig">
          <div class="sig-line"></div>
          <strong style="color:#0f172a;">${escapeHtml(doctorLabel)}</strong>
        </div>
      </div>
    </div>
    <script>window.onload = function() { window.print(); };</script>
  </body>
  </html>
  `

  const win = window.open('', '_blank', 'width=920,height=720')
  if (!win) return
  win.document.open()
  win.document.write(html)
  win.document.close()
}

const ReportDisplay = ({ appointment, report, showSuccessBanner = false }) => {
  if (!report) return null
  const medications = Array.isArray(report.medications) ? report.medications : []

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {showSuccessBanner ? (
          <div className="inline-flex items-center gap-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-3 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="w-4 h-4" />
            Consultation report &amp; prescription issued
          </div>
        ) : (
          <div />
        )}

        <button
          type="button"
          onClick={() => openPrintablePrescription({ appointment, report })}
          className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
        >
          <Printer className="w-3.5 h-3.5" />
          Print / Save PDF
        </button>
      </div>

      {report.symptoms && (
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
            Presenting Symptoms
          </h3>
          <div className="p-3.5 bg-slate-50 dark:bg-slate-950 rounded-lg text-slate-700 dark:text-slate-200 text-sm border border-slate-200 dark:border-slate-800">
            {report.symptoms}
          </div>
        </div>
      )}

      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
          Diagnosis
        </h3>
        <div className="p-3.5 bg-slate-50 dark:bg-slate-950 rounded-lg text-slate-900 dark:text-white font-medium text-sm border border-slate-200 dark:border-slate-800">
          {report.diagnosis}
        </div>
      </div>

      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5 flex items-center gap-1.5">
          <Pill className="w-3.5 h-3.5 text-primary dark:text-teal-400" />
          Prescription (Rx)
        </h3>
        {medications.length > 0 ? (
          <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Medicine</th>
                  <th className="px-3 py-2.5 font-semibold">Dosage</th>
                  <th className="px-3 py-2.5 font-semibold">Frequency</th>
                  <th className="px-3 py-2.5 font-semibold">Duration</th>
                  <th className="px-3 py-2.5 font-semibold">Instructions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 bg-white dark:bg-slate-900">
                {medications.map((m, idx) => (
                  <tr key={`${m.name}-${idx}`} className="text-slate-700 dark:text-slate-200">
                    <td className="px-3 py-2.5 font-semibold text-slate-900 dark:text-white">{m.name}</td>
                    <td className="px-3 py-2.5">{m.dosage || '—'}</td>
                    <td className="px-3 py-2.5">{m.frequency || '—'}</td>
                    <td className="px-3 py-2.5">{m.duration || '—'}</td>
                    <td className="px-3 py-2.5 text-slate-500 dark:text-slate-400">{m.instructions || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-3.5 bg-slate-50 dark:bg-slate-950 rounded-lg text-slate-700 dark:text-slate-200 text-sm border border-slate-200 dark:border-slate-800 whitespace-pre-line flex items-start gap-2">
            <FileText className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
            <span>{report.prescription}</span>
          </div>
        )}
      </div>

      {report.dietAdvice && (
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
            Diet &amp; Tablet Intake Advice
          </h3>
          <div className="p-3.5 bg-teal-50 dark:bg-teal-950/40 rounded-lg text-slate-700 dark:text-slate-200 text-sm border border-teal-200 dark:border-teal-800">
            {report.dietAdvice}
          </div>
        </div>
      )}

      {report.recommendations && (
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
            Recommendations
          </h3>
          <div className="p-3.5 bg-slate-50 dark:bg-slate-950 rounded-lg text-slate-700 dark:text-slate-200 text-sm border border-slate-200 dark:border-slate-800">
            {report.recommendations}
          </div>
        </div>
      )}

      {report.followUpDate && (
        <div className="inline-flex items-center gap-2 text-xs font-medium text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 rounded-lg px-3 py-2">
          <Calendar className="w-3.5 h-3.5" />
          Recommended Follow-up: {report.followUpDate}
        </div>
      )}
    </div>
  )
}

export default ReportDisplay
