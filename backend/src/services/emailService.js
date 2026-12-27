import { Resend } from 'resend'

let cachedClient = null
let cachedKey = null

function getResendClient() {
  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) return null
  if (!cachedClient || cachedKey !== apiKey) {
    cachedClient = new Resend(apiKey)
    cachedKey = apiKey
  }
  return cachedClient
}

function getFromAddress() {
  const from = process.env.RESEND_FROM_EMAIL || 'onboarding@resend.dev'
  return from.includes('<') ? from : `DocEase <${from}>`
}

const escapeHtml = (value = '') =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

const cleanDoctorName = (name = '') =>
  `Dr. ${String(name).replace(/^(dr\.?\s*)+/gi, '').trim()}`

const baseStyles = `
  body { font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif; background-color: #f8fafc; color: #0f172a; margin: 0; padding: 32px 16px; }
  .container { max-width: 580px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; }
  .header { background: #0f766e; padding: 24px; }
  .header h1 { color: #ffffff; margin: 0; font-size: 20px; font-weight: 700; letter-spacing: -0.02em; }
  .header p { color: #ccfbf1; margin: 4px 0 0; font-size: 12px; }
  .content { padding: 28px 24px; }
  .content h2 { margin: 0 0 12px; font-size: 18px; color: #0f172a; }
  .content p { line-height: 1.6; margin: 0 0 14px; font-size: 14px; color: #334155; }
  .box { background: #f8fafc; border: 1px solid #e2e8f0; padding: 16px; border-radius: 8px; margin: 16px 0; }
  .box-item { margin-bottom: 6px; font-size: 14px; color: #334155; }
  .box-item:last-child { margin-bottom: 0; }
  .box-item strong { color: #0f172a; }
  .footer { background: #f1f5f9; border-top: 1px solid #e2e8f0; padding: 16px 24px; text-align: center; font-size: 12px; color: #64748b; }
`

const getLayout = (title, body) => `
<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>${baseStyles}</style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>DocEase</h1>
      <p>Patient-Owned Health Vault &amp; Clinical Exchange</p>
    </div>
    <div class="content">${body}</div>
    <div class="footer">
      This is an automated notification from DocEase. Please do not reply directly to this email.
    </div>
  </div>
</body>
</html>
`

export async function sendEmail({ to, subject, html }) {
  const client = getResendClient()
  if (!client) {
    console.warn('[EmailService] RESEND_API_KEY missing; skipping email to', to)
    return { success: false, error: 'RESEND_API_KEY is not configured on the backend.' }
  }

  if (!to || !subject || !html) {
    return { success: false, error: 'Invalid email payload: to, subject, and html are required.' }
  }

  try {
    const { data, error } = await client.emails.send({
      from: getFromAddress(),
      to: Array.isArray(to) ? to : [to],
      subject,
      html,
    })

    if (error) {
      console.error('[EmailService] Resend returned error:', error)
      return { success: false, error: error.message || 'Failed to send email via Resend.' }
    }

    return { success: true, id: data?.id || null }
  } catch (err) {
    console.error('[EmailService] Resend exception:', err)
    return { success: false, error: err.message || 'Failed to send email.' }
  }
}

export const sendPatientWelcome = (email, name) =>
  sendEmail({
    to: email,
    subject: 'Welcome to DocEase — Your Health Vault Is Ready',
    html: getLayout(
      'Welcome to DocEase',
      `
      <h2>Hello ${escapeHtml(name || 'there')},</h2>
      <p>Your DocEase patient account has been created successfully.</p>
      <p>You can now search verified hospitals, book appointments, upload medical records for AI organization, and control exactly which doctors can view your files.</p>
      `
    ),
  })

