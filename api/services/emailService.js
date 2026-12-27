import dotenv from 'dotenv'
dotenv.config()

const getResendKey = () => process.env.RESEND_API_KEY
const getFromAddress = () => {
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

const sendEmail = async ({ to, subject, html }) => {
  const apiKey = getResendKey()
  if (!apiKey) {
    return { success: false, error: 'Missing RESEND_API_KEY environment variable.' }
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: getFromAddress(),
        to: Array.isArray(to) ? to : [to],
        subject,
        html,
      }),
    })

    const data = await response.json()
    if (!response.ok) {
      console.error('Resend API error:', data)
      return { success: false, error: data?.message || 'Failed to send email via Resend.' }
    }

    return { success: true, id: data?.id || null }
  } catch (error) {
    console.error('Error sending email via Resend:', error)
    return { success: false, error: error.message }
  }
}

const baseStyles = `
  body { font-family: 'Inter', -apple-system, sans-serif; background-color: #f8fafc; color: #0f172a; margin: 0; padding: 32px 16px; }
  .container { max-width: 580px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; }
  .header { background: #0f766e; padding: 24px; }
  .header h1 { color: #ffffff; margin: 0; font-size: 20px; }
  .header p { color: #ccfbf1; margin: 4px 0 0; font-size: 12px; }
  .content { padding: 28px 24px; }
  .content p { line-height: 1.6; margin-bottom: 14px; font-size: 14px; color: #334155; }
  .footer { background: #f1f5f9; border-top: 1px solid #e2e8f0; padding: 16px 24px; text-align: center; font-size: 12px; color: #64748b; }
  .box { background: #f8fafc; border: 1px solid #e2e8f0; padding: 16px; border-radius: 8px; margin: 16px 0; }
  .box-item { margin-bottom: 6px; font-size: 14px; color: #334155; }
  .box-item strong { color: #0f172a; }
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
      <p>This is an automated message from DocEase. Please do not reply directly to this email.</p>
    </div>
  </div>
</body>
</html>
`

export const sendPatientWelcome = (email, name) =>
  sendEmail({
    to: email,
    subject: 'Welcome to DocEase — Your Health Vault Is Ready',
    html: getLayout('Welcome to DocEase', `<h2>Hello ${escapeHtml(name || 'there')},</h2><p>Your DocEase patient account is ready.</p>`),
  })

export const sendDoctorCredentials = (email, name, password, hospitalName, hospitalEmail) =>
  sendEmail({
    to: email,
    subject: 'Your DocEase Account Credentials',
    html: getLayout(
      'Welcome to DocEase',
      `
      <h2>Welcome aboard, ${escapeHtml(cleanDoctorName(name))}</h2>
      <p>Your doctor account has been created by <strong>${escapeHtml(hospitalName || 'your hospital')}</strong>.</p>
      <div class="box">
        <div class="box-item"><strong>Hospital:</strong> ${escapeHtml(hospitalName || 'DocEase Provider')}</div>
        ${hospitalEmail ? `<div class="box-item"><strong>Hospital Contact:</strong> ${escapeHtml(hospitalEmail)}</div>` : ''}
        <div class="box-item"><strong>Login Email:</strong> ${escapeHtml(email)}</div>
        <div class="box-item"><strong>Temporary Password:</strong> ${escapeHtml(password)}</div>
      </div>
      <p>Please change your password immediately upon first login.</p>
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
      <p>You have a new request from <strong>${escapeHtml(patientName)}</strong>.</p>
      <div class="box">
        <div class="box-item"><strong>Date:</strong> ${escapeHtml(date)}</div>
        <div class="box-item"><strong>Time:</strong> ${escapeHtml(time)}</div>
      </div>
      `
    ),
  })

export const sendAppointmentStatusToPatient = (patientEmail, patientName, doctorName, date, time, status) =>
  sendEmail({
    to: patientEmail,
    subject: `Appointment ${escapeHtml(status)} — DocEase`,
    html: getLayout(
      'Appointment Status Update',
      `
      <h2>Hello ${escapeHtml(patientName)},</h2>
      <p>Your appointment with <strong>${escapeHtml(cleanDoctorName(doctorName))}</strong> has been marked as <strong>${escapeHtml(status)}</strong>.</p>
      <div class="box">
        <div class="box-item"><strong>Date:</strong> ${escapeHtml(date)}</div>
        <div class="box-item"><strong>Time:</strong> ${escapeHtml(time)}</div>
      </div>
      `
    ),
  })

export const sendAppointmentCancelled = (email, oppositeName, date, time) =>
  sendEmail({
    to: email,
    subject: 'Appointment Cancelled — DocEase',
    html: getLayout(
      'Appointment Cancelled',
      `
      <h2>Appointment Cancelled</h2>
      <p>Your upcoming appointment with <strong>${escapeHtml(oppositeName)}</strong> has been cancelled.</p>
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
      <h2>New Hospital Pending Verification</h2>
      <p><strong>${escapeHtml(hospitalName)}</strong> has submitted verification documents.</p>
      `
    ),
  })

export const sendHospitalVerificationStatus = (hospitalEmail, hospitalName, status, reason = '') =>
  sendEmail({
    to: hospitalEmail,
    subject: `Hospital Verification ${escapeHtml(status)} — DocEase`,
    html: getLayout(
      'Hospital Verification Update',
      `
      <h2>Hello ${escapeHtml(hospitalName)},</h2>
      <p>Your hospital verification status is now: <strong>${escapeHtml(status)}</strong>.</p>
      ${reason ? `<div class="box"><div class="box-item"><strong>Reason:</strong> ${escapeHtml(reason)}</div></div>` : ''}
      `
    ),
  })

export const sendDocumentUploadNotification = (doctorEmail, doctorName, patientName) =>
  sendEmail({
    to: doctorEmail,
    subject: 'New Medical Record Shared — DocEase',
    html: getLayout(
      'New Medical Record Shared',
      `
      <h2>Hello ${escapeHtml(cleanDoctorName(doctorName))},</h2>
      <p><strong>${escapeHtml(patientName)}</strong> has shared a new medical document with you.</p>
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
      <h2>Hello ${escapeHtml(patientName)},</h2>
      <p><strong>${escapeHtml(cleanDoctorName(doctorName))}</strong> has added a consultation report or prescription to your Health Vault.</p>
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
      <h2>Hello ${escapeHtml(adminName)},</h2>
      <p><strong>${escapeHtml(cleanDoctorName(doctorName))}</strong> scheduled a leave on <strong>${escapeHtml(leaveDate)}</strong>.</p>
      <div class="box"><div class="box-item"><strong>Reason:</strong> ${escapeHtml(reason || 'Personal Leave')}</div></div>
      `
    ),
  })
