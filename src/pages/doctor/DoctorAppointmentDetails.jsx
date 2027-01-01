import { useState, useEffect, useContext, useMemo } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  Calendar,
  Clock,
  MapPin,
  User,
  FileText,
  Download,
  Eye,
  ArrowLeft,
  CheckCircle,
  XCircle,
  Stethoscope,
  Plus,
  Trash2,
  FileSearch,
  AlertTriangle,
  Tag,
} from 'lucide-react'
import { getAppointmentById, updateAppointmentStatus, notifyPatientPrescriptionUploaded } from '../../services/appointmentService'
import { getDocumentsForAppointment, createPatientDocument } from '../../services/documentService'
import { uploadFileToCloudinary } from '../../services/cloudinaryService'
import { CATEGORY_LABEL_MAP } from '../../services/aiService'
import { formatDoctorName } from '../../utils/userProfile'
import { AuthContext } from '../../context/AuthContext'
import FilePreviewModal from '../../components/FilePreviewModal'
import DocumentIntelligenceModal from '../../components/DocumentIntelligenceModal'
import ReportDisplay from '../../components/PrescriptionPrintView'
import { useToast } from '../../components/Toast'
import { generateReport, getReportForAppointment } from '../../services/reportService'
import { sendNotification } from '../../services/notificationService'

const EMPTY_MED = () => ({ name: '', dosage: '', frequency: '', duration: '', instructions: '' })

