import { useState } from 'react'
import { Glass, StatusPill } from './ui'

export default function VolunteerPanel({ plan }) {
  const volunteers = plan?.volunteers || {}
  const days = [...new Set((volunteers.roster || []).map((shift) => shift.day))]
  const [day, setDay] = useState(days[0] || 1)
  const rows = (volunteers.roster || []).filter((shift) => shift.day === day)
  return (
    <div className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Glass><Stat label="Volunteers" value={volunteers.count ?? 'Information unavailable'} /></Glass>
        <Glass><Stat label="Max hours / day" value={`${volunteers.max_hours || 8} hrs`} /></Glass>
        <Glass><Stat label="Minimum per camp" value={volunteers.min_per_camp || 3} /></Glass>
      </div>
      {days.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {days.map((value) => (
            <button
              key={value}
              onClick={() => setDay(value)}
              className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
                day === value
                  ? 'bg-[#2E7D32] text-white shadow-sm'
                  : 'border border-[#C8E6C9] bg-white text-[#374151] hover:bg-[#E8F5E9]'
              }`}
            >
              Day {value}
            </button>
          ))}
        </div>
      )}
      <Glass noPadding className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead className="bg-[#E8F5E9]/70 text-xs font-semibold uppercase tracking-wide text-[#556B2F]">
              <tr>
                <th className="px-4 py-3">Volunteer</th>
                <th className="px-4 py-3">Post / Camp</th>
                <th className="px-4 py-3">Shift</th>
                <th className="px-4 py-3">Hours</th>
                <th className="px-4 py-3">Validation</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((shift) => (
                <tr key={`${shift.name}-${shift.camp}`} className="border-t border-gray-100">
                  <td className="px-4 py-3 font-medium text-[#374151]">{shift.name}</td>
                  <td className="px-4 py-3 text-[#6B7280]">{shift.camp}</td>
                  <td className="px-4 py-3 text-[#6B7280]">{shift.start}–{shift.end}</td>
                  <td className="px-4 py-3 font-medium text-[#374151]">{shift.hours} hrs</td>
                  <td className="px-4 py-3"><StatusPill ok={shift.status === 'VALID'} label={shift.status === 'VALID' ? '✓ Valid' : shift.status} /></td>
                </tr>
              ))}
              {!rows.length && (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-sm text-[#6B7280]">
                    Volunteer roster: Information unavailable
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Glass>
    </div>
  )
}

function Stat({ label, value }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#6B7280]">{label}</p>
      <p className="mt-2 text-3xl font-bold text-[#374151]">{value}</p>
    </div>
  )
}
