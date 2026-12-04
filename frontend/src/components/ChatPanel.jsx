import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Bot, Check, Loader2, Send, Upload, User } from 'lucide-react'
import { usePlan } from '../context/PlanContext'
import { when } from '../services/format'
import { Button, Glass } from './ui'

export const TEST_CASES = [
  {
    id: 'tc1',
    label: 'TC1: Valid Plan (112 families)',
    text: 'Location: Mehrpur\n112 families\n5 people/family\n3kg ration/person/day\n260/kg price\nRoad open\n24 volunteers\nDoctor available: 8AM-6PM',
  },
  {
    id: 'tc2',
    label: 'TC2: Conflict (96 vs 112)',
    text: 'Message 1: 96 families\nMessage 2: 112 families\n3kg ration/person/day\n260/kg price',
  },
  {
    id: 'tc3',
    label: 'TC3: Overload Truck (10,000kg)',
    text: '112 families\n3kg ration/person/day\n260/kg price\nTruck capacity claim: 10000kg.\nActual: 1000kg.',
  },
  {
    id: 'tc4',
    label: 'TC4: Road Blocked → Pickup',
    text: '112 families\n3kg ration/person/day\n260/kg price\nRoad after bridge closed.\nBHU accessible only by pickup.',
  },
  {
    id: 'tc5',
    label: 'TC5: Live Price Update (280/kg)',
    text: 'Ration price is now 280 per kg.\nPrevious quote of 260 per kg is cancelled.',
    isUpdate: true,
  },
]

const QUICK_QUESTIONS = [
  'Why did you select 112 families?',
  'Why use a pickup for BHU?',
  'What was rejected?',
]

function detectAction(text, hasPlan, forcedMode) {
  if (!hasPlan) return 'analyze'
  if (forcedMode !== 'auto') return forcedMode
  const clean = text.trim()
  const lower = clean.toLowerCase()
  const looksLikeQuestion =
    clean.endsWith('?') ||
    /^(why|what|how|when|where|who|which|show|explain|tell|is|are|can|did)\b/i.test(lower)
  if (looksLikeQuestion && clean.length < 220) return 'ask'
  if (clean.includes('---') || (clean.length > 220 && /\bfamilies\b/i.test(lower))) return 'analyze'
  if (/\b(price|cancelled|update|now|doctor|dr\.?|road|bridge|truck|pickup|volunteer|camp|fund)\b/i.test(lower) && clean.length <= 260) {
    return 'update'
  }
  return 'analyze'
}

