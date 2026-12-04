import { Confidence, Glass, StatusPill } from './ui'

export default function ShelterPanel({ plan }) {
  const camps = plan?.shelter?.camps || []
  const families = plan?.stats?.families || 0
  return (
    <div className="grid gap-4">
      {camps.map((camp) => (
        <Glass key={camp.name}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#556B2F]">Relief Camp</p>
              <h3 className="mt-1 text-2xl font-bold text-[#374151]">{camp.name}</h3>
            </div>
            <StatusPill ok={camp.status === 'VALID'} label={camp.status === 'VALID' ? '✓ Valid' : camp.status} />
          </div>
          <dl className="mt-5 grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl bg-[#E8F5E9]/50 p-3">
              <dt className="text-xs text-[#6B7280]">Capacity</dt>
              <dd className="mt-1 text-xl font-bold text-[#374151]">{camp.capacity ?? 'Information unavailable'}</dd>
            </div>
            <div className="rounded-xl bg-[#E8F5E9]/50 p-3">
              <dt className="text-xs text-[#6B7280]">Families allocated</dt>
              <dd className="mt-1 text-xl font-bold text-[#374151]">{camp.families_allocated}</dd>
            </div>
            <div className="rounded-xl bg-[#E8F5E9]/50 p-3">
              <dt className="text-xs text-[#6B7280]">Women &amp; children section</dt>
              <dd className="mt-1 text-xl font-bold text-[#2E7D32]">{camp.women_children ? 'Active' : 'Standard'}</dd>
            </div>
          </dl>
          <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-[#E8F5E9]">
            <div className="h-full rounded-full bg-[#2E7D32]" style={{ width: `${Math.min(100, (camp.occupancy || 0) * 100)}%` }} />
          </div>
          <p className="mt-3 text-sm text-[#374151]">{camp.women_children_note}</p>
          <p className="mt-1.5 text-xs text-[#6B7280]">Source: {camp.source}</p>
        </Glass>
      ))}
      {!camps.length && (
        <Glass>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#556B2F]">Shelter Allocation</p>
              <h3 className="mt-1 text-lg font-semibold text-[#374151]">Camp details: Information unavailable</h3>
              <p className="mt-1 text-sm text-[#6B7280]">
                {families ? `${families} affected families logged; awaiting specific camp capacity report.` : 'No camp or family count stated in the messages.'}
              </p>
            </div>
            <StatusPill ok={families > 0} label={families > 0 ? '✓ Valid' : 'Missing'} />
          </div>
        </Glass>
      )}
      <Confidence value={plan?.stats?.families_confidence} sources={plan?.stats?.families_sources} />
    </div>
  )
}
