import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  AlertTriangle,
  Banknote,
  Bot,
  CheckCircle2,
  Download,
  FileJson,
  FileText,
  HeartPulse,
  Home,
  LayoutGrid,
  ShieldCheck,
  Truck,
  Users,
  Utensils,
} from 'lucide-react'
import { pageTransition } from '../animations/variants'
import BudgetPanel from '../components/BudgetPanel'
import FoodPanel from '../components/FoodPanel'
import MedicalPanel from '../components/MedicalPanel'
import OverviewPanel from '../components/OverviewPanel'
import RejectedPanel from '../components/RejectedPanel'
import ShelterPanel from '../components/ShelterPanel'
import TransportPanel from '../components/TransportPanel'
import ValidationPanel from '../components/ValidationPanel'
import VolunteerPanel from '../components/VolunteerPanel'
import { TEST_CASES } from '../components/ChatPanel'
import { Button, Glass, SkeletonBlock, StatusPill } from '../components/ui'
import { usePlan } from '../context/PlanContext'
import { downloadReport, downloadText, tracesToText } from '../services/api'
import { loadPrefs } from '../services/prefs'

const TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'shelter', label: 'Shelter', icon: Home },
  { id: 'food', label: 'Food', icon: Utensils },
  { id: 'transport', label: 'Transport', icon: Truck },
  { id: 'medical', label: 'Medical', icon: HeartPulse },
  { id: 'budget', label: 'Budget', icon: Banknote },
  { id: 'volunteers', label: 'Volunteers', icon: Users },
  { id: 'validation', label: 'Validation', icon: ShieldCheck },
  { id: 'rejected', label: 'Rejected', icon: AlertTriangle },
]

