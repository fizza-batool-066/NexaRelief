import { Glass, StatusPill } from './ui'

export default function MedicalPanel({ plan }) {
  const medical = plan?.medical || {}
  const doctor = medical.doctor || {}
  const coldOk = !medical.cold_chain || medical.generator_van
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Glass>
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#556B2F]">Doctor Availability</p>
          <StatusPill ok={Boolean(doctor.available_until_label)} label={doctor.available_until_label ? '✓ Valid' : 'Unstated'} />
        </div>
        <h3 className="mt-3 text-2xl font-bold text-[#374151]">
          {doctor.available_until_label ? doctor.available_until_label : 'Information unavailable'}
        </h3>
        <p className="mt-2 text-sm text-[#374151]">Location: {doctor.location || 'Information unavailable'}</p>
        <p className="mt-2 text-xs text-[#6B7280]">Source: {doctor.source || 'Information unavailable'}</p>
      </Glass>
      <Glass>
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#556B2F]">Cold Chain &amp; Storage</p>
          <StatusPill ok={coldOk} label={coldOk ? '✓ Valid' : 'Missing'} />
        </div>
        <dl className="mt-4 space-y-3 text-sm">
          <Line label="Vaccines" value={medical.vaccines ? 'Required' : 'Not stated'} />
          <Line label="Medicine storage" value={medical.medicine_storage || 'Information unavailable'} />
          <Line label="Generator van" value={medical.generator_van ? 'Required and assigned' : 'Not required'} />
        </dl>
      </Glass>
    </div>
  )
}

function Line({ label, value }) {
  return (
    <div className="flex justify-between gap-4 border-b border-gray-100 pb-2 last:border-b-0 last:pb-0">
      <dt className="text-[#6B7280]">{label}</dt>
      <dd className="min-w-0 break-words text-right font-medium text-[#374151]">{value}</dd>
    </div>
  )
}
