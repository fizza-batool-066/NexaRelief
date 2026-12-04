import { MapContainer, TileLayer, CircleMarker, Polyline, Popup, Tooltip } from 'react-leaflet'

const COLORS = {
  camp: '#2E7D32',
  depot: '#556B2F',
  restricted: '#D97706',
  closure: '#DC2626',
  vehicle: '#15803D',
}

export default function MapView({ map }) {
  if (!map?.center) return null
  return (
    <div className="relative isolate z-0 h-[360px] w-full overflow-hidden rounded-2xl border border-[#C8E6C9] shadow-card">
      <MapContainer center={map.center} zoom={13} scrollWheelZoom={false} style={{ height: '100%', width: '100%' }}>
        <TileLayer
          attribution='&copy; OpenStreetMap contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {(map.routes || []).map((route) => (
          <Polyline
            key={route.name}
            positions={route.positions}
            pathOptions={{ color: route.color, weight: 4, dashArray: route.dash ? '8 8' : null, opacity: 0.9 }}
          />
        ))}
        {(map.markers || []).map((marker) => (
          <CircleMarker
            key={`${marker.kind}-${marker.name}`}
            center={marker.position}
            radius={marker.kind === 'vehicle' ? 7 : 9}
            pathOptions={{ color: COLORS[marker.kind] || '#2E7D32', fillColor: COLORS[marker.kind] || '#2E7D32', fillOpacity: 0.9, weight: 2 }}
          >
            <Tooltip direction="top">{marker.name}</Tooltip>
            <Popup>
              <strong>{marker.name}</strong>
              {marker.detail ? <div>{marker.detail}</div> : null}
            </Popup>
          </CircleMarker>
        ))}
      </MapContainer>
    </div>
  )
}
