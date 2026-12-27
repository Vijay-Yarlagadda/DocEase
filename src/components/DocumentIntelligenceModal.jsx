import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  X,
  FileSearch,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  FileText,
  ExternalLink,
  Save,
  Calendar,
  Activity,
  Tag,
} from 'lucide-react'
import {
  DOCUMENT_CATEGORIES,
  CATEGORY_LABEL_MAP,
  analyzeDocument,
  overrideDocumentCategory,
  saveVerifiedOcrText,
} from '../services/aiService'
import { useToast } from './Toast'

const isPdfDoc = (docItem) => {
  const mime = (docItem?.mimeType || '').toLowerCase()
  const name = (docItem?.fileName || '').toLowerCase()
  const url = (docItem?.fileUrl || '').toLowerCase()
  return mime.includes('pdf') || name.endsWith('.pdf') || url.includes('/raw/upload/')
}

const DocumentIntelligenceModal = ({
  document: docItem,
  onClose,
  onUpdated,
  canEdit = true,
}) => {
  const [localDoc, setLocalDoc] = useState(docItem)
  const [selectedCategory, setSelectedCategory] = useState(docItem?.category || 'other')
  const [ocrDraft, setOcrDraft] = useState('')
  const [editingOcr, setEditingOcr] = useState(false)
  const [analyzing, setAnalyzing] = useState(false)
  const [savingCategory, setSavingCategory] = useState(false)
  const [savingOcr, setSavingOcr] = useState(false)
  const { showSuccess, showError } = useToast()

  useEffect(() => {
    setLocalDoc(docItem)
    setSelectedCategory(docItem?.category || 'other')
    setOcrDraft(docItem?.verifiedOcrText ?? docItem?.aiResult?.ocr?.rawText ?? '')
    setEditingOcr(false)
  }, [docItem])

  if (!docItem || !localDoc) return null

  const aiResult = localDoc.aiResult || {}
  const classification = aiResult.classification || {}
  const ocr = aiResult.ocr || {}
  const summary = aiResult.summary || {}
  const measurements = ocr.extractedFields?.measurements || []
  const dates = ocr.extractedFields?.dates || []
  const pdf = isPdfDoc(localDoc)
  const isCompleted = localDoc.aiStatus === 'completed'
  const isProcessing = analyzing || localDoc.aiStatus === 'processing'
  const displayOcrText = localDoc.verifiedOcrText ?? ocr.rawText ?? ''

  const handleRunAnalysis = async () => {
    setAnalyzing(true)
    setLocalDoc((prev) => ({ ...prev, aiStatus: 'processing', aiError: null }))
    try {
      const updated = await analyzeDocument(localDoc.id)
      const merged = { ...localDoc, ...updated }
      setLocalDoc(merged)
      setSelectedCategory(merged.category || 'other')
      setOcrDraft(merged.verifiedOcrText ?? merged.aiResult?.ocr?.rawText ?? '')
      if (onUpdated) onUpdated(merged)
      showSuccess('AI analysis completed.')
    } catch (err) {
      const msg = err?.response?.data?.error || err.message || 'AI analysis failed.'
      setLocalDoc((prev) => ({ ...prev, aiStatus: 'failed', aiError: msg }))
      showError(msg)
    } finally {
      setAnalyzing(false)
    }
  }

  const handleSaveCategory = async () => {
    setSavingCategory(true)
    try {
      const result = await overrideDocumentCategory(localDoc.id, selectedCategory)
      const merged = {
        ...localDoc,
        category: result.category,
        categoryLabel: result.categoryLabel,
        categoryOverride: true,
        categoryNeedsReview: false,
      }
      setLocalDoc(merged)
      if (onUpdated) onUpdated(merged)
      showSuccess(`Category updated to ${result.categoryLabel}.`)
    } catch (err) {
      showError(err?.response?.data?.error || err.message || 'Failed to update category.')
    } finally {
      setSavingCategory(false)
    }
  }

  const handleSaveOcr = async () => {
    setSavingOcr(true)
    try {
      await saveVerifiedOcrText(localDoc.id, ocrDraft)
      const merged = { ...localDoc, verifiedOcrText: ocrDraft }
      setLocalDoc(merged)
      setEditingOcr(false)
      if (onUpdated) onUpdated(merged)
      showSuccess('Verified text saved (original OCR preserved).')
    } catch (err) {
      showError(err?.response?.data?.error || err.message || 'Failed to save text.')
    } finally {
      setSavingOcr(false)
    }
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[105] flex items-center justify-center p-3 sm:p-6 bg-slate-950/70"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.98, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.98, y: 8 }}
          transition={{ duration: 0.18 }}
          className="w-full max-w-6xl h-[90vh] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="p-2 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-primary dark:text-teal-400 border border-teal-200 dark:border-teal-800">
                <FileSearch className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-semibold text-slate-900 dark:text-white truncate">
                  Document Intelligence — {localDoc.fileName}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  CLIP Classification · EasyOCR Extraction · FLAN-T5 Summary
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={handleRunAnalysis}
                disabled={isProcessing}
                className="btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isProcessing ? 'animate-spin' : ''}`} />
                {isProcessing ? 'Processing...' : isCompleted ? 'Re-run AI' : 'Analyze with AI'}
              </button>
              <button
                onClick={onClose}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Body: Side-by-side layout */}
          <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 min-h-0 overflow-hidden">
            {/* Left: Original document (never altered) */}
            <div className="flex flex-col border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 min-h-[260px] overflow-hidden">
              <div className="flex items-center justify-between px-4 py-2.5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <span>Original Document (Unmodified)</span>
                <a
                  href={localDoc.fileUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-primary dark:text-teal-400 hover:underline"
                >
                  Open <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
              <div className="flex-1 overflow-auto flex items-center justify-center p-3">
                {pdf ? (
                  <iframe
                    src={localDoc.fileUrl}
                    title={localDoc.fileName}
                    className="w-full h-full min-h-[300px] rounded-lg border border-slate-200 dark:border-slate-800 bg-white"
                  />
                ) : (
                  <img
                    src={localDoc.fileUrl}
                    alt={localDoc.fileName}
                    className="max-h-full max-w-full rounded-lg border border-slate-200 dark:border-slate-800 object-contain"
                  />
                )}
              </div>
            </div>

            {/* Right: AI Output Panels */}
            <div className="overflow-y-auto p-5 space-y-5 bg-white dark:bg-slate-900">
              {/* Disclaimer */}
              <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  AI outputs are for informational organization only and are <strong>not a medical diagnosis</strong>. Always confirm values and medical advice against the original document with a qualified doctor.
                </span>
              </div>

              {/* Error state */}
              {localDoc.aiStatus === 'failed' && localDoc.aiError && (
                <div className="rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-3.5 text-xs text-rose-700 dark:text-rose-200">
                  <p className="font-semibold mb-1">AI Processing Failed</p>
                  <p>{localDoc.aiError}</p>
                </div>
              )}

              {/* Processing state */}
              {isProcessing && (
                <div className="rounded-lg border border-teal-200 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/40 p-4 text-xs text-teal-800 dark:text-teal-200 flex items-center gap-3">
                  <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin shrink-0" />
                  Running zero-shot CLIP classification, EasyOCR text extraction, and FLAN-T5 summarization. The first run can take 1–2 minutes while models download.
                </div>
              )}

              {/* 1. Category / CLIP Zero-Shot */}
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <Tag className="w-4 h-4 text-primary dark:text-teal-400" />
                    Document Category (CLIP Zero-Shot)
                  </h3>
                  {localDoc.categoryOverride ? (
                    <span className="px-2 py-0.5 text-[10px] font-semibold uppercase rounded border border-sky-200 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300">
                      Manually Verified
                    </span>
                  ) : classification.modelTrained ? (
                    <span className="px-2 py-0.5 text-[10px] font-semibold uppercase rounded border border-teal-200 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300">
                      {Math.round((classification.confidence || 0) * 100)}% Confidence
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 text-[10px] font-semibold uppercase rounded border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
                      Manual Selection
                    </span>
                  )}
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Current: <strong className="text-slate-900 dark:text-white">{CATEGORY_LABEL_MAP[localDoc.category] || 'Unclassified'}</strong>
                  {classification.message && !localDoc.categoryOverride && (
                    <span className="block mt-1 text-slate-500">{classification.message}</span>
                  )}
                </p>

                {Array.isArray(classification.evidence) && classification.evidence.length > 0 && !localDoc.categoryOverride && (
                  <div className="flex flex-wrap gap-1.5">
                    {classification.evidence.map((ev, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 text-[11px] rounded border border-teal-200 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300"
                      >
                        {ev}
                      </span>
                    ))}
                  </div>
                )}

                {canEdit && (
                  <div className="flex items-center gap-2 pt-1">
                    <select
                      value={selectedCategory}
                      onChange={(e) => setSelectedCategory(e.target.value)}
                      className="dashboard-input text-xs py-2 flex-1"
                    >
                      {DOCUMENT_CATEGORIES.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={handleSaveCategory}
                      disabled={savingCategory}
                      className="btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {savingCategory ? 'Saving...' : 'Save'}
                    </button>
                  </div>
                )}
              </section>

              {/* 2. Simplified Summary / FLAN-T5 */}
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <FileText className="w-4 h-4 text-primary dark:text-teal-400" />
                  Simplified Summary (FLAN-T5)
                </h3>
                {!isCompleted ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Click <strong>Analyze with AI</strong> above to generate a plain-language summary of this document.
                  </p>
                ) : summary.summary ? (
                  <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5">
                    {summary.summary}
                  </p>
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {summary.message || 'Not enough readable text to summarize (e.g., X-ray or image without text).'}
                  </p>
                )}
              </section>

              {/* 3. Extracted Lab Values & Dates */}
              {isCompleted && (measurements.length > 0 || dates.length > 0) && (
                <section className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <Activity className="w-4 h-4 text-primary dark:text-teal-400" />
                    Extracted Values &amp; Dates
                  </h3>
                  {dates.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-slate-400 mr-1" />
                      {dates.map((d) => (
                        <span key={d} className="px-2 py-0.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300">
                          {d}
                        </span>
                      ))}
                    </div>
                  )}
                  {measurements.length > 0 && (
                    <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500">
                          <tr>
                            <th className="px-3 py-2 font-semibold">Field</th>
                            <th className="px-3 py-2 font-semibold">Value</th>
                            <th className="px-3 py-2 font-semibold">Unit</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                          {measurements.map((m, idx) => (
                            <tr key={`${m.label}-${idx}`} className="text-slate-700 dark:text-slate-200">
                              <td className="px-3 py-2 font-medium">{m.label}</td>
                              <td className="px-3 py-2 tabular-nums">{m.value}</td>
                              <td className="px-3 py-2 text-slate-500">{m.unit}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              )}

              {/* 4. Extracted OCR Text (EasyOCR) */}
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Extracted Text (EasyOCR)
                  </h3>
                  <div className="flex items-center gap-2">
                    {isCompleted && typeof ocr.avgConfidence === 'number' && ocr.avgConfidence > 0 && (
                      <span className="text-[11px] text-slate-500">
                        {Math.round(ocr.avgConfidence * 100)}% avg OCR conf.
                      </span>
                    )}
                    {canEdit && isCompleted && displayOcrText && !editingOcr && (
                      <button
                        onClick={() => {
                          setOcrDraft(displayOcrText)
                          setEditingOcr(true)
                        }}
                        className="text-xs font-medium text-primary dark:text-teal-400 hover:underline"
                      >
                        Verify / Edit
                      </button>
                    )}
                  </div>
                </div>

                {!isCompleted ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No OCR text extracted yet.
                  </p>
                ) : editingOcr ? (
                  <div className="space-y-2">
                    <textarea
                      rows={6}
                      value={ocrDraft}
                      onChange={(e) => setOcrDraft(e.target.value)}
                      className="dashboard-input text-xs font-mono leading-relaxed"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        onClick={() => setEditingOcr(false)}
                        className="btn-secondary px-3 py-1.5 text-xs"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={handleSaveOcr}
                        disabled={savingOcr}
                        className="btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs disabled:opacity-50"
                      >
                        <Save className="w-3.5 h-3.5" />
                        {savingOcr ? 'Saving...' : 'Save Verified Text'}
                      </button>
                    </div>
                  </div>
                ) : displayOcrText ? (
                  <pre className="whitespace-pre-wrap text-xs font-mono text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-3 max-h-60 overflow-y-auto leading-relaxed">
                    {displayOcrText}
                  </pre>
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {ocr.message || 'No readable text detected.'}
                  </p>
                )}

                {localDoc.verifiedOcrText && (
                  <p className="text-[11px] text-sky-700 dark:text-sky-400">
                    Showing patient-verified OCR text (raw EasyOCR output remains preserved).
                  </p>
                )}
              </section>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}

export default DocumentIntelligenceModal
