import { Router } from 'express'
import { sendContactInquiry } from '../services/emailService.js'

const router = Router()

router.post('/', async (req, res) => {
  const { name, email, subject, message } = req.body || {}

  if (!name?.trim() || !email?.trim() || !subject?.trim() || !message?.trim()) {
    return res.status(400).json({
      success: false,
      error: 'Name, email, subject, and message are required.',
    })
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  if (!emailRegex.test(email.trim())) {
    return res.status(400).json({
      success: false,
      error: 'Please enter a valid email address.',
    })
  }

  const result = await sendContactInquiry({
    name: name.trim(),
    email: email.trim(),
    subject: subject.trim(),
    message: message.trim(),
  })

  if (result.success) {
    return res.status(200).json({
      success: true,
      message: 'Inquiry sent successfully.',
    })
  }

  return res.status(502).json({
    success: false,
    error: result.error || 'Could not send inquiry right now.',
  })
})

export default router
