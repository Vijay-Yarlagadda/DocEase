# DocEase — Patient-Owned Intelligent Health Vault & Clinical Exchange

[![React](https://img.shields.io/badge/React-18.2-blue?logo=react)](https://react.dev)
[![Firebase](https://img.shields.io/badge/Firebase-Latest-orange?logo=firebase)](https://firebase.google.com)
[![Node.js](https://img.shields.io/badge/Node.js-22-green?logo=node.js)](https://nodejs.org)
[![Vite](https://img.shields.io/badge/Vite-5.0-purple?logo=vite)](https://vitejs.dev)
[![Python AI](https://img.shields.io/badge/AI-CLIP%20%7C%20EasyOCR%20%7C%20FLAN--T5-teal)](#ai-document-intelligence-pipeline)
[![License](https://img.shields.io/badge/License-MIT-yellow)](LICENSE)

> **Not another "Hospital Management System."** DocEase is a **Patient-Owned Intelligent Health Vault & Consent-Based Clinical Exchange** powered by a **100% pretrained, zero-training** 3-stage AI document pipeline (**OpenAI CLIP + EasyOCR + FLAN-T5**).

Instead of centering the platform around hospital billing or admin CRUD, DocEase puts **the patient** at the center of their lifelong medical records — giving them zero-trust, revocable sharing controls, automated document organization, OCR extraction, and plain-language report summaries.

---

## Why DocEase Is Different (How to Present It)

| Traditional Term | DocEase Reframing |
|---|---|
| Hospital Management System | **Patient-Owned Health Vault & Clinical Exchange** |
| Admin / Hospital Controls | **Verification Authority & Care Provider Registry** (no access to private patient files) |
| File Upload Folder | **AI-Indexed Medical Record Vault** (auto-classified, OCR-searchable, summarized) |
| View Patient Files | **Consent-Based Document Firewall** (per-document grant, optional expiry, instant revoke, full audit log) |
| Doctor Notes Form | **Structured Clinical Encounter & Digital Prescription Studio** |

---

## AI Document Intelligence Pipeline (Planned — Part 4 & 5)

DocEase uses **three focused, pretrained AI models** chained in a single asynchronous pipeline (always keeping the original uploaded document intact and displaying a non-diagnostic disclaimer):

1. **OpenAI CLIP (Zero-Shot Document Classifier)** — Identifies the document type (`Prescription`, `Lab Report`, `X-Ray`, `Medical Scan`, `Other`) using multi-prompt ensembling with confidence score and manual override — **zero custom training required**. *Does not diagnose diseases or interpret X-ray abnormalities.*
2. **EasyOCR (Text Extractor)** — Extracts readable text from images and PDF page renders, plus regex-based extraction of key fields (dates, test names, numeric values, units). *Always editable/verifiable by the user.*
3. **FLAN-T5 (Report Summarizer)** — Turns cleaned OCR text into a concise, plain-language summary preserving values, units, and dates without inventing medical conclusions. *For informational purposes only, not medical advice.*

---

## Extra Final-Year Differentiators (Added to Scope)

Beyond the core requirements, the following high-impact features are added to make DocEase stand out during evaluation:

- **Time-Limited Consent Sharing** — Share individual documents with expiry options (`24 hours`, `7 days`, `Until Revoked`) enforced on the backend, not just hidden in the UI.
- **Immutable Access Audit Trail** — Log every `SHARED`, `VIEWED`, `DOWNLOADED`, `REVOKED`, and `AI_PROCESSED` event so patients can see exactly who accessed each record and when.
- **Human-in-the-Loop AI Review** — Display CLIP classification confidence percentage, let users correct misclassified documents, and show a **side-by-side view** (Original Document | Extracted Text | Simplified Summary).
- **Pre-Visit AI Consultation Brief (Doctor View)** — For each accepted appointment, aggregate summaries *only* from documents explicitly shared for that patient/visit into one scannable pre-consultation brief.
- **Structured Digital Prescription & Printable PDF** — Replace plain-text prescription notes with structured medicine rows (name, dosage, frequency, duration, notes) exportable/printable as a clean clinic sheet.
- **Model Evaluation Report & Metrics** — Include a reproducible Jupyter/Colab notebook (`ai-service/evaluation/`) with Accuracy, Precision, Recall, F1, and Confusion Matrix for MobileNetV2 transfer learning.
- **Key Lab Value Extractor** — Parse structured entries (e.g., `Hemoglobin: 13.5 g/dL`, `Blood Glucose: 95 mg/dL`, dates) from EasyOCR output for quick scanning.
- **Clean, Human-Crafted Flat UI** — Solid healthcare Teal + Slate design system with zero decorative gradients or glowing blobs.

> **Status Note**: Features marked under *Development Roadmap* below are being built part-by-part. Already implemented core features (auth, 4 portals, hospital verification, doctor accounts, appointments, Cloudinary upload, basic text reports) remain intact while each phase is upgraded.

---

## What Operations DocEase Does (Complete Feature List)

### Public Website Operations
- Landing page introducing DocEase as a **Patient-Owned Intelligent Health Vault & Clinical Exchange**
- About, Contact (wired to `/api/contact` via Resend), Privacy Policy (`/privacy`), and Terms of Service (`/terms`)
- Role-aware Login & Signup with Light/Dark theme toggle and flat Teal + Slate responsive design
- **Site-wide Floating AI Assistant (Template UI)** ready to be connected to live assistant workflows

### Patient Health Vault Operations
- Register, log in, update profile, and manage session securely via Firebase Auth
- Search **verified hospitals** by city, name, or pincode and browse affiliated doctors
- View live available doctor time slots & leave dates and **book/cancel appointments**
- Upload medical records (PDF, JPG, PNG) to **Cloudinary** with non-blocking **AI analysis** on upload
- View **side-by-side Document Intelligence**: unmodified original file, **CLIP + EasyOCR** category & confidence with manual override, explainable evidence pills, **FLAN-T5** plain-language summary with non-diagnostic disclaimer, structured lab values/dates table, and editable **Verified OCR Text**
- **Consent-Based Document Firewall**: grant time-limited access (`24h`, `7d`, `30d`, `Until revoked`) to authorized doctors and **revoke immediately** anytime
- **Immutable Access Audit Logs**: inspect every `SHARED`, `VIEWED`, `DOWNLOADED`, `REVOKED`, `DELETED`, `AI_PROCESSED`, and `CATEGORY_UPDATED` event (per-document modal + vault-wide **Access Activity** tab)
- **Complete Prescription List on Dashboard**: automatic view of every prescribed medicine across all doctor consultations
- **Daily Tablet Intake Schedule**: automatic `Morning / Afternoon / Night` pill schedule parsed from prescribed frequencies (e.g., `1-0-1`, `Twice daily`)
- **Diet & Recovery Suggestions**: displays doctor-issued diet/tablet intake advice alongside general wellness reminders
- **30-Day Health & Recovery Progress Tracker (`/patient/progress`)**: daily check-ins (mood, symptom severity `0–5`, water, sleep, day-to-day meals, prescribed tablet checklist, optional weight/BP/sugar, notes), 30-day calendar heatmap, KPI averages, and **Export 30-Day Progress Report PDF**
- **Structured Digital Prescriptions**: view and **Print / Save PDF** clinic-ready consultation reports
- **Chronological Medical History Timeline (`/patient/timeline`)**: filterable timeline combining Appointments, Uploaded Documents, AI Summaries, and Reports & Rx

### Doctor Studio Operations
- Log in with hospital-provisioned credentials and **forced password change on first login**
- Configure **slot duration, working days, daily start/end times, break windows, and advance leave requests**
- Approve, reject, complete, or mark missed appointments
- Access **strictly authorized** patient medical records (`/doctor/records`) with backend expiry/revocation checks and logged Preview/Download
- Review **Pre-Visit AI Consultation Brief** aggregating authorized patient document summaries and lab values
- Issue **Digital Consultation Reports & Structured Prescriptions** (symptoms, diagnosis, multi-row medicine table, optional diet/tablet intake advice, follow-up date, recommendations) with **Print / Save PDF**
- Maintain **My Patients** directory with consultation count and latest visit date
- Upload prescription files directly to appointments

### Care Provider (Hospital Admin) Portal Operations
- Register hospital account and submit official profile + verification documents (Registration Certificate & Hospital License)
- Track verification status (`Pending`, `Verified`, `Rejected`)
- Create, edit, deactivate, delete, and reset passwords for **Doctor accounts** (using secondary Firebase Auth so admin stays logged in)
- View hospital-scoped **appointments, patient directory, weekly charts, monthly trends, and analytics**
- Update admin profile, hospital details, and account password
- **Strict privacy block:** Hospital Admins cannot access private patient documents, `healthLogs`, reports, or AI endpoints (`403`)

### Super Admin Operations
- Protected hidden login and dedicated verification control dashboard
- Review submitted hospital profiles and verification documents
- **Approve or reject** hospital registrations with status notifications/emails
- View platform-wide hospital metrics and analytics
- **Strict privacy block:** Super Admins cannot access private patient medical documents, `healthLogs`, reports, or AI endpoints (`403`)

### AI & Backend Security Operations
- **3-Stage Pretrained AI Pipeline (`ai-service/`, zero training required):**
  1. **OpenAI CLIP (`openai/clip-vit-base-patch32`) + EasyOCR text fusion** — document type classification (`prescription`, `lab_report`, `xray`, `medical_scan`, `other`) with explainable evidence
  2. **EasyOCR + PyMuPDF + regex parser** — text extraction and numeric lab value/date detection
  3. **FLAN-T5 (`flan-t5-base` on Colab GPU / `flan-t5-small` on CPU)** — grounded plain-language summarization with deterministic value-preservation guard and disclaimer
- **Express Backend (`backend/`, hosted on Render):** Firebase ID token verification (`requireAuth`), role checks (`requireRole`), `forbidMedicalAdminAccess`, consent firewall, immutable audit logging, Contact API, and **Resend API** transactional emails
- **Hardened Cloud Firestore Rules (`firestore.rules`):** deployed live to `docease-0406dike` protecting `users`, `doctors`, `hospitals`, `appointments`, `documents`, `documentPermissions`, `auditLogs`, `reports`, and `healthLogs`

### Planned / Future Research Module
- **Doctor-Facing Chest X-Ray AI Second-Opinion Screening** *(suggested by project guide)* — planned as a separate, clearly labelled clinical decision-support module (e.g., pretrained **TorchXRayVision / DenseNet-121** with Grad-CAM heatmap + probability scores), strictly restricted to **Doctor Studio** with mandatory physician verification (never shown as an automated patient diagnosis).
- **Live AI Chatbot Logic** — currently built as a clean site-wide UI template (`AiChatbotWidget.jsx`); ready to connect once exact assistant behaviors are finalized.

---

## Development Roadmap (Part by Part)

- [x] **Part 1 — Stabilization, Security & Flat UI Redesign**: Removed gradients/glows for a clean flat Teal + Slate theme, fixed existing `date` vs `appointmentDate` & hospital-scoping bugs, fixed `/doctor/records` and `/admin/hospital-profile` links, fixed Firestore delete rule, added Firebase `signOut`, removed hardcoded secrets, and untracked `users.json`.
- [x] **Part 2 — Unified Node.js + Express Backend & Resend Email API**: Created `backend/` Express REST API with Firebase Admin token verification, role/privacy middleware, centralized Resend email notifications (aligned with Vercel `api/` serverless endpoint), Contact form integration, and working `npm run start`. *(Local setup: install `backend/` deps + drop `backend/serviceAccountKey.json`.)*
- [x] **Part 3 — Consent-Based Sharing Firewall & Immutable Audit Logs**: Added backend-enforced per-document sharing (`documentPermissions`, `24h`/`7d`/`30d`/`until_revoked` expiry, instant revoke), immutable `auditLogs` (`SHARED`, `REVOKED`, `VIEWED`, `DOWNLOADED`, `DELETED`, `ACCESS_DENIED_EXPIRED`), strict `forbidMedicalAdminAccess` blocking Hospital & Super Admin from private files, and patient/doctor consent UI modals.
- [x] **Part 4 — Python AI Microservice (FastAPI)**: Created `ai-service/` with zero-shot **OpenAI CLIP (`openai/clip-vit-base-patch32`)** document classifier (zero custom training required), **EasyOCR** text + structured lab-value extraction (with PyMuPDF PDF-to-image conversion), and **FLAN-T5** plain-language summarization with grounded prompts & disclaimers. *(Optional MobileNetV2 transfer-learning comparison notebook retained at `ai-service/evaluation/train_mobilenetv2_colab.ipynb`.)*
- [x] **Part 5 — End-to-End AI Processing Integration**: Wired Upload → Express backend (`/api/ai/analyze/:docId`, `/category/:docId`, `/ocr-text/:docId`, `/status`) → FastAPI AI service → Firestore status (`processing`/`completed`/`failed`) + immutable `AI_PROCESSED`/`CATEGORY_UPDATED` audit logs + side-by-side **Original | AI Summary | Lab Values | Verified OCR Text** modal with manual category override and medical disclaimers.
- [x] **Part 6 — Structured Consultations, Prescriptions & Medical Timeline**: Upgraded doctor reports to structured digital prescriptions (dynamic medicine rows + clinic-ready printable PDF via `PrescriptionPrintView`), added **Pre-Visit AI Consultation Brief** for doctors on authorized appointment documents, and built the unified chronological **Medical History Timeline** (`/patient/timeline`).
- [x] **Part 7 — Verification, Architecture & Final-Year Docs**: Completed full-stack syntax verification (96 frontend files, all backend/API files, all 7 AI Python modules), secret/gradient audits, Mermaid system architecture diagram, REST API reference, deployment guide, and viva talking points in [DEPLOYMENT.md](DEPLOYMENT.md).

---

## ✨ Features

### 🏨 **Hospital/Admin Portal**

- 📊 Comprehensive dashboard with analytics and key metrics
- 👨‍⚕️ Doctor management (create, edit, deactivate, password reset)
- 👥 Patient directory with searchable profiles
- 📅 Appointment management and scheduling oversight
- 🏥 Hospital profile management with verification status
- 📈 Analytics with appointment trends and patient registration statistics
- 📋 Manage hospital settings and configurations
- 🔔 Real-time notifications system

### 👨‍⚕️ **Doctor Portal**

- 📋 View all scheduled appointments and patient details
- ✅ Appointment status management (pending, confirmed, completed, cancelled)
- 📄 Upload and manage patient prescriptions
- 👤 View patient medical history and documents
- 📊 Personal performance analytics and appointment statistics
- 🔐 Secure password management and change password functionality
- 📎 Download and manage medical documents
- 🔔 Appointment notifications and reminders

### 👤 **Patient Portal**

- 🔍 Search and browse available doctors by specialty
- 📅 Book appointments with real-time availability
- 📋 View appointment history and upcoming appointments
- ✅ Appointment status tracking
- 📄 Upload medical documents and test reports
- 👁️ View uploaded documents with preview functionality
- 📧 Receive appointment confirmations and notifications
- 👤 Complete and manage patient profile
- 🔐 Secure account management

### 🔐 **Security & Authentication**

- Firebase Authentication with email/password
- Role-based access control (RBAC)
- Secure Firestore database with rules-based access
- Protected routes with automatic redirects
- Session management and token handling
- Password encryption and change management

### 📱 **User Interface**

- Fully responsive design (mobile, tablet, desktop)
- Dark/Light mode support
- Smooth animations with Framer Motion
- Intuitive navigation and user experience
- Toast notifications for user feedback
- Loading states and skeleton loaders
- Professional glassmorphism design

---

## 🛠️ Tech Stack

### **Frontend**

- **React.js** 18.2 - UI library with Hooks
- **React Router v6** - Client-side routing
- **Vite** 5.0 - Next-generation build tool
- **Tailwind CSS** 3.3 - Utility-first CSS framework
- **Framer Motion** - Smooth animations and transitions
- **Lucide React** - Beautiful icon library
- **Axios** - HTTP client for API calls

### **Backend**

- **Node.js** 18+ - Server runtime
- **Express.js** - Web framework
- **Firebase Cloud Functions** - Serverless computing
- **Firebase Admin SDK** - Backend Firebase services

### **Database & Storage**

- **Firebase Firestore** - NoSQL real-time database
- **Firebase Authentication** - User authentication service
- **Cloudinary** - Cloud image and document storage
- **Firebase Storage** - Cloud file storage

### **Email & Notifications**

- **Resend API** - Reliable and modern email delivery engine

### **Deployment**

- **Vercel** - Frontend deployment
- **Firebase** - Backend, database, and functions hosting
- **Cloud Functions** - Serverless backend

### **Development Tools**

- **Vite** - Lightning-fast modern frontend build tool
- **PostCSS** - Advanced CSS transformation engine used by Tailwind
- **ESLint** - Automated code quality and syntax checker
- **Concurrently** - Development utility to run frontend and backend simultaneously

---

## 📦 Project Structure

```
DocEase/
├── 📁 src/
│   ├── 📁 components/
│   │   ├── 📁 admin/              # Admin dashboard components
│   │   ├── 📁 auth/               # Authentication components
│   │   ├── 📁 dashboard/          # Shared dashboard components
│   │   ├── 📁 superadmin/         # Super admin components
│   │   ├── Navbar.jsx
│   │   ├── Footer.jsx
│   │   ├── Toast.jsx              # Toast notification system
│   │   ├── ProtectedRoute.jsx     # Route protection
│   │   └── ErrorBoundary.jsx      # Error handling
│   ├── 📁 pages/
│   │   ├── Home.jsx               # Landing page
│   │   ├── Login.jsx              # Multi-role login
│   │   ├── Signup.jsx             # Registration
│   │   ├── 📁 admin/              # Admin pages
│   │   ├── 📁 dashboards/         # Dashboard pages
│   │   ├── 📁 doctor/             # Doctor pages
│   │   ├── 📁 patient/            # Patient pages
│   │   └── 📁 super-admin/        # Super admin pages
│   ├── 📁 services/
│   │   ├── api.js                 # Axios API client
│   │   ├── authService.js         # Firebase auth logic
│   │   ├── firebase.js            # Firebase config
│   │   ├── adminService.js        # Admin operations
│   │   ├── appointmentService.js  # Appointment management
│   │   ├── documentService.js     # Document operations
│   │   ├── doctorService.js       # Doctor operations
│   │   ├── patientService.js      # Patient operations
│   │   ├── cloudinaryService.js   # Image upload service
│   │   └── leaveService.js        # Leave management
│   ├── 📁 context/
│   │   └── AuthContext.jsx        # Auth global state
│   ├── 📁 hooks/
│   │   └── useCloudinaryUpload.js # File upload hook
│   ├── 📁 layouts/
│   │   ├── DashboardLayout.jsx
│   │   └── SuperAdminLayout.jsx
│   ├── 📁 utils/
│   │   ├── hospitalHelpers.js
│   │   └── userProfile.js
│   ├── App.jsx                    # Main app component
│   ├── main.jsx                   # Entry point
│   └── index.css                  # Global styles
├── 📁 functions/
│   ├── index.js                   # Cloud Functions
│   └── package.json
├── 📁 server/
│   ├── index.js                   # Express server
│   ├── 📁 services/
│   │   └── emailService.js        # Email service
│   └── package.json
├── firebase.json                  # Firebase config
├── vite.config.js                 # Vite configuration
├── tailwind.config.js             # Tailwind CSS config
├── postcss.config.js              # PostCSS config
├── package.json                   # Project dependencies
└── README.md                       # This file
```

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** v18 or higher
- **npm** or **yarn**
- **Firebase Project** (create one at [firebase.google.com](https://firebase.google.com))
- **Cloudinary Account** (sign up at [cloudinary.com](https://cloudinary.com))
- **Resend API Key** (sign up at [resend.com](https://resend.com))

### Installation

#### Step 1: Clone the Repository

```bash
git clone https://github.com/Vijay-Yarlagadda/docease.git
cd DocEase
```

#### Step 2: Setup Frontend

```bash
# Install dependencies
npm install

# Create .env.local file in root directory
echo "VITE_FIREBASE_API_KEY=your_firebase_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_firebase_auth_domain
VITE_FIREBASE_PROJECT_ID=your_firebase_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_firebase_storage_bucket
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id
VITE_API_URL=http://localhost:5000/api
VITE_CLOUDINARY_CLOUD_NAME=your_cloudinary_name
VITE_CLOUDINARY_UPLOAD_PRESET=your_upload_preset" > .env.local
```

#### Step 3: Setup Backend Server

```bash
cd server

# Install dependencies
npm install

# Create .env file
echo "PORT=5000
RESEND_API_KEY=your_resend_api_key
NODE_ENV=development" > .env

# Start the server
npm start
```

#### Step 4: Setup Firebase Functions

```bash
cd functions

# Install dependencies
npm install

# Deploy to Firebase
firebase deploy --only functions
```

#### Step 5: Start Development

```bash
# From root directory, in a new terminal
npm run dev
```

Visit `http://localhost:5173` in your browser.

---

## 📖 Usage

### Admin Login

1. Go to `http://localhost:5173/login`
2. Select **Admin** role
3. Enter admin email and password
4. Access admin dashboard at `/admin/dashboard`

### Doctor Operations

- **Create Doctor**: Admin can create doctor accounts with temporary passwords
- **Manage Appointments**: View and update appointment statuses
- **Upload Prescriptions**: Add prescription documents for patients
- **View Analytics**: Monitor personal appointment statistics

### Patient Operations

- **Register**: Sign up as a patient with email and password
- **Book Appointment**: Search doctors and book available time slots
- **Upload Documents**: Share medical files and test reports
- **Track Appointments**: Monitor appointment history and status

### Super Admin

- Access `/super-admin/dashboard`
- Manage hospitals and system-wide settings
- View comprehensive analytics
- Manage all users and administrators

---

## 🔐 Key Operations

### Authentication

```javascript
// Admin signup
await adminSignup(email, password, name);

// Patient signup
await patientSignup(email, password, name);

// Login (role-based)
await loginUser(email, password, role);

// Doctor login (special flow)
await doctorLogin(email, password);
```

### Appointment Management

```javascript
// Book appointment
await bookAppointment({
  patientId,
  patientName,
  doctorId,
  doctorName,
  hospitalId,
  hospitalName,
  appointmentDate,
  appointmentTime,
});

// Get doctor appointments
await getDoctorAppointments(doctorId);

// Update appointment status
await updateAppointmentStatus(appointmentId, newStatus);
```

### Document Management

```javascript
// Create patient document
await createPatientDocument({
  appointmentId,
  patientUid,
  patientName,
  patientEmail,
  doctorId,
  hospitalId,
  fileName,
  fileUrl,
  mimeType,
});

// Get patient documents
await getPatientDocuments(patientUid);

// Get documents for appointment
await getDocumentsForAppointment(appointmentId);
```

### Admin Operations

```javascript
// Create doctor
await adminCreateDoctor(email, name, speciality, hospitalId);

// Get dashboard stats
await getAdminDashboardStats(hospitalId);

// Get appointment analytics
await getDoctorAppointmentStats(hospitalId);

// Get monthly trends
await getMonthlyAppointmentTrends(rangeMonths, hospitalId);
```

---

## 📊 Screenshots

### Landing Page

[Add landing page screenshot]

### Login & Signup

[Add auth pages screenshots]

### Admin Dashboard

[Add admin dashboard screenshot]

### Doctor Dashboard

[Add doctor dashboard screenshot]

### Patient Portal

[Add patient portal screenshot]

### Appointment Management

[Add appointment management screenshot]

### Document Management

[Add document upload/view screenshot]

---

## 🔗 API Routes

### Authentication Endpoints

- `POST /api/auth/signup` - User registration
- `POST /api/auth/login` - User login
- `POST /api/auth/logout` - User logout

### Appointment Endpoints

- `POST /api/appointments/book` - Book appointment
- `GET /api/appointments/user/:userId` - Get user appointments
- `PUT /api/appointments/:id/status` - Update appointment status
- `DELETE /api/appointments/:id` - Delete appointment

### Doctor Endpoints

- `GET /api/doctors` - Get all doctors
- `GET /api/doctors/:id` - Get doctor details
- `PUT /api/doctors/:id` - Update doctor profile
- `POST /api/doctors/:id/appointments` - Get doctor appointments

### Patient Endpoints

- `GET /api/patients` - Get all patients
- `GET /api/patients/:id` - Get patient details
- `PUT /api/patients/:id` - Update patient profile
- `GET /api/patients/:id/documents` - Get patient documents

### Document Endpoints

- `POST /api/documents/upload` - Upload document
- `GET /api/documents/:userId` - Get user documents
- `DELETE /api/documents/:id` - Delete document

### Admin Endpoints

- `GET /api/admin/dashboard` - Dashboard statistics
- `GET /api/admin/hospitals` - Get all hospitals
- `POST /api/admin/doctors` - Create doctor
- `PUT /api/admin/doctors/:id` - Update doctor
- `GET /api/admin/analytics` - Get analytics data

---

## 🌐 Deployment

### Frontend - Vercel

1. Push your code to GitHub
2. Connect your GitHub repo to [Vercel](https://vercel.com)
3. Add environment variables in Vercel dashboard
4. Deploy with one click

```bash
# Or deploy via CLI
npm i -g vercel
vercel
```

### Backend - Firebase

1. Initialize Firebase:

```bash
firebase init
```

2. Deploy functions:

```bash
firebase deploy --only functions
```

3. Set environment variables:

```bash
# Add SMTP_USER and SMTP_PASS to your hosting provider's environment variables
```

### Database - Firestore

Firestore is hosted by Firebase - no additional deployment needed.

### Live Demo

- **Frontend**: [https://docease-live.vercel.app](https://docease-live.vercel.app)
- **Backend**: Firebase Cloud Functions

---

## 🔮 Future Enhancements

- [ ] **Video Consultations** - Integrate Zoom/Google Meet for virtual appointments
- [ ] **SMS Notifications** - Send SMS reminders and updates to patients
- [ ] **Payment Integration** - Integrate Stripe/Razorpay for consultation fees
- [ ] **Prescription Analytics** - AI-powered prescription recommendations
- [ ] **Medical Records OCR** - Automatic document scanning and extraction
- [ ] **Telemedicine Queue System** - Waiting list and real-time queue management
- [ ] **Mobile App** - React Native mobile application
- [ ] **AI Chatbot** - AI-powered health information chatbot
- [ ] **Analytics Dashboard** - Advanced analytics for hospitals
- [ ] **Integration with Electronic Health Records (EHR)**
- [ ] **Multi-language Support** - Support for multiple languages
- [ ] **HIPAA Compliance** - Full HIPAA compliance for healthcare data
- [ ] **Advanced Search** - Full-text search with filters
- [ ] **Feedback & Ratings** - Patient ratings and reviews for doctors
- [ ] **Prescription Management** - Digital prescription pad and refills

---

## 📧 Email Service

DocEase uses the **Resend API** for fast, reliable, and automated email delivery:

- **Appointment Confirmations** - Automatic status updates sent to patients
- **Doctor Notifications** - Alerts for doctors about new appointment requests
- **Prescription Delivery** - Alerts patients when their prescriptions are ready
- **Leave Management** - Notifies admins when doctors schedule time off
- **Hospital Verification** - Updates for hospital approval/rejection statuses

---

## 🧪 Testing

```bash
# Run in development mode
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview

# Run backend in development
npm run backend

# Run frontend in development
npm run frontend

# Run both concurrently
npm start
```

---

## 🐛 Troubleshooting

### Common Issues

**Issue**: Firebase not connecting

- Solution: Check Firebase configuration in `src/services/firebase.js`
- Ensure all environment variables are set correctly

**Issue**: Cloudinary upload failing

- Solution: Verify Cloudinary credentials
- Check upload preset is configured

**Issue**: Backend server not connecting

- Solution: Ensure backend is running on port 5000
- Check `VITE_API_URL` environment variable

**Issue**: Email not sending

- Solution: Verify your Resend API Key is correct in `RESEND_API_KEY`
- Check that your domain is verified in your Resend dashboard

For detailed troubleshooting, see [TROUBLESHOOTING.md](TROUBLESHOOTING.md)

---

## 📄 Documentation

- [Architecture, API Reference & Deployment Guide](DEPLOYMENT.md)
- [Firebase Auth Implementation](FIREBASE_AUTH_IMPLEMENTATION.md)
- [Firestore Rules](FIRESTORE_RULES.md)
- [Quick Start Guide](QUICK_START.md)
- [Troubleshooting Guide](TROUBLESHOOTING.md)

---

## 🤝 Contributing

We welcome contributions! Please follow these steps:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

## 👨‍💻 Author

**DocEase Development Team**

- **Email**: docease06@gmail.com
- **GitHub**: [Vijay-Yarlagadda](https://github.com/Vijay-Yarlagadda/DocEase)
- **Website**: [mydocease.vercel.app](https://mydocease.vercel.app)

---

## 🙏 Acknowledgments

- React.js and Vite communities
- Firebase for backend infrastructure
- Cloudinary for image management
- Resend for email services
- Tailwind CSS for styling utilities
- All contributors and supporters

---

## 📞 Support

For support, email us at support@docease.com or open an issue on [GitHub Issues](https://github.com/yourusername/docease/issues).

---

**Made with ❤️ by the DocEase Team**