export default function ChatPanel() {
  const { operation, busy, error, progressSteps, updatedModules, analyze, applyUpdate, ask, clearError } = usePlan()
  const hasPlan = Boolean(operation?.plan)

  const [mode, setMode] = useState('auto')
  const [draft, setDraft] = useState('')
  const [uploadedName, setUploadedName] = useState('')
  const fileRef = useRef(null)
  const endRef = useRef(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [operation?.chat?.length, busy])

  async function runPrompt(textToRun, overrideMode = mode) {
    const clean = textToRun.trim()
    if (!clean || busy) return
    clearError()

    const action = detectAction(clean, hasPlan, overrideMode)
    if (action === 'analyze') {
      const looksLikeCommand =
        clean.length < 110 &&
        /\b(analyze|generate|plan|sample)\b/i.test(clean) &&
        !/\d/.test(clean)
      if (looksLikeCommand) {
        const res = await fetch('/sample_messages.txt')
        await analyze(await res.text())
      } else {
        await analyze(clean)
      }
      return
    }
    if (action === 'update') {
      await applyUpdate(clean)
      return
    }
    await ask(clean)
  }

  async function handleSubmit(event) {
    event?.preventDefault()
    if (!draft.trim() || busy) return
    const text = draft
    setDraft('')
    setUploadedName('')
    await runPrompt(text)
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      handleSubmit()
    }
  }

  function handleFile(event) {
    const file = event.target.files?.[0]
    if (!file) return
    clearError()
    const reader = new FileReader()
    reader.onload = () => {
      setDraft(String(reader.result || ''))
      setUploadedName(file.name)
    }
    reader.readAsText(file)
    event.target.value = ''
  }

  async function handlePresetChange(event) {
    const value = event.target.value
    event.target.value = ''
    if (!value) return
    if (value === 'mehrpur') {
      const res = await fetch('/sample_messages.txt')
      await analyze(await res.text())
      return
    }
    const found = TEST_CASES.find((tc) => tc.id === value)
    if (!found) return
    if (found.isUpdate && hasPlan) {
      await applyUpdate(found.text)
    } else {
      await analyze(found.text)
    }
  }

  return (
    <Glass className="flex flex-col gap-3">
      {/* Clean single-line header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#E8F5E9] text-[#2E7D32]">
            <Bot className="h-4 w-4" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-[#374151]">AI Assistant</h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F5E9] px-2 py-0.5 text-[10px] font-semibold text-[#2E7D32]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#2E7D32]" />
                {busy ? 'Analyzing' : 'Ready'}
              </span>
            </div>
            <p className="text-[11px] text-[#6B7280]">Enter a prompt or upload messages</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <input ref={fileRef} type="file" accept=".txt,text/plain" onChange={handleFile} className="hidden" />
          <Button type="button" variant="outline" onClick={() => fileRef.current?.click()} className="px-2.5 py-1.5 text-xs">
            <Upload className="h-3.5 w-3.5 text-[#2E7D32]" />
            .txt
          </Button>
          <select
            aria-label="Load test scenario"
            defaultValue=""
            disabled={busy}
            onChange={handlePresetChange}
            className="rounded-xl border border-[#C8E6C9] bg-[#E8F5E9]/70 px-2.5 py-1.5 text-xs font-semibold text-[#2E7D32] focus:border-[#2E7D32] focus:outline-none disabled:opacity-40"
          >
            <option value="">Samples ▾</option>
            <option value="mehrpur">Full Mehrpur Scenario</option>
            {TEST_CASES.map((tc) => (
              <option key={tc.id} value={tc.id} disabled={tc.isUpdate && !hasPlan}>
                {tc.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {updatedModules.length > 0 && (
        <div className="rounded-xl border border-[#A5D6A7] bg-[#E8F5E9] px-3 py-1.5 text-xs font-medium text-[#2E7D32]">
          {updatedModules.map((mod) => `${mod[0].toUpperCase()}${mod.slice(1)} updated ✓`).join(' · ')}
        </div>
      )}

      {/* Spacious conversation stream */}
      <div className="h-[320px] space-y-3 overflow-y-auto pr-1 sm:h-[370px]">
        {!operation?.chat?.length && !busy && (
          <div className="rounded-2xl border border-dashed border-[#A5D6A7] bg-[#E8F5E9]/35 p-4 text-sm text-[#374151]">
            <p className="font-semibold text-[#2E7D32]">Ready to analyze emergency messages</p>
            <p className="mt-1 text-xs leading-5 text-[#6B7280]">
              Type or paste flood reports below and press <kbd className="rounded border border-gray-300 bg-white px-1 py-0.5 text-[10px]">Enter</kbd>, or choose a scenario from <strong>Samples ▾</strong>.
            </p>
          </div>
        )}

        <AnimatePresence initial={false}>
          {(operation?.chat || []).map((entry) => {
            const isUser = entry.role === 'user'
            return (
              <motion.div
                key={entry.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className={`rounded-2xl border p-3 text-sm leading-6 ${
                  isUser
                    ? 'ml-4 border-[#C8E6C9] bg-[#E8F5E9]/70 text-[#374151]'
                    : 'mr-2 border-gray-200 bg-white text-[#374151] shadow-sm'
                }`}
              >
                <div className="mb-1 flex items-center justify-between gap-2 text-[11px] font-semibold">
                  <span className={`inline-flex items-center gap-1.5 ${isUser ? 'text-[#556B2F]' : 'text-[#2E7D32]'}`}>
                    {isUser ? <User className="h-3.5 w-3.5" /> : <Bot className="h-3.5 w-3.5" />}
                    {isUser ? 'You' : 'NexaRelief AI'}
                  </span>
                  <span className="font-normal text-[#6B7280]">{when(entry.at)}</span>
                </div>
                <p className="whitespace-pre-wrap break-words text-[13px]">{entry.content}</p>
              </motion.div>
            )
          })}
        </AnimatePresence>

        {busy && progressSteps.length > 0 && (
          <div className="rounded-2xl border border-[#A5D6A7] bg-[#E8F5E9]/70 p-3.5">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#2E7D32]">
              Analyzing Emergency Information...
            </p>
            <ul className="space-y-1.5">
              {progressSteps.map((step) => (
                <li key={step.label} className="flex items-center gap-2 text-xs">
                  {step.state === 'done' ? (
                    <Check className="h-3.5 w-3.5 text-[#2E7D32]" />
                  ) : step.state === 'active' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#2E7D32]" />
                  ) : (
                    <span className="h-1.5 w-1.5 rounded-full bg-gray-400" />
                  )}
                  <span className={step.state === 'wait' ? 'text-[#6B7280]' : 'font-medium text-[#374151]'}>
                    {step.label}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      {hasPlan && (
        <div className="flex flex-wrap items-center gap-1.5">
          {QUICK_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={busy}
              onClick={() => runPrompt(q, 'ask')}
              className="rounded-full border border-gray-200 bg-gray-50 px-2.5 py-1 text-[11px] font-medium text-[#374151] transition hover:border-[#2E7D32]/40 hover:bg-[#E8F5E9] hover:text-[#2E7D32] disabled:opacity-40"
            >
              {q}
            </button>
          ))}
        </div>
      )}

      {/* Always-visible prompt box with Enter-to-submit */}
      <form onSubmit={handleSubmit} className="space-y-2 border-t border-gray-100 pt-3">
        {hasPlan && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-1 rounded-lg bg-gray-100 p-0.5">
              {[
                ['auto', 'Auto'],
                ['analyze', 'New Plan'],
                ['update', 'Update'],
                ['ask', 'Ask'],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setMode(id)}
                  className={`rounded-md px-2 py-1 font-semibold transition ${
                    mode === id ? 'bg-[#2E7D32] text-white' : 'text-[#6B7280] hover:text-[#374151]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <span className="text-[#6B7280]">Enter to send · Shift+Enter newline</span>
          </div>
        )}

        {uploadedName && (
          <div className="flex items-center justify-between text-xs font-medium text-[#2E7D32]">
            <span>File ready: {uploadedName}</span>
            <button
              type="button"
              onClick={() => {
                setDraft('')
                setUploadedName('')
              }}
              className="text-[#6B7280] hover:text-[#374151]"
            >
              Clear
            </button>
          </div>
        )}

        <div className="flex items-end gap-2">
          <textarea
            rows={3}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Enter emergency messages or ask a question..."
            className="min-w-0 flex-1 resize-none rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-[#374151] placeholder:text-gray-400 focus:border-[#2E7D32] focus:outline-none"
          />
          <Button type="submit" disabled={busy || !draft.trim()} className="h-[46px] shrink-0 px-4">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            <span>Send</span>
          </Button>
        </div>
      </form>
    </Glass>
  )
}
