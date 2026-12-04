import { Banknote, Home, ShieldCheck, Truck, Users, Utensils } from 'lucide-react'
import { num, pkr, pct } from '../services/format'
import DecisionList from './DecisionList'
import Replay from './Replay'
import { Confidence, Glass } from './ui'

export default function OverviewPanel({ plan, replayKey }) {
  const stats = plan?.stats || {}
  const summaryCards = [
    ['Families affected', num(stats.families), Users],
    ['People', num(stats.people), Users],
    ['Food required', stats.food_kg ? `${num(stats.food_kg)} kg` : 'Information unavailable', Utensils],
    ['Budget', stats.budget_used ? pkr(stats.budget_used) : 'Information unavailable', Banknote],
    ['Camps', stats.camps ? num(stats.camps) : '0 (pending)', Home],
    ['Vehicles', num(stats.vehicles), Truck],
  ]
  const impact = [
    ['Families helped', num(stats.families)],
    ['Meals planned', num(stats.meals)],
    ['Vehicles deployed', num(stats.vehicles)],
    ['Waste risk', stats.waste_risk || 'Information unavailable'],
  ]
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {summaryCards.map(([label, value, Icon]) => (
          <Glass key={label} className="flex flex-col justify-between border-[#C8E6C9] p-4 transition hover:-translate-y-0.5 hover:border-[#2E7D32]/50">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6B7280]">{label}</p>
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#E8F5E9] text-[#2E7D32]">
                <Icon className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2.5 break-words text-lg font-bold text-[#374151]">{value}</p>
          </Glass>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#C8E6C9] bg-[#E8F5E9]/55 px-4 py-2.5">
        <Confidence value={stats.families_confidence} sources={stats.families_sources} />
        <p className="text-xs text-[#556B2F]">{stats.people_note}</p>
      </div>

      <div>
        <div className="mb-2.5 flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[#2E7D32]" />
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#6B7280]">Impact Overview</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {impact.map(([label, value]) => (
            <Glass key={label} className="border-[#D1E7D5]">
              <p className="text-xs font-medium text-[#6B7280]">{label}</p>
              <p className="mt-1.5 text-2xl font-bold text-[#374151]">{value}</p>
              {label === 'Waste risk' && <p className="mt-1.5 text-xs leading-5 text-[#6B7280]">{stats.waste_detail}</p>}
              {label === 'Families helped' && <p className="mt-1.5 text-xs font-medium text-[#2E7D32]">{pct(stats.families_confidence)} confidence</p>}
            </Glass>
          ))}
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[0.85fr_1.15fr]">
        <div className="min-w-0">
          <Replay steps={plan?.replay || []} replayKey={replayKey} />
        </div>
        <div className="min-w-0">
          <DecisionList decisions={plan?.decisions || []} />
        </div>
      </div>
    </div>
  )
}