export const sendDoctorCredentials = (email, name, password, hospitalName, hospitalEmail) =>
  sendEmail({
    to: email,
    subject: 'Your DocEase Doctor Account Credentials',
    html: getLayout(
      'Doctor Account Created',
      `
      <h2>Welcome, ${escapeHtml(cleanDoctorName(name))}</h2>
      <p>Your doctor account has been created by <strong>${escapeHtml(hospitalName || 'your hospital')}</strong>.</p>
      <div class="box">
        <div class="box-item"><strong>Hospital:</strong> ${escapeHtml(hospitalName || 'DocEase Provider')}</div>
        ${hospitalEmail ? `<div class="box-item"><strong>Hospital Contact:</strong> ${escapeHtml(hospitalEmail)}</div>` : ''}
        <div class="box-item"><strong>Login Email:</strong> ${escapeHtml(email)}</div>
        <div class="box-item"><strong>Temporary Password:</strong> ${escapeHtml(password)}</div>
      </div>
      <p>You will be required to change this temporary password upon your first login.</p>
      `
    ),
  })

export const sendAppointmentBookedToDoctor = (doctorEmail, patientName, date, time) =>
  sendEmail({
    to: doctorEmail,
    subject: 'New Appointment Request — DocEase',
    html: getLayout(
      'New Appointment Request',
      `
      <h2>New Appointment Request</h2>
      <p><strong>${escapeHtml(patientName || 'A patient')}</strong> has requested an appointment with you.</p>
      <div class="box">
        <div class="box-item"><strong>Date:</strong> ${escapeHtml(date)}</div>
        <div class="box-item"><strong>Time:</strong> ${escapeHtml(time)}</div>
      </div>
      <p>Log in to your Doctor Studio to accept or reject this request.</p>
      `
    ),
  })

export const sendAppointmentStatusToPatient = (patientEmail, patientName, doctorName, date, time, status) => {
  const normalized = String(status || '').toLowerCase()
  const label = normalized.charAt(0).toUpperCase() + normalized.slice(1)
  return sendEmail({
    to: patientEmail,
    subject: `Appointment ${label} — DocEase`,
    html: getLayout(
      `Appointment ${label}`,
      `
      <h2>Hello ${escapeHtml(patientName || 'there')},</h2>
      <p>Your appointment with <strong>${escapeHtml(cleanDoctorName(doctorName))}</strong> has been marked as <strong>${escapeHtml(label)}</strong>.</p>
      <div class="box">
        <div class="box-item"><strong>Date:</strong> ${escapeHtml(date)}</div>
        <div class="box-item"><strong>Time:</strong> ${escapeHtml(time)}</div>
      </div>
      ${
        normalized === 'approved' || normalized === 'accepted'
          ? '<p>You can now upload and share relevant medical records for this visit from your Health Vault.</p>'
          : '<p>You can browse other available slots anytime in your patient portal.</p>'
      }
      `
    ),
  })
}

export const sendAppointmentCancelled = (email, oppositeName, date, time) =>
  sendEmail({
    to: email,
    subject: 'Appointment Cancelled — DocEase',
    html: getLayout(
      'Appointment Cancelled',
      `
      <h2>Appointment Cancelled</h2>
      <p>Your scheduled appointment with <strong>${escapeHtml(oppositeName || 'the other party')}</strong> has been cancelled.</p>
      <div class="box">
        <div class="box-item"><strong>Date:</strong> ${escapeHtml(date)}</div>
        <div class="box-item"><strong>Time:</strong> ${escapeHtml(time)}</div>
      </div>
      `
    ),
  })

export const sendHospitalSubmittedToSuperAdmin = (adminEmail, hospitalName) =>
  sendEmail({
    to: adminEmail,
    subject: 'Action Required: New Hospital Verification — DocEase',
    html: getLayout(
      'New Hospital Registration',
      `
      <h2>New Hospital Verification Pending</h2>
      <p><strong>${escapeHtml(hospitalName || 'A hospital')}</strong> has submitted registration documents for verification.</p>
      <p>Please sign in to the Super Admin portal to review and approve or reject this request.</p>
      `
    ),
  })

