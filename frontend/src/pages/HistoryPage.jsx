import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowUpRight, Database, FileJson, Trash2 } from 'lucide-react'
import { pageTransition } from '../animations/variants'
import { Button, Glass, StatusPill } from '../components/ui'
import { usePlan } from '../context/PlanContext'
import { downloadText } from '../services/api'
import { num, pkr, when } from '../services/format'

export default function HistoryPage() {
  const navigate = useNavigate()
  const { history, operation, openOperation, removeOperation, ready } = usePlan()

  async function handleOpen(id) {
    await openOperation(id)
    navigate('/dashboard')
  }

  return (
    <motion.div {...pageTransition} className="space-y-5">
      <Glass className="flex flex-wrap items-center justify-between gap-4 border-[#C8E6C9]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#2E7D32]">Browser IndexedDB Storage</p>
          <h1 className="mt-1 text-2xl font-bold text-[#374151]">Previous Relief Runs</h1>
          <p className="mt-1 text-sm text-[#6B7280]">
            Plans, uploaded messages, extraction history, AI traces, and rejected alerts are persisted locally in IndexedDB on this browser/device.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-xl border border-[#C8E6C9] bg-[#E8F5E9] px-3 py-2 text-xs font-semibold text-[#2E7D32]">
          <Database className="h-4 w-4" />
          <span>{history.length} saved run{history.length === 1 ? '' : 's'}</span>
        </div>
      </Glass>

      {ready && !history.length && (
        <Glass className="py-10 text-center">
          <p className="text-sm text-[#6B7280]">No relief operations saved in IndexedDB yet.</p>
          <Button className="mt-4" onClick={() => navigate('/assistant')}>
            Start a Relief Run
          </Button>
        </Glass>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {history.map((item) => {
          const stats = item.plan?.stats || {}
          const valid = Boolean(item.plan?.validation?.valid)
          const tokens = (item.traces || []).reduce((sum, t) => sum + Number(t.total_tokens || 0), 0)
          const isCurrent = operation?.id === item.id

          return (
            <Glass key={item.id} className={isCurrent ? 'border-[#2E7D32] ring-1 ring-[#A5D6A7]' : ''}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-bold text-[#374151]">{item.title || 'Relief operation'}</h2>
                    {isCurrent && (
                      <span className="rounded-full bg-[#E8F5E9] px-2 py-0.5 text-[10px] font-semibold text-[#2E7D32]">
                        Active
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#6B7280]">
                    Created {when(item.createdAt)} · Updated {when(item.updatedAt)}
                  </p>
                </div>
                <StatusPill ok={valid} label={item.plan?.validation?.status || 'SAVED'} />
              </div>

              <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-[#C8E6C9] bg-[#E8F5E9]/45 p-3 text-xs sm:grid-cols-4">
                <div>
                  <dt className="text-[#6B7280]">Families</dt>
                  <dd className="mt-0.5 text-sm font-bold text-[#374151]">{num(stats.families)}</dd>
                </div>
                <div>
                  <dt className="text-[#6B7280]">Food</dt>
                  <dd className="mt-0.5 text-sm font-bold text-[#374151]">{num(stats.food_kg)} kg</dd>
                </div>
                <div>
                  <dt className="text-[#6B7280]">Budget</dt>
                  <dd className="mt-0.5 text-sm font-bold text-[#374151]">{stats.budget_used ? pkr(stats.budget_used) : '—'}</dd>
                </div>
                <div>
                  <dt className="text-[#6B7280]">AI Tokens</dt>
                  <dd className="mt-0.5 text-sm font-bold text-[#374151]">{num(tokens)}</dd>
                </div>
              </dl>

              <p className="mt-3 text-xs text-[#6B7280]">
                Messages: {item.plan?.messages?.length || 0} · Traces: {item.traces?.length || 0} · Rejected:{' '}
                {item.plan?.rejected?.length || 0}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Button onClick={() => handleOpen(item.id)} className="text-xs">
                  Open Dashboard
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="outline"
                  className="text-xs"
                  onClick={() =>
                    downloadText(
                      `nexarelief-run-${item.id.slice(0, 8)}.json`,
                      JSON.stringify(item, null, 2),
                      'application/json',
                    )
                  }
                >
                  <FileJson className="h-3.5 w-3.5 text-[#2E7D32]" />
                  Export JSON
                </Button>
                <Button
                  variant="subtle"
                  className="ml-auto text-xs text-red-600 hover:bg-red-50 hover:text-red-700"
                  onClick={() => removeOperation(item.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </Button>
              </div>
            </Glass>
          )
        })}
      </div>
    </motion.div>
  )
}