const DoctorAppointmentDetails = () => {
  const { appointmentId } = useParams()
  const navigate = useNavigate()
  const { user } = useContext(AuthContext)
  const { showError, showSuccess } = useToast()

  const [appointment, setAppointment] = useState(null)
  const [documents, setDocuments] = useState([])
  const [loading, setLoading] = useState(true)
  const [previewDocument, setPreviewDocument] = useState(null)
  const [aiTarget, setAiTarget] = useState(null)

  const [report, setReport] = useState(null)
  const [generatingReport, setGeneratingReport] = useState(false)
  const [reportForm, setReportForm] = useState({
    symptoms: '',
    diagnosis: '',
    dietAdvice: '',
    recommendations: '',
    followUpDate: '',
  })
  const [medications, setMedications] = useState([EMPTY_MED()])
  const [uploading, setUploading] = useState(false)

  useEffect(() => {
    const fetchData = async () => {
      try {
        const appt = await getAppointmentById(appointmentId)
        if (!appt || (appt.doctorId !== user.uid && appt.doctorId !== user.id)) {
          showError('Appointment not found or unauthorized')
          navigate('/doctor/appointments')
          return
        }
        setAppointment(appt)

        const docs = await getDocumentsForAppointment(appointmentId, user)
        setDocuments(docs)

        const existingReport = await getReportForAppointment(appointmentId, user)
        setReport(existingReport)
      } catch (err) {
        console.error('FETCH DATA ERROR:', err)
        showError('Failed to load appointment details: ' + (err.message || 'Unknown error'))
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [appointmentId, user, navigate])

  const aiBriefDocs = useMemo(
    () =>
      documents.filter(
        (d) =>
          d.uploadedByRole !== 'doctor' &&
          (d.aiStatus === 'completed' || d.aiResult?.summary?.summary || d.category)
      ),
    [documents]
  )

  const handleStatusChange = async (newStatus) => {
    try {
      await updateAppointmentStatus(appointmentId, newStatus)
      setAppointment((prev) => ({ ...prev, status: newStatus }))
      showSuccess(`Appointment marked as ${newStatus}`)

      await sendNotification({
        recipientId: appointment.patientId,
        title: `Appointment ${newStatus}`,
        message: `Your appointment with ${formatDoctorName(user.name || user.firstName)} has been marked as ${newStatus}.`,
        type: 'appointment',
        link: `/patient/appointments/${appointmentId}`,
      })
    } catch (err) {
      showError(`Failed to mark appointment as ${newStatus}`)
    }
  }

  const handleFileSelected = async (file) => {
    if (!file) return
    if (file.size > 10 * 1024 * 1024) {
      showError('File is too large. Maximum size is 10MB')
      return
    }

    setUploading(true)
    try {
      const uploadResult = await uploadFileToCloudinary({
        file,
        folder: `patient-documents/${appointment.patientId}/appointments/${appointmentId}`,
      })

      await createPatientDocument({
        appointmentId,
        patientUid: appointment.patientId,
        patientName: appointment.patientName,
        patientEmail: '',
        doctorId: user.uid || user.id,
        hospitalId: appointment.hospitalId,
        fileName: file.name,
        fileUrl: uploadResult.secure_url,
        mimeType: file.type,
        uploadedByRole: 'doctor',
      })

      showSuccess('Prescription document uploaded successfully')
      const docs = await getDocumentsForAppointment(appointmentId, user)
      setDocuments(docs)
      await notifyPatientPrescriptionUploaded(appointment.patientId, user.name || user.firstName)
    } catch (err) {
      showError(err.message || 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0]
    await handleFileSelected(file)
    event.target.value = ''
  }

  const updateMedication = (index, field, value) => {
    setMedications((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row))
    )
  }

  const addMedicationRow = () => setMedications((prev) => [...prev, EMPTY_MED()])
  const removeMedicationRow = (index) => {
    setMedications((prev) => (prev.length === 1 ? prev : prev.filter((_, idx) => idx !== index)))
  }

  const handleGenerateReport = async (e) => {
    e.preventDefault()
    const cleanMeds = medications
      .map((m) => ({
        name: m.name.trim(),
        dosage: m.dosage.trim(),
        frequency: m.frequency.trim(),
        duration: m.duration.trim(),
        instructions: m.instructions.trim(),
      }))
      .filter((m) => m.name)

    if (!reportForm.diagnosis.trim()) {
      showError('Diagnosis is required.')
      return
    }
    if (cleanMeds.length === 0) {
      showError('Please add at least one medication row.')
      return
    }

    // Backwards-compatible readable prescription text alongside structured array
    const prescriptionSummary = cleanMeds
      .map((m, idx) => {
        const parts = [m.name, m.dosage, m.frequency, m.duration].filter(Boolean).join(' · ')
        return `${idx + 1}. ${parts}${m.instructions ? ` (${m.instructions})` : ''}`
      })
      .join('\n')

    setGeneratingReport(true)
    try {
      const reportData = {
        appointmentId,
        doctorId: user.uid || user.id,
        patientId: appointment.patientId,
        symptoms: reportForm.symptoms.trim(),
        diagnosis: reportForm.diagnosis.trim(),
        medications: cleanMeds,
        prescription: prescriptionSummary,
        dietAdvice: reportForm.dietAdvice.trim(),
        recommendations: reportForm.recommendations.trim(),
        followUpDate: reportForm.followUpDate || '',
      }

      const newReportId = await generateReport(reportData)
      setReport({ id: newReportId, ...reportData })
      showSuccess('Digital consultation report & prescription issued.')

      await sendNotification({
        recipientId: appointment.patientId,
        title: 'New Medical Report & Prescription',
        message: `${formatDoctorName(user.name || user.firstName)} issued a digital consultation report for your appointment.`,
        type: 'report',
        link: `/patient/appointments/${appointmentId}`,
      })

      await notifyPatientPrescriptionUploaded(appointment.patientId, user.name || user.firstName)
    } catch (err) {
      showError('Failed to generate report')
    } finally {
      setGeneratingReport(false)
    }
  }

  if (loading) {
    return (
      <div className="p-8 space-y-6">
        <div className="h-40 animate-pulse bg-slate-200 dark:bg-slate-800 rounded-xl" />
        <div className="h-64 animate-pulse bg-slate-200 dark:bg-slate-800 rounded-xl" />
      </div>
    )
  }

  if (!appointment) return null

  return (
    <div className="max-w-5xl mx-auto py-4 space-y-6">
      <button
        onClick={() => navigate('/doctor/appointments')}
        className="flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Appointments
      </button>

      {/* Appointment Summary Card */}
      <div className="dashboard-card">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 mb-5">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">Consultation Studio</h1>
            <div className="flex items-center gap-3 flex-wrap">
              <span className={`px-2.5 py-0.5 rounded-md text-xs font-semibold uppercase tracking-wide border ${
                appointment.status === 'pending' ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800' :
                appointment.status === 'approved' ? 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800' :
                appointment.status === 'completed' ? 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800' :
                'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
              }`}>
                {appointment.status}
              </span>

              {appointment.status === 'pending' && (
                <div className="flex items-center gap-2">
                  <button onClick={() => handleStatusChange('approved')} className="text-xs font-semibold bg-teal-700 text-white px-3 py-1 rounded-md hover:bg-teal-800 transition-colors">
                    Approve
                  </button>
                  <button onClick={() => handleStatusChange('cancelled')} className="text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 px-3 py-1 rounded-md hover:bg-rose-100 transition-colors">
                    Reject
                  </button>
                </div>
              )}
              {appointment.status === 'approved' && (
                <div className="flex items-center gap-2">
                  <button onClick={() => handleStatusChange('completed')} className="text-xs font-semibold bg-sky-700 text-white px-3 py-1 rounded-md hover:bg-sky-800 transition-colors flex items-center gap-1">
                    <CheckCircle className="w-3.5 h-3.5" /> Mark Completed
                  </button>
                  <button onClick={() => handleStatusChange('missed')} className="text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200 px-3 py-1 rounded-md hover:bg-slate-200 transition-colors flex items-center gap-1">
                    <XCircle className="w-3.5 h-3.5" /> Mark Missed
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 bg-slate-50 dark:bg-slate-950 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
          <div>
            <p className="text-xs text-slate-500 mb-1 flex items-center gap-1.5"><User className="w-3.5 h-3.5" /> Patient</p>
            <p className="font-semibold text-sm text-slate-900 dark:text-white">{appointment.patientName}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500 mb-1 flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5" /> Hospital</p>
            <p className="font-semibold text-sm text-slate-900 dark:text-white">{appointment.hospitalName}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500 mb-1 flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" /> Date</p>
            <p className="font-semibold text-sm text-slate-900 dark:text-white">{appointment.appointmentDate}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500 mb-1 flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" /> Time</p>
            <p className="font-semibold text-sm text-slate-900 dark:text-white">{appointment.appointmentTime}</p>
          </div>
        </div>
      </div>

      {/* Pre-Visit AI Consultation Brief (Authorized docs only) */}
      {aiBriefDocs.length > 0 && (
        <div className="dashboard-card">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <FileSearch className="w-5 h-5 text-sky-700 dark:text-sky-400" />
              Pre-Visit AI Consultation Brief
            </h2>
            <span className="text-xs text-slate-500">
              Aggregated from {aiBriefDocs.length} authorized patient {aiBriefDocs.length === 1 ? 'record' : 'records'}
            </span>
          </div>

          <div className="flex items-start gap-2 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-xs text-amber-800 dark:text-amber-200 mb-4">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>Supporting summary only — not a diagnosis. Always verify values against the original medical documents below.</span>
          </div>

          <div className="space-y-3">
            {aiBriefDocs.map((docItem) => {
              const summaryText = docItem.aiResult?.summary?.summary
              const measurements = docItem.aiResult?.ocr?.extractedFields?.measurements || []
              return (
                <div
                  key={docItem.id}
                  className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-2"
                >
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">{docItem.fileName}</span>
                      {docItem.category && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200">
                          <Tag className="w-3 h-3" />
                          {CATEGORY_LABEL_MAP[docItem.category] || docItem.category}
                        </span>
                      )}
                    </div>
                    <button
                      onClick={() => setAiTarget(docItem)}
                      className="text-xs font-semibold text-sky-700 dark:text-sky-400 hover:underline"
                    >
                      Inspect Full AI View
                    </button>
                  </div>

                  {summaryText && (
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">{summaryText}</p>
                  )}

                  {measurements.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {measurements.slice(0, 6).map((m, idx) => (
                        <span
                          key={`${m.label}-${idx}`}
                          className="px-2 py-0.5 text-[11px] rounded border border-teal-200 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 font-medium"
                        >
                          {m.label}: {m.value} {m.unit}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Documents & Prescriptions */}
      <div className="dashboard-card">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Documents &amp; Prescriptions</h2>
          {(appointment.status === 'approved' || appointment.status === 'completed') && (
            <div>
              <input
                type="file"
                id="doc-upload"
                className="hidden"
                accept=".pdf,image/*"
                onChange={handleFileChange}
                disabled={uploading}
              />
              <label
                htmlFor="doc-upload"
                className={`btn-primary px-4 py-2 text-xs cursor-pointer inline-flex items-center gap-2 ${uploading ? 'opacity-50 pointer-events-none' : ''}`}
              >
                {uploading ? 'Uploading...' : 'Upload Prescription File'}
              </label>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-2">
              <Stethoscope className="w-4 h-4 text-sky-700 dark:text-sky-400" /> Uploaded Prescriptions
            </h3>
            <div className="space-y-2.5">
              {documents.filter((d) => d.uploadedByRole === 'doctor').length === 0 ? (
                <div className="text-center p-5 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-500 text-xs">
                  You haven&apos;t uploaded any prescription files for this appointment.
                </div>
              ) : (
                documents
                  .filter((d) => d.uploadedByRole === 'doctor')
                  .map((docItem) => (
                    <div key={docItem.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl gap-3">
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-400 border border-sky-200 dark:border-sky-800">
                          <FileText className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="font-medium text-sm text-slate-900 dark:text-white">{docItem.fileName}</p>
                          <p className="text-xs text-slate-500">Uploaded {docItem.uploadedAt ? new Date(docItem.uploadedAt?.toDate ? docItem.uploadedAt.toDate() : docItem.uploadedAt).toLocaleDateString() : 'Just now'}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button onClick={() => setPreviewDocument(docItem)} className="btn-secondary px-3 py-1.5 text-xs inline-flex items-center gap-1.5">
                          <Eye className="w-3.5 h-3.5" /> Preview
                        </button>
                        <a href={docItem.fileUrl} target="_blank" rel="noreferrer" className="btn-primary px-3 py-1.5 text-xs inline-flex items-center gap-1.5">
                          <Download className="w-3.5 h-3.5" /> Download
                        </a>
                      </div>
                    </div>
                  ))
              )}
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-2">
              <User className="w-4 h-4 text-primary dark:text-teal-400" /> Patient Medical Records
            </h3>
            <div className="space-y-2.5">
              {documents.filter((d) => d.uploadedByRole !== 'doctor').length === 0 ? (
                <div className="text-center p-5 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-500 text-xs">
                  The patient hasn&apos;t uploaded any documents for this appointment yet.
                </div>
              ) : (
                documents
                  .filter((d) => d.uploadedByRole !== 'doctor')
                  .map((docItem) => (
                    <div key={docItem.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl gap-3">
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-primary dark:text-teal-400 border border-teal-200 dark:border-teal-800">
                          <FileText className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="font-medium text-sm text-slate-900 dark:text-white">{docItem.fileName}</p>
                          <p className="text-xs text-slate-500">Uploaded {docItem.uploadedAt ? new Date(docItem.uploadedAt?.toDate ? docItem.uploadedAt.toDate() : docItem.uploadedAt).toLocaleDateString() : 'Just now'}</p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button onClick={() => setAiTarget(docItem)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-sky-700 hover:bg-sky-800 text-white transition-colors">
                          <FileSearch className="w-3.5 h-3.5" /> AI Insights
                        </button>
                        <button onClick={() => setPreviewDocument(docItem)} className="btn-secondary px-3 py-1.5 text-xs inline-flex items-center gap-1.5">
                          <Eye className="w-3.5 h-3.5" /> Preview
                        </button>
                        <a href={docItem.fileUrl} target="_blank" rel="noreferrer" className="btn-primary px-3 py-1.5 text-xs inline-flex items-center gap-1.5">
                          <Download className="w-3.5 h-3.5" /> Download
                        </a>
                      </div>
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Structured Digital Consultation Report & Prescription Studio */}
      {(appointment.status === 'completed' || report) && (
        <div className="dashboard-card">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-5">
            Digital Consultation Report &amp; Prescription
          </h2>

          {report ? (
            <ReportDisplay appointment={appointment} report={report} showSuccessBanner />
          ) : (
            <form onSubmit={handleGenerateReport} className="space-y-5">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Diagnosis <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={reportForm.diagnosis}
                    onChange={(e) => setReportForm({ ...reportForm, diagnosis: e.target.value })}
                    className="dashboard-input text-sm"
                    placeholder="e.g., Acute Viral Pharyngitis"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Follow-Up Date (Optional)
                  </label>
                  <input
                    type="date"
                    value={reportForm.followUpDate}
                    onChange={(e) => setReportForm({ ...reportForm, followUpDate: e.target.value })}
                    className="dashboard-input text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Presenting Symptoms / Clinical Observations
                </label>
                <textarea
                  rows="2"
                  value={reportForm.symptoms}
                  onChange={(e) => setReportForm({ ...reportForm, symptoms: e.target.value })}
                  className="dashboard-input text-sm resize-none"
                  placeholder="e.g., Mild fever and sore throat for 2 days..."
                />
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Prescribed Medications (Rx) <span className="text-rose-500">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={addMedicationRow}
                    className="btn-secondary inline-flex items-center gap-1 px-3 py-1.5 text-xs"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Medicine
                  </button>
                </div>

                <div className="space-y-2.5">
                  {medications.map((row, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
                    >
                      <input
                        type="text"
                        required
                        placeholder="Medicine name"
                        value={row.name}
                        onChange={(e) => updateMedication(idx, 'name', e.target.value)}
                        className="dashboard-input text-xs py-2 sm:col-span-3"
                      />
                      <input
                        type="text"
                        placeholder="Dosage (500 mg)"
                        value={row.dosage}
                        onChange={(e) => updateMedication(idx, 'dosage', e.target.value)}
                        className="dashboard-input text-xs py-2 sm:col-span-2"
                      />
                      <input
                        type="text"
                        placeholder="Freq (1-0-1)"
                        value={row.frequency}
                        onChange={(e) => updateMedication(idx, 'frequency', e.target.value)}
                        className="dashboard-input text-xs py-2 sm:col-span-2"
                      />
                      <input
                        type="text"
                        placeholder="Duration (5 days)"
                        value={row.duration}
                        onChange={(e) => updateMedication(idx, 'duration', e.target.value)}
                        className="dashboard-input text-xs py-2 sm:col-span-2"
                      />
                      <input
                        type="text"
                        placeholder="After food"
                        value={row.instructions}
                        onChange={(e) => updateMedication(idx, 'instructions', e.target.value)}
                        className="dashboard-input text-xs py-2 sm:col-span-2"
                      />
                      <button
                        type="button"
                        onClick={() => removeMedicationRow(idx)}
                        disabled={medications.length === 1}
                        className="sm:col-span-1 flex items-center justify-center p-2 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 disabled:opacity-30"
                        title="Remove row"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Diet &amp; Tablet Intake Advice (Optional)
                </label>
                <textarea
                  rows="2"
                  value={reportForm.dietAdvice}
                  onChange={(e) => setReportForm({ ...reportForm, dietAdvice: e.target.value })}
                  className="dashboard-input text-sm resize-none"
                  placeholder="e.g., Warm fluids, avoid spicy/oily foods for 5 days, take tablets strictly after meals."
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Follow-up Recommendations
                </label>
                <textarea
                  rows="2"
                  value={reportForm.recommendations}
                  onChange={(e) => setReportForm({ ...reportForm, recommendations: e.target.value })}
                  className="dashboard-input text-sm resize-none"
                  placeholder="e.g., Adequate hydration, return in 7 days if symptoms persist."
                />
              </div>

              <div className="pt-2 flex justify-end">
                <button type="submit" disabled={generatingReport} className="btn-primary text-sm">
                  {generatingReport ? 'Issuing Report...' : 'Issue Consultation Report & Prescription'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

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

export default DoctorAppointmentDetails
