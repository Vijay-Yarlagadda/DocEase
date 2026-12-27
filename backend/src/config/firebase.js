import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import admin from 'firebase-admin'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const backendRoot = path.resolve(__dirname, '../..')

let initialized = false
let firebaseReady = false

function loadServiceAccount() {
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    return JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON)
  }

  const configuredPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH || './serviceAccountKey.json'
  const resolvedPath = path.isAbsolute(configuredPath)
    ? configuredPath
    : path.resolve(backendRoot, configuredPath)

  if (fs.existsSync(resolvedPath)) {
    const raw = fs.readFileSync(resolvedPath, 'utf8')
    return JSON.parse(raw)
  }

  return null
}

export function initFirebaseAdmin() {
  if (initialized) return { firebaseReady }
  initialized = true

  try {
    if (admin.apps.length > 0) {
      firebaseReady = true
      return { firebaseReady }
    }

    const serviceAccount = loadServiceAccount()
    if (!serviceAccount) {
      console.warn(
        '[Firebase Admin] No credentials found. Save your key at backend/serviceAccountKey.json ' +
        'or set FIREBASE_SERVICE_ACCOUNT_JSON in backend/.env. Protected routes will return 503 until configured.'
      )
      return { firebaseReady: false }
    }

    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
    })

    firebaseReady = true
    console.info('[Firebase Admin] Initialized for project:', serviceAccount.project_id)
    return { firebaseReady: true }
  } catch (err) {
    console.error('[Firebase Admin] Initialization failed:', err.message)
    return { firebaseReady: false }
  }
}

export function isFirebaseReady() {
  return firebaseReady
}

export function getAdminAuth() {
  if (!firebaseReady) throw new Error('Firebase Admin is not configured')
  return admin.auth()
}

export function getAdminDb() {
  if (!firebaseReady) throw new Error('Firebase Admin is not configured')
  return admin.firestore()
}

export { admin }
