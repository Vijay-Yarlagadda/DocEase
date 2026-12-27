import { Router } from 'express'
import { isFirebaseReady } from '../config/firebase.js'

const router = Router()

router.get('/', (req, res) => {
  res.json({
    success: true,
    service: 'docease-backend',
    status: 'ok',
    timestamp: new Date().toISOString(),
    firebaseAdminConfigured: isFirebaseReady(),
    resendConfigured: Boolean(process.env.RESEND_API_KEY),
    aiServiceUrl: process.env.AI_SERVICE_URL || 'http://localhost:8000',
  })
})

export default router
