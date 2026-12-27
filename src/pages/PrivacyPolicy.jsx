import { Link } from 'react-router-dom'
import { ShieldCheck, ArrowLeft } from 'lucide-react'

const PrivacyPolicy = () => {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 pt-28 pb-20 px-4">
      <div className="max-w-3xl mx-auto">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-primary dark:hover:text-teal-400 mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Home
        </Link>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-10 space-y-6">
          <div className="flex items-center gap-3 pb-5 border-b border-slate-200 dark:border-slate-800">
            <div className="p-2.5 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-primary dark:text-teal-400 border border-teal-200 dark:border-teal-800">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">Privacy Policy</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Last updated: December 2026</p>
            </div>
          </div>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">1. Patient Data Ownership</h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              DocEase is designed as a patient-owned Health Vault. Medical documents, prescriptions, laboratory reports, and consultation summaries you upload belong solely to you.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">2. Consent-Based Access &amp; Privacy Separation</h2>
            <ul className="list-disc list-inside text-sm text-slate-600 dark:text-slate-300 space-y-1.5 leading-relaxed">
              <li>Doctors can view or download your medical records only when you explicitly share them or link them to an authorized consultation.</li>
              <li>You may set time-limited permissions (24 hours, 7 days, 30 days, or until revoked) and revoke access immediately at any time.</li>
              <li>Hospital Admins and Super Admins are strictly blocked from reading, downloading, or analyzing private patient medical documents.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">3. Immutable Access Audit Logs</h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Every grant, view, download, revocation, deletion, and AI processing event is recorded in an append-only audit log visible to the owning patient under the Access Activity tab.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">4. AI Document Processing</h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Uploaded files are processed solely to classify document type (CLIP), extract readable text (EasyOCR), and generate informational summaries (FLAN-T5). Your original uploaded document is never altered. AI processing does not diagnose medical conditions.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">5. Storage &amp; Contact</h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Authentication and structured metadata are stored using Firebase (Authentication &amp; Cloud Firestore), and uploaded files are stored using Cloudinary. For privacy questions, contact us at{' '}
              <a href="mailto:docease06@gmail.com" className="text-primary dark:text-teal-400 font-medium hover:underline">
                docease06@gmail.com
              </a>.
            </p>
          </section>
        </div>
      </div>
    </div>
  )
}

export default PrivacyPolicy
