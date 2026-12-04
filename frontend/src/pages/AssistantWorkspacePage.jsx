import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Code2,
  HeartPulse,
  MapPin,
  ShieldCheck,
  Truck,
  Users,
  Utensils,
} from 'lucide-react'
import { pageTransition } from '../animations/variants'
import ChatPanel from '../components/ChatPanel'
import { Button, Glass, SkeletonBlock, StatusPill, UnavailableValue } from '../components/ui'
import { usePlan } from '../context/PlanContext'
import { num, pkr } from '../services/format'

export default function AssistantWorkspacePage() {
  const { operation, busy } = usePlan()
  const [showJson, setShowJson] = useState(false)

  const plan = operation?.plan
  const ext = plan?.extraction || {}

  const extractedRows = [
    {
      label: 'Families',
      icon: Users,
      value: ext.families != null ? `${num(ext.families)} families (${num(ext.people)} people)` : null,
      detail: plan?.conflicts?.length ? `Conflict resolved (${plan.conflicts[0].values.join(' vs ')} → ${plan.conflicts[0].selected})` : null,
    },
    {
      label: 'Location',
      icon: MapPin,
      value: ext.location || plan?.meta?.district || null,
      detail: ext.days ? `${ext.days}-day operation window` : null,
    },
    {
      label: 'Food',
      icon: Utensils,
      value:
        ext.food_required_kg != null
          ? `Required · ${num(ext.food_required_kg)} kg${ext.food_cost ? ` (${pkr(ext.food_cost)})` : ''}`
          : null,
      detail:
        ext.ration_per_person != null
          ? `${ext.ration_per_person} kg/person/day · Rs ${ext.ration_price ?? '—'}/kg`
          : ext.ration_per_family != null
            ? `${ext.ration_per_family} kg/family/day · Rs ${ext.ration_price ?? '—'}/kg`
            : null,
    },
    {
      label: 'Transport',
      icon: Truck,
      value:
        ext.road_status === 'closed'
          ? 'Road blocked — Pickup required'
          : ext.road_status === 'open'
            ? 'Road open'
            : ext.vehicles?.length
              ? `${ext.vehicles.length} vehicle(s) available`
              : null,
      detail:
        ext.vehicles?.length
          ? ext.vehicles.map((v) => `${v.name}${v.capacity ? ` (${v.capacity}kg)` : ''}`).join(' · ')
          : null,
    },
    {
      label: 'Medical',
      icon: HeartPulse,
      value: ext.doctor_available ? `Doctor: ${ext.doctor_available}` : null,
      detail: plan?.medical?.cold_chain
        ? plan.medical.generator_van
          ? 'Vaccines cold chain secured'
          : 'Cold chain missing generator van'
        : null,
    },
    {
      label: 'Volunteers',
      icon: ShieldCheck,
      value: ext.volunteers != null ? `${num(ext.volunteers)} available (max 8 hrs/day)` : null,
      detail: plan?.volunteers?.roster?.length ? `${plan.volunteers.roster.length} shifts scheduled` : null,
    },
  ]

  return (
    <motion.div
      {...pageTransition}
      className="grid items-start gap-6 lg:grid-cols-[420px_minmax(0,1fr)] xl:grid-cols-[460px_minmax(0,1fr)]"
    >
      <div className="min-w-0">
        <ChatPanel />
      </div>

      <div className="min-w-0 space-y-4">
        <Glass className="border-[#C8E6C9] bg-[#E8F5E9]/45">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#2E7D32]">
                Live Extraction Panel
              </p>
              <h1 className="mt-1 text-2xl font-bold text-[#374151]">
                {plan ? plan.meta?.operation_name || 'Extracted Operation Data' : 'Awaiting Emergency Messages'}
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {plan && (
                <StatusPill
                  ok={Boolean(plan.validation?.valid)}
                  label={plan.validation?.valid ? '✓ Validated Plan' : plan.validation?.status || 'Pending'}
                />
              )}
              {plan && (
                <Link to="/dashboard">
                  <Button>
                    Open Relief Dashboard
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              )}
            </div>
          </div>
        </Glass>

        {busy && !plan && (
          <div className="grid gap-3 sm:grid-cols-2">
            <SkeletonBlock className="h-28" />
            <SkeletonBlock className="h-28" />
            <SkeletonBlock className="h-28" />
            <SkeletonBlock className="h-28" />
          </div>
        )}

        {!busy && !plan && (
          <Glass className="border-dashed border-[#A5D6A7] py-10 text-center">
            <p className="text-base font-semibold text-[#374151]">No extracted emergency data yet</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-[#6B7280]">
              Upload <code className="rounded bg-[#E8F5E9] px-1.5 py-0.5 text-[#2E7D32]">messages.txt</code> or click any
              test scenario in the left AI Assistant panel to see structured extraction, conflict resolution, and rule validation.
            </p>
          </Glass>
        )}

        {plan && (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              {extractedRows.map(({ label, icon: Icon, value, detail }) => (
                <Glass key={label} className="transition hover:border-[#2E7D32]/40">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#556B2F]">{label}</span>
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E8F5E9] text-[#2E7D32]">
                      <Icon className="h-4 w-4" />
                    </span>
                  </div>
                  <p className="mt-2 text-lg font-bold text-[#374151]">
                    <UnavailableValue value={value} />
                  </p>
                  {detail && <p className="mt-1 text-xs text-[#6B7280]">{detail}</p>}
                </Glass>
              ))}
            </div>

            {(plan.conflicts || []).length > 0 && (
              <Glass className="border-amber-200 bg-amber-50/60">
                <div className="flex items-center gap-2 text-amber-800">
                  <CheckCircle2 className="h-4 w-4 text-[#2E7D32]" />
                  <p className="text-xs font-bold uppercase tracking-[0.14em]">Conflict Resolution Applied</p>
                </div>
                {plan.conflicts.map((c) => (
                  <div key={c.topic || c.conflict} className="mt-2 text-sm text-[#374151]">
                    <p>
                      <strong>{c.conflict || c.topic}:</strong> Reported values{' '}
                      <code className="rounded bg-white px-1.5 py-0.5 text-xs">[{(c.values || []).join(', ')}]</code> → Selected{' '}
                      <strong className="text-[#2E7D32]">{c.selected}</strong>
                    </p>
                    <p className="mt-1 text-xs text-[#6B7280]">Reason: {c.reason || c.resolution}</p>
                  </div>
                ))}
              </Glass>
            )}

            {(plan.rejected || []).length > 0 && (
              <Glass className="border-red-200 bg-red-50/60">
                <div className="flex items-center gap-2 text-red-700">
                  <AlertTriangle className="h-4 w-4" />
                  <p className="text-xs font-bold uppercase tracking-[0.14em]">Rejected Invalid Claims</p>
                </div>
                {plan.rejected.map((item) => (
                  <div key={item.message} className="mt-2 text-sm text-[#374151]">
                    <p className="font-semibold">“{item.message}”</p>
                    <p className="mt-1 text-xs text-red-700">{item.explanation}</p>
                  </div>
                ))}
              </Glass>
            )}

            <Glass>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#556B2F]">
                    Structured JSON Output
                  </p>
                  <p className="text-xs text-[#6B7280]">
                    Missing information stays <code className="text-[#2E7D32]">null</code> (displayed as &ldquo;Information unavailable&rdquo;)
                  </p>
                </div>
                <Button variant="outline" className="text-xs" onClick={() => setShowJson((v) => !v)}>
                  <Code2 className="h-3.5 w-3.5 text-[#2E7D32]" />
                  {showJson ? 'Hide JSON' : 'Inspect JSON'}
                </Button>
              </div>
              {showJson && (
                <pre className="mt-3 max-h-72 overflow-auto rounded-xl border border-gray-200 bg-gray-50 p-3 font-mono text-xs text-[#374151]">
                  {JSON.stringify(plan.extraction, null, 2)}
                </pre>
              )}
            </Glass>
          </>
        )}
      </div>
    </motion.div>
  )
}
