import { Link } from 'react-router-dom'
import { FileText, ArrowLeft } from 'lucide-react'

const TermsOfService = () => {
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
            <div className="p-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
              <FileText className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">Terms of Service</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Last updated: December 2026</p>
            </div>
          </div>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">1. Academic / Informational Notice</h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              DocEase is an AI-powered digital healthcare and medical records platform built to streamline appointment booking, document organization, and consent-based sharing between patients, doctors, and verified care providers.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">2. Non-Diagnostic AI Disclaimer</h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Document categories, OCR text extractions, extracted lab values, and simplified summaries are provided strictly for informational and organizational purposes. They are <strong>not medical advice or a clinical diagnosis</strong>. Always verify critical information against the original document and consult a qualified physician.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">3. Account Responsibilities</h2>
            <ul className="list-disc list-inside text-sm text-slate-600 dark:text-slate-300 space-y-1.5 leading-relaxed">
              <li>Users must provide accurate information and keep their login credentials confidential.</li>
              <li>Doctor accounts created by hospitals must change their temporary password upon first login.</li>
              <li>Hospitals must submit authentic verification documents before becoming visible to patients.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">4. Acceptable Use</h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Attempting to bypass role-based access permissions, impersonate healthcare providers, or upload unlawful content is prohibited and may result in account suspension.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">5. Contact</h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Questions regarding these terms may be sent to{' '}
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

export default TermsOfService
