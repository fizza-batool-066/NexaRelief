import { Glass } from './ui'

export default function DecisionList({ decisions = [] }) {
  if (!decisions.length) return null
  return (
    <div className="space-y-3">
      {decisions.map((decision) => (
        <Glass key={decision.id}>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#556B2F]">Why this decision?</p>
          <h3 className="mt-1.5 text-lg font-semibold text-[#374151]">{decision.decision}</h3>
          <ol className="mt-2.5 list-inside list-decimal space-y-1 text-sm text-[#374151]">
            {(decision.reasons || []).map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ol>
          <p className="mt-3 text-xs text-[#6B7280]">Sources: {(decision.sources || []).join(' · ') || 'Field messages'}</p>
        </Glass>
      ))}
    </div>
  )
}
