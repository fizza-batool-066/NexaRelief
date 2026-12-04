import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { num, pkr } from '../services/format'
import { Confidence, Glass, StatusPill } from './ui'

export default function FoodPanel({ plan }) {
  const food = plan?.food || {}
  const supplier = food.supplier || {}
  const isPerPerson = food.ration_basis === 'per_person'
  const foodValid = Boolean(food.total_kg && food.families)

  return (
    <div className="grid gap-4 xl:grid-cols-[0.95fr_1.05fr]">
      <Glass>
        <div className="flex items-center justify-between gap-3 border-b border-gray-100 pb-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#556B2F]">Food Ration Plan</p>
            <h3 className="mt-0.5 text-lg font-bold text-[#374151]">
              Required: {food.total_kg ? `${num(food.total_kg)} kg` : 'Information unavailable'}
            </h3>
          </div>
          <StatusPill ok={foodValid} label={foodValid ? '✓ Valid' : 'Missing'} />
        </div>
        <dl className="mt-4 space-y-3">
          <Row label="Families" value={num(food.families)} />
          <Row label="People" value={num(food.people ?? plan?.stats?.people)} />
          <Row
            label={isPerPerson ? 'Ration (per person/day)' : 'Ration (per family/day)'}
            value={
              isPerPerson
                ? food.ration_kg_per_person_day
                  ? `${num(food.ration_kg_per_person_day)} kg/day`
                  : 'Information unavailable'
                : food.ration_kg_per_family_day
                  ? `${num(food.ration_kg_per_family_day)} kg/day`
                  : 'Information unavailable'
            }
          />
          <Row label="Daily requirement" value={food.daily_kg ? `${num(food.daily_kg)} kg` : 'Information unavailable'} />
          <Row label="Total (5-day)" value={food.total_kg ? `${num(food.total_kg)} kg` : 'Information unavailable'} />
          <Row label="Price" value={food.price_per_kg != null ? `Rs ${num(food.price_per_kg)} / kg` : 'Information unavailable'} />
          <Row label="Cost" value={food.cost ? pkr(food.cost) : 'Information unavailable'} />
        </dl>
        <div className="mt-5 rounded-xl border border-[#C8E6C9] bg-[#E8F5E9]/55 p-3.5 text-sm text-[#374151]">
          <p className="font-medium">{supplier.name || 'Supplier: Information unavailable'}</p>
          <p className="mt-1 text-xs text-[#6B7280]">
            Max supply: {supplier.max_kg ? `${num(supplier.max_kg)} kg` : 'Information unavailable'} · Delivery:{' '}
            {supplier.delivery || 'Information unavailable'}
          </p>
          {(food.price_history || []).length > 1 && (
            <p className="mt-2 text-xs font-medium text-[#556B2F]">
              Live price update: Rs {num(food.price_history[0].value)} → Rs {num(food.price_history.at(-1).value)} per kg.
            </p>
          )}
        </div>
        <div className="mt-4">
          <Confidence value={food.confidence} sources={food.sources} />
        </div>
      </Glass>

      <Glass className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#556B2F]">Five-day ration drawdown</p>
        <div className="mt-4 h-72 w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={food.daily || []}>
              <CartesianGrid stroke="#E5E7EB" vertical={false} />
              <XAxis dataKey="day" stroke="#6B7280" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis stroke="#6B7280" fontSize={12} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} />
              <Line type="monotone" dataKey="cumulative" name="Cumulative kg" stroke="#2E7D32" strokeWidth={2.5} dot={{ r: 3, fill: '#2E7D32' }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Glass>
    </div>
  )
}

function Row({ label, value }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-gray-100 pb-2 last:border-b-0 last:pb-0">
      <dt className="text-sm text-[#6B7280]">{label}</dt>
      <dd className="text-right text-base font-semibold text-[#374151]">{value}</dd>
    </div>
  )
}

const tooltipStyle = {
  background: '#FFFFFF',
  border: '1px solid #C8E6C9',
  borderRadius: 12,
  color: '#374151',
}
