import { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'
import * as emailService from '../services/emailService.js'

const router = Router()

const ACTION_MAP = {
  sendPatientWelcome: (p) => emailService.sendPatientWelcome(p.email, p.name),
  sendDoctorCredentials: (p) =>
    emailService.sendDoctorCredentials(p.email, p.name, p.password, p.hospitalName, p.hospitalEmail),
  sendAppointmentBookedToDoctor: (p) =>
    emailService.sendAppointmentBookedToDoctor(p.doctorEmail, p.patientName, p.date, p.time),
  sendAppointmentStatusToPatient: (p) =>
    emailService.sendAppointmentStatusToPatient(p.patientEmail, p.patientName, p.doctorName, p.date, p.time, p.status),
  sendAppointmentCancelled: (p) =>
    emailService.sendAppointmentCancelled(p.email, p.oppositeName, p.date, p.time),
  sendHospitalSubmittedToSuperAdmin: (p) =>
    emailService.sendHospitalSubmittedToSuperAdmin(p.adminEmail, p.hospitalName),
  sendHospitalVerificationStatus: (p) =>
    emailService.sendHospitalVerificationStatus(p.hospitalEmail, p.hospitalName, p.status, p.reason),
  sendDocumentUploadNotification: (p) =>
    emailService.sendDocumentUploadNotification(p.doctorEmail, p.doctorName, p.patientName),
  sendPrescriptionUploadedToPatient: (p) =>
    emailService.sendPrescriptionUploadedToPatient(p.patientEmail, p.patientName, p.doctorName),
  sendDoctorLeaveToAdmin: (p) =>
    emailService.sendDoctorLeaveToAdmin(p.adminEmail, p.adminName, p.doctorName, p.leaveDate, p.reason),
}

// Protect transactional email dispatch with Firebase ID token verification
router.post('/send', requireAuth, async (req, res) => {
  try {
    const { action, payload = {} } = req.body || {}
    const handler = ACTION_MAP[action]

    if (!handler) {
      return res.status(400).json({
        success: false,
        error: `Unsupported email action: ${action || 'none'}`,
      })
    }

    const result = await handler(payload)
    if (result.success) {
      return res.status(200).json(result)
    }
    return res.status(502).json(result)
  } catch (err) {
    console.error('[Emails Route] Error:', err)
    return res.status(500).json({
      success: false,
      error: 'Internal error while sending email.',
    })
  }
})

export default router
