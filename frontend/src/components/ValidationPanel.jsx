import { Check, X } from 'lucide-react'
import { Glass } from './ui'

export default function ValidationPanel({ plan }) {
  const validation = plan?.validation || { checks: [], status: 'WAITING', valid: false }
  return (
    <Glass>
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-gray-100 pb-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#556B2F]">Constraint Validation Layer</p>
          <h3 className={`mt-1.5 text-3xl font-bold ${validation.valid ? 'text-[#2E7D32]' : 'text-red-700'}`}>
            {validation.status}
          </h3>
        </div>
      </div>
      <ul className="mt-4 space-y-2.5">
        {(validation.checks || []).map((check) => (
          <li
            key={check.id}
            className={`flex gap-3 rounded-xl border px-3.5 py-3 ${
              check.ok ? 'border-[#C8E6C9] bg-[#E8F5E9]/45' : 'border-red-200 bg-red-50'
            }`}
          >
            <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${check.ok ? 'bg-[#2E7D32] text-white' : 'bg-red-600 text-white'}`}>
              {check.ok ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
            </span>
            <div>
              <p className="text-sm font-semibold text-[#374151]">
                {check.ok ? '✓' : '✕'} {check.label}
              </p>
              <p className="text-xs text-[#6B7280]">{check.detail}</p>
            </div>
          </li>
        ))}
      </ul>
      {(plan?.conflicts || []).length > 0 && (
        <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50/70 p-4">
          <p className="text-sm font-semibold text-amber-900">Conflict Resolved Automatically</p>
          {plan.conflicts.map((conflict) => (
            <div key={conflict.topic || conflict.conflict} className="mt-2 space-y-1 text-sm text-[#374151]">
              <p className="font-medium">
                Conflict: {conflict.conflict || conflict.topic} · Values: [{(conflict.values || []).join(', ')}] → Selected:{' '}
                <strong className="text-[#2E7D32]">{conflict.selected}</strong>
              </p>
              <p className="text-xs text-[#6B7280]">Reason: {conflict.reason || conflict.resolution}</p>
            </div>
          ))}
        </div>
      )}
    </Glass>
  )
}
