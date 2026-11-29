import { useEffect, useState } from 'react';
import { CircleMarker, MapContainer, Popup, TileLayer, useMap } from 'react-leaflet';
import { severityLabel, severityLevel } from '../services/api.js';

const severityColors = {
  1: '#22c55e',
  2: '#84cc16',
  3: '#eab308',
  4: '#f97316',
  5: '#ef4444',
};

function MapFlyTo({ complaint, enabled }) {
  const map = useMap();
  useEffect(() => {
    if (enabled && complaint?.latitude != null && complaint?.longitude != null) {
      map.flyTo([Number(complaint.latitude), Number(complaint.longitude)], 15, { duration: 1.1 });
    }
  }, [complaint, enabled, map]);
  return null;
}

function MapInteractionGate({ enabled }) {
  const map = useMap();
  useEffect(() => {
    const handlers = [map.dragging, map.touchZoom, map.doubleClickZoom, map.boxZoom, map.keyboard];
    handlers.forEach((handler) => enabled ? handler.enable() : handler.disable());
    enabled ? map.scrollWheelZoom.enable() : map.scrollWheelZoom.disable();
  }, [enabled, map]);
  return null;
}

export default function ComplaintMap({ complaints, selectedComplaint }) {
  const [mapEnabled, setMapEnabled] = useState(false);
  return (
    <div className="relative h-[520px] overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-sm lg:sticky lg:top-[88px] lg:h-[calc(100vh-112px)]">
      <MapContainer center={[23.2599, 77.4126]} zoom={12} scrollWheelZoom={false} className="h-full w-full">
        <MapInteractionGate enabled={mapEnabled} />
        <TileLayer attribution="&copy; OpenStreetMap" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <MapFlyTo complaint={selectedComplaint} enabled={mapEnabled} />
        {complaints.map((complaint) => {
          const severity = severityLevel(complaint.severity);
          const displaySeverity = severityLabel(complaint.severity);
          const isSelected = selectedComplaint?.id === complaint.id;
          return (
            <CircleMarker
              key={complaint.id}
              center={[Number(complaint.latitude), Number(complaint.longitude)]}
              radius={isSelected ? 11 : 7 + severity}
              pathOptions={{
                color: isSelected ? '#0f172a' : '#ffffff',
                weight: isSelected ? 4 : 2,
                fillColor: severityColors[severity],
                fillOpacity: 0.95,
              }}
            >
              <Popup>
                <div className="w-[210px]">
                  {complaint.image_url && <img src={complaint.image_url} alt="" className="mb-2 h-24 w-full rounded-lg object-cover" />}
                  <strong className="text-xs text-slate-900">{complaint.category.replaceAll('_', ' ')}</strong>
                  <p className="mt-1 text-[11px] leading-4 text-slate-600">{complaint.description}</p>
                  <div className="mt-2 flex flex-wrap gap-1 text-[9px] font-bold">
                    <span className="rounded bg-slate-100 px-2 py-1">{displaySeverity} ({severity}/5)</span>
                    <span className="rounded bg-indigo-50 px-2 py-1 text-indigo-700">{complaint.priority_score}/100</span>
                    {complaint.duplicate_count > 0 && <span className="rounded bg-amber-50 px-2 py-1 text-amber-700">+{complaint.duplicate_count} reports</span>}
                  </div>
                  <span className="mt-2 inline-block rounded-full bg-slate-900 px-2 py-1 text-[9px] text-white">{complaint.status}</span>
                </div>
              </Popup>
            </CircleMarker>
          );
        })}
      </MapContainer>
      {!mapEnabled && (
        <button
          type="button"
          onClick={() => setMapEnabled(true)}
          className="absolute inset-0 z-[450] grid place-items-center bg-slate-950/10"
          aria-label="Click to enable map movement"
        >
          <span className="border border-slate-200 bg-white/95 px-4 py-3 text-xs font-bold text-slate-700 shadow-lg">
            Click map to enable movement
          </span>
        </button>
      )}
      <div className="absolute bottom-4 left-4 z-[500] flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white/95 px-3 py-2 shadow-lg backdrop-blur">
        {[1, 2, 3, 4, 5].map((level) => (
          <span key={level} className="flex items-center gap-1 text-[9px] font-bold text-slate-600">
            <i className="h-2.5 w-2.5 rounded-full" style={{ background: severityColors[level] }} />S{level}
          </span>
        ))}
      </div>
    </div>
  );
}