export const sendHospitalVerificationStatus = (hospitalEmail, hospitalName, status, reason = '') => {
  const isApproved = String(status).toLowerCase() === 'approved' || String(status).toLowerCase() === 'verified'
  return sendEmail({
    to: hospitalEmail,
    subject: `Hospital Verification ${isApproved ? 'Approved' : 'Rejected'} — DocEase`,
    html: getLayout(
      `Hospital Verification ${isApproved ? 'Approved' : 'Rejected'}`,
      `
      <h2>Hello ${escapeHtml(hospitalName || 'Hospital Admin')},</h2>
      <p>Your hospital verification on DocEase has been <strong>${isApproved ? 'approved' : 'rejected'}</strong>.</p>
      ${reason ? `<div class="box"><div class="box-item"><strong>Reason:</strong> ${escapeHtml(reason)}</div></div>` : ''}
      ${
        isApproved
          ? '<p>Your hospital is now visible to patients and can onboard doctor accounts.</p>'
          : '<p>Please update your submitted documents and reapply from your Hospital Profile page.</p>'
      }
      `
    ),
  })
}

export const sendDocumentUploadNotification = (doctorEmail, doctorName, patientName) =>
  sendEmail({
    to: doctorEmail,
    subject: 'New Medical Record Shared — DocEase',
    html: getLayout(
      'New Medical Record Available',
      `
      <h2>Hello ${escapeHtml(cleanDoctorName(doctorName))},</h2>
      <p><strong>${escapeHtml(patientName || 'A patient')}</strong> has shared a medical document with you.</p>
      <p>Sign in to your Doctor Studio to review the document and its AI summary before your consultation.</p>
      `
    ),
  })

export const sendPrescriptionUploadedToPatient = (patientEmail, patientName, doctorName) =>
  sendEmail({
    to: patientEmail,
    subject: 'New Consultation Report Available — DocEase',
    html: getLayout(
      'Consultation Report Ready',
      `
      <h2>Hello ${escapeHtml(patientName || 'there')},</h2>
      <p><strong>${escapeHtml(cleanDoctorName(doctorName))}</strong> has added a consultation report or prescription to your Health Vault.</p>
      <p>Sign in to your patient portal to review your updated medical history.</p>
      `
    ),
  })

export const sendDoctorLeaveToAdmin = (adminEmail, adminName, doctorName, leaveDate, reason) =>
  sendEmail({
    to: adminEmail,
    subject: `Leave Notice: ${cleanDoctorName(doctorName)} — DocEase`,
    html: getLayout(
      'Doctor Leave Scheduled',
      `
      <h2>Hello ${escapeHtml(adminName || 'Hospital Admin')},</h2>
      <p><strong>${escapeHtml(cleanDoctorName(doctorName))}</strong> has scheduled a leave of absence.</p>
      <div class="box">
        <div class="box-item"><strong>Date:</strong> ${escapeHtml(leaveDate)}</div>
        <div class="box-item"><strong>Reason:</strong> ${escapeHtml(reason || 'Personal Leave')}</div>
      </div>
      `
    ),
  })

export const sendContactInquiry = ({ name, email, subject, message }) => {
  const recipient = process.env.CONTACT_RECEIVER_EMAIL || process.env.RESEND_FROM_EMAIL || 'docease06@gmail.com'
  return sendEmail({
    to: recipient,
    subject: `[DocEase Contact] ${subject}`,
    html: getLayout(
      'New Contact Inquiry',
      `
      <h2>New Contact Form Submission</h2>
      <div class="box">
        <div class="box-item"><strong>Name:</strong> ${escapeHtml(name)}</div>
        <div class="box-item"><strong>Email:</strong> ${escapeHtml(email)}</div>
        <div class="box-item"><strong>Subject:</strong> ${escapeHtml(subject)}</div>
      </div>
      <p>${escapeHtml(message).replace(/\n/g, '<br/>')}</p>
      `
    ),
  })
}
