import { AlertOctagon } from 'lucide-react'
import { Glass } from './ui'

export default function RejectedPanel({ plan }) {
  const rejected = plan?.rejected || []
  if (!rejected.length) {
    return (
      <Glass>
        <p className="text-sm text-[#6B7280]">No invalid or unsafe message was rejected in this run.</p>
      </Glass>
    )
  }
  return (
    <div className="grid gap-3">
      {rejected.map((item) => (
        <Glass key={item.message} className="border-red-200 bg-red-50/50">
          <div className="flex items-center gap-2 text-red-700">
            <AlertOctagon className="h-4 w-4" />
            <p className="text-xs font-semibold uppercase tracking-[0.16em]">Rejected Claim ❌</p>
          </div>
          <p className="mt-2 text-lg font-semibold text-[#374151]">“{item.message}”</p>
          <p className="mt-2 text-sm text-[#374151]">{item.explanation}</p>
          <dl className="mt-4 grid gap-3 rounded-xl border border-red-100 bg-white p-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-[#6B7280]">Broken rule</dt>
              <dd className="font-mono text-xs font-semibold text-red-700">{item.rule}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#6B7280]">Source message</dt>
              <dd className="font-medium text-[#374151]">{item.source}</dd>
            </div>
          </dl>
        </Glass>
      ))}
    </div>
  )
}
