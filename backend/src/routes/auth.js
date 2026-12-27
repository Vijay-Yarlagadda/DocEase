import { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'

const router = Router()

// Verify token and return authoritative backend user profile
router.get('/me', requireAuth, (req, res) => {
  res.json({
    success: true,
    user: req.user,
  })
})

// Compatibility endpoint for login sync checks
router.post('/verify', requireAuth, (req, res) => {
  res.json({
    success: true,
    user: req.user,
  })
})

export default router