export default function DashboardPage() {
  const { operation, busy, updatedModules, analyze } = usePlan()
  const [tab, setTab] = useState('overview')
  const [downloadError, setDownloadError] = useState('')
  const [replayKey, setReplayKey] = useState(0)

  const plan = operation?.plan
  const traces = operation?.traces || []
  const autoReplay = loadPrefs().autoReplay !== false

  useEffect(() => {
    if (plan?.meta?.generated_at && autoReplay) {
      setReplayKey((k) => k + 1)
    }
  }, [plan?.meta?.generated_at, autoReplay])

  async function runDownload(action) {
    setDownloadError('')
    try {
      await action()
    } catch (err) {
      setDownloadError(err.message)
    }
  }

  const rejectedCount = plan?.rejected?.length || 0

  return (
    <motion.div {...pageTransition} className="space-y-5">
      {busy && !plan && (
        <div className="space-y-4">
          <SkeletonBlock className="h-24" />
          <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
            <SkeletonBlock className="h-24" />
            <SkeletonBlock className="h-24" />
            <SkeletonBlock className="h-24" />
            <SkeletonBlock className="h-24" />
            <SkeletonBlock className="h-24" />
            <SkeletonBlock className="h-24" />
          </div>
          <SkeletonBlock className="h-72" />
        </div>
      )}

      {!busy && !plan && (
        <Glass className="flex flex-col items-start justify-between gap-4 border-dashed border-[#A5D6A7] py-10 sm:flex-row sm:items-center">
          <div className="max-w-xl space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#2E7D32]">Relief Operations Dashboard</p>
            <h1 className="text-2xl font-bold text-[#374151]">No active 5-day relief plan loaded</h1>
            <p className="text-sm leading-6 text-[#6B7280]">
              Upload emergency messages in the AI Assistant workspace or run Test Case 1 to populate the validated relief dashboard.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => analyze(TEST_CASES[0].text)}>Run Test Case 1</Button>
            <Link to="/assistant">
              <Button variant="ghost">
                <Bot className="h-4 w-4" />
                Open AI Assistant
              </Button>
            </Link>
          </div>
        </Glass>
      )}

      {plan && (
        <>
          <Glass className="space-y-4 border-[#C8E6C9]">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[#2E7D32]">
                    {plan.meta?.district || 'Emergency'} · {plan.meta?.days || 5}-Day Operation
                  </span>
                  <span className="rounded-full border border-[#C8E6C9] bg-[#E8F5E9] px-2.5 py-0.5 text-[11px] font-medium text-[#556B2F]">
                    {plan.meta?.engine || 'Hybrid Engine'}
                  </span>
                </div>
                <h1 className="mt-1 text-2xl font-bold text-[#374151]">
                  {plan.meta?.operation_name || 'Relief Operation Dashboard'}
                </h1>
                <p className="mt-1 text-sm text-[#6B7280]">{plan.briefing}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusPill
                  ok={Boolean(plan.validation?.valid)}
                  label={plan.validation?.valid ? '✓ PLAN VALID' : plan.validation?.status || 'PENDING'}
                />
                <Link to="/assistant">
                  <Button variant="outline" className="text-xs">
                    <Bot className="h-3.5 w-3.5 text-[#2E7D32]" />
                    AI Assistant
                  </Button>
                </Link>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-gray-100 pt-3">
              <Button
                variant="ghost"
                className="text-xs"
                onClick={() => runDownload(() => downloadReport('/api/report/plan', plan, 'nexarelief-plan.pdf'))}
              >
                <Download className="h-3.5 w-3.5" />
                Download PDF Plan
              </Button>
              <Button
                variant="outline"
                className="text-xs"
                onClick={() =>
                  downloadText(
                    'nexarelief-trace.json',
                    JSON.stringify({ operation: plan.meta, traces }, null, 2),
                    'application/json',
                  )
                }
              >
                <FileJson className="h-3.5 w-3.5 text-[#2E7D32]" />
                Download Trace JSON
              </Button>
              <Button
                variant="outline"
                className="text-xs"
                onClick={() => downloadText('nexarelief-trace.txt', tracesToText(traces))}
              >
                <FileText className="h-3.5 w-3.5 text-[#556B2F]" />
                Download Trace TXT
              </Button>
              <Button
                variant="ghost"
                className="text-xs"
                onClick={() => runDownload(() => downloadReport('/api/report/budget', plan, 'nexarelief-budget.pdf'))}
              >
                <Banknote className="h-3.5 w-3.5" />
                Download Budget Report
              </Button>
            </div>

            {downloadError && <p className="text-xs text-red-600">{downloadError}</p>}
          </Glass>

          <div className="flex flex-wrap gap-1.5">
            {TABS.map(({ id, label, icon: Icon }) => {
              const active = tab === id
              const wasUpdated = updatedModules.includes(id)
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                    active
                      ? 'bg-[#2E7D32] text-white shadow-soft'
                      : 'border border-[#D1E7D5] bg-white text-[#374151] hover:bg-[#E8F5E9]/60 hover:text-[#2E7D32]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                  {wasUpdated && (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-[#E8F5E9] px-1.5 py-0.5 text-[10px] font-semibold text-[#2E7D32]">
                      <CheckCircle2 className="h-2.5 w-2.5" />
                      Updated
                    </span>
                  )}
                  {id === 'rejected' && rejectedCount > 0 && (
                    <span className="rounded-full bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-700">
                      {rejectedCount}
                    </span>
                  )}
                </button>
              )
            })}
          </div>

          <div>
            {tab === 'overview' && <OverviewPanel plan={plan} replayKey={replayKey} />}
            {tab === 'shelter' && <ShelterPanel plan={plan} />}
            {tab === 'food' && <FoodPanel plan={plan} />}
            {tab === 'transport' && <TransportPanel plan={plan} />}
            {tab === 'medical' && <MedicalPanel plan={plan} />}
            {tab === 'budget' && <BudgetPanel plan={plan} />}
            {tab === 'volunteers' && <VolunteerPanel plan={plan} />}
            {tab === 'validation' && <ValidationPanel plan={plan} />}
            {tab === 'rejected' && <RejectedPanel plan={plan} />}
          </div>
        </>
      )}
    </motion.div>
  )
}
