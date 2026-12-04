import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { pkr } from '../services/format'
import { Glass, StatusPill } from './ui'

export default function BudgetPanel({ plan }) {
  const budget = plan?.budget || {}
  const chart = (budget.funds || []).map((fund) => ({
    name: fund.name.replace(' fund', ''),
    used: fund.used || 0,
    remaining: Math.max(0, fund.remaining || 0),
  }))
  return (
    <div className="grid gap-4">
      <Glass className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-medium text-[#374151]">
            Food, medical, and shelter/transport funds are strictly isolated and never mixed.
          </p>
          <StatusPill ok={budget.separation_valid !== false} label={budget.separation_valid !== false ? '✓ Valid' : 'Over Budget'} />
        </div>
        <div className="mt-4 h-64 w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chart}>
              <CartesianGrid stroke="#E5E7EB" vertical={false} />
              <XAxis dataKey="name" stroke="#6B7280" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis stroke="#6B7280" fontSize={12} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={{ background: '#FFFFFF', border: '1px solid #C8E6C9', borderRadius: 12, color: '#374151' }} />
              <Bar dataKey="used" name="Used" fill="#2E7D32" radius={[6, 6, 0, 0]} />
              <Bar dataKey="remaining" name="Remaining" fill="#A5D6A7" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Glass>

      <div className="grid gap-3 lg:grid-cols-3">
        {(budget.funds || []).map((fund) => (
          <Glass key={fund.key}>
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-semibold text-[#374151]">{fund.name}</h3>
              <StatusPill
                ok={fund.status !== 'OVER BUDGET'}
                label={fund.status === 'VALID' ? '✓ Valid' : fund.status === 'UNSTATED' ? 'Cap unstated' : fund.status}
              />
            </div>
            <dl className="mt-4 space-y-2 text-sm">
              <Line label="Allocated" value={fund.allocated != null ? pkr(fund.allocated) : 'Information unavailable'} />
              <Line label="Used" value={pkr(fund.used)} />
              <Line label="Remaining" value={fund.remaining != null ? pkr(fund.remaining) : 'Information unavailable'} />
            </dl>
          </Glass>
        ))}
      </div>

      <Glass>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#556B2F]">Posted Line Items</p>
        <ul className="mt-3 divide-y divide-gray-100">
          {(budget.items || []).map((item) => (
            <li key={`${item.fund}-${item.label}`} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
              <span className="font-medium text-[#374151]">{item.label}</span>
              <span className="rounded-full bg-[#E8F5E9] px-2.5 py-0.5 text-xs font-medium text-[#2E7D32]">
                {item.fund.replaceAll('_', ' ')}
              </span>
              <span className="font-semibold text-[#374151]">{pkr(item.amount)}</span>
            </li>
          ))}
          {!(budget.items || []).length && (
            <li className="py-2 text-sm text-[#6B7280]">No expense line items recorded yet.</li>
          )}
        </ul>
      </Glass>
    </div>
  )
}

function Line({ label, value }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-[#6B7280]">{label}</dt>
      <dd className="font-semibold text-[#374151]">{value}</dd>
    </div>
  )
}
