import { getAdminAuth, getAdminDb, isFirebaseReady } from '../config/firebase.js'

const USERS_COLLECTION = process.env.FIRESTORE_USERS_COLLECTION || 'users'
const DOCTORS_COLLECTION = 'doctors'

/**
 * Verifies Firebase ID token from Authorization: Bearer <token>
 * and attaches req.user = { uid, email, role, name, ... }
 */
export async function requireAuth(req, res, next) {
  if (!isFirebaseReady()) {
    return res.status(503).json({
      success: false,
      error: 'Firebase Admin is not configured yet on the backend.',
    })
  }

  const header = req.headers.authorization || ''
  if (!header.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      error: 'Missing or invalid Authorization header.',
    })
  }

  const idToken = header.slice(7).trim()
  if (!idToken) {
    return res.status(401).json({
      success: false,
      error: 'Authentication token is empty.',
    })
  }

  try {
    const decoded = await getAdminAuth().verifyIdToken(idToken)
    const db = getAdminDb()

    let role = null
    let profile = {}

    const userSnap = await db.collection(USERS_COLLECTION).doc(decoded.uid).get()
    if (userSnap.exists) {
      profile = userSnap.data() || {}
      role = profile.role || null
    } else {
      const doctorSnap = await db.collection(DOCTORS_COLLECTION).doc(decoded.uid).get()
      if (doctorSnap.exists) {
        profile = doctorSnap.data() || {}
        role = 'doctor'
      }
    }

    req.user = {
      uid: decoded.uid,
      email: decoded.email || profile.email || '',
      role: role || 'patient',
      name: profile.name || profile.fullName || decoded.name || '',
      hospitalId: profile.hospitalId || (role === 'admin' ? decoded.uid : null),
    }

    return next()
  } catch (err) {
    console.error('[Auth Middleware] Token verification failed:', err.message)
    return res.status(401).json({
      success: false,
      error: 'Invalid or expired authentication token.',
    })
  }
}

/**
 * Restricts route access to specific roles.
 * Example: requireRole('patient', 'doctor')
 */
export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, error: 'Authentication required.' })
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: `Access denied. Required role: ${allowedRoles.join(' or ')}.`,
      })
    }
    return next()
  }
}

/**
 * Explicit privacy guardrail: Hospitals (admin) and Super Admins
 * must NEVER access private patient medical document contents.
 */
export function forbidMedicalAdminAccess(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ success: false, error: 'Authentication required.' })
  }
  if (req.user.role === 'admin' || req.user.role === 'superadmin') {
    return res.status(403).json({
      success: false,
      error: 'Privacy restriction: Hospital and Super Admin accounts cannot access private medical records.',
    })
  }
  return next()
}
