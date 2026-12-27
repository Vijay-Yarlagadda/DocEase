import dotenv from 'dotenv'
import path from 'path'
import { fileURLToPath } from 'url'
import express from 'express'
import cors from 'cors'
import { initFirebaseAdmin } from './config/firebase.js'
import healthRoutes from './routes/health.js'
import authRoutes from './routes/auth.js'
import emailRoutes from './routes/emails.js'
import contactRoutes from './routes/contact.js'
import documentRoutes from './routes/documents.js'
import aiRoutes from './routes/ai.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// Load backend/.env first, then allow root .env values as fallback (e.g. RESEND_API_KEY)
dotenv.config({ path: path.resolve(__dirname, '../.env') })
dotenv.config({ path: path.resolve(__dirname, '../../.env') })

initFirebaseAdmin()

const app = express()
const PORT = Number(process.env.PORT) || 5000

const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:3000')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean)

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
        return callback(null, true)
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS`))
    },
    credentials: true,
  })
)

app.use(express.json({ limit: '5mb' }))

app.use('/api/health', healthRoutes)
app.use('/api/auth', authRoutes)
app.use('/api/emails', emailRoutes)
app.use('/api/contact', contactRoutes)
app.use('/api/documents', documentRoutes)
app.use('/api/ai', aiRoutes)

app.use('/api/*', (req, res) => {
  res.status(404).json({ success: false, error: `Endpoint not found: ${req.method} ${req.originalUrl}` })
})

app.use((err, req, res, _next) => {
  console.error('[Backend Error]', err)
  res.status(500).json({ success: false, error: 'Internal server error.' })
})

app.listen(PORT, () => {
  console.info(`[DocEase Backend] Running on http://localhost:${PORT}`)
})
