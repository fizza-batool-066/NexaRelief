import { Glass, StatusPill } from './ui'
import MapView from './MapView'

export default function TransportPanel({ plan }) {
  const transport = plan?.transport || {}
  const roadStatus = plan?.extraction?.road_status
  return (
    <div className="grid gap-4">
      <Glass className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#556B2F]">Transport &amp; Logistics</p>
          <h3 className="mt-0.5 text-lg font-bold text-[#374151]">
            Road status: {roadStatus ? roadStatus.toUpperCase() : 'Information unavailable'}
          </h3>
        </div>
        <StatusPill
          ok={true}
          label={(transport.restrictions || []).length ? '✓ Pickup Reroute Valid' : '✓ Routes Valid'}
        />
      </Glass>

      <MapView map={transport.map} />

      <div className="flex flex-wrap gap-4 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-xs font-medium text-[#374151]">
        <Legend color="bg-[#2E7D32]" label="Camps / Active Vehicles" />
        <Legend color="bg-[#556B2F]" label="Staging Depot" />
        <Legend color="bg-red-600" label="Closed Road" />
        <Legend color="bg-amber-500" label="Pickup Route" />
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        {(transport.vehicles || []).map((vehicle) => (
          <Glass key={vehicle.name}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold text-[#374151]">{vehicle.name}</h3>
                <p className="text-sm text-[#6B7280]">
                  {vehicle.capacity_kg ? `${vehicle.capacity_kg} kg capacity` : 'Support / light access vehicle'}
                </p>
              </div>
              <StatusPill ok={vehicle.status !== 'Blocked'} label={vehicle.status} />
            </div>
            <p className="mt-3 text-sm font-medium text-[#374151]">{vehicle.assignment}</p>
            {vehicle.load_kg ? <p className="mt-1 text-xs text-[#6B7280]">Planned load: {vehicle.load_kg} kg</p> : null}
          </Glass>
        ))}
        {!(transport.vehicles || []).length && (
          <Glass>
            <p className="text-sm text-[#6B7280]">No specific vehicle fleet listed (road status: {roadStatus || 'Information unavailable'}).</p>
          </Glass>
        )}
      </div>

      {(transport.restrictions || []).map((item) => (
        <Glass key={item.place} className="border-amber-200 bg-amber-50/60">
          <p className="text-sm font-semibold text-amber-900">{item.place}</p>
          <p className="mt-1 text-sm text-[#374151]">{item.detail}. Heavy trucks restricted — Pickup selected.</p>
          <p className="mt-2 text-xs text-[#6B7280]">Source: {item.source}</p>
        </Glass>
      ))}
    </div>
  )
}

function Legend({ color, label }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className={`h-2.5 w-2.5 rounded-full ${color}`} />
      {label}
    </span>
  )
}
