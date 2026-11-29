import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import maplibregl from 'maplibre-gl';
import {
  Plane, RefreshCw, Radio, Compass, Gauge, ArrowUpDown,
  MapPin, CheckCircle2, AlertTriangle, Navigation
} from 'lucide-react';

const RADAR_STYLE_URL =
  'https://tilesservices.webservices.infsoft.com/api/mapstyle/style/4d41deff-8cf8-4824-859e-d7bf8a70566a?lcid=&style=Production';

export default function LiveSkyRadar({
  planes = [],
  radarMeta = {},
  loading = false,
  autoRefresh = true,
  onToggleAutoRefresh,
  onRefresh,
  onLocateGate,
  pois = []
}) {
  const { t } = useTranslation();
  const mapElRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);
  const [selectedHex, setSelectedHex] = useState(null);
  const [phaseFilter, setPhaseFilter] = useState('all');

  const filteredPlanes = planes.filter(p => (phaseFilter === 'all' ? true : p.phaseTone === phaseFilter));
  const selectedPlane =
    filteredPlanes.find(p => p.hex === selectedHex) ||
    planes.find(p => p.hex === selectedHex) ||
    filteredPlanes[0] ||
    null;

  useEffect(() => {
    if (!mapElRef.current || mapRef.current) return;
    const map = new maplibregl.Map({
      container: mapElRef.current,
      style: RADAR_STYLE_URL,
      center: [8.5622, 50.0379],
      zoom: 9.2,
      minZoom: 7.5,
      maxZoom: 15.5,
      attributionControl: false
    });
    map.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'bottom-right');
    mapRef.current = map;
    return () => {
      markersRef.current.forEach(m => m.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach(m => m.remove());
    markersRef.current = [];

    // Frankfurt Airport Center Beacon
    const fraPin = document.createElement('div');
    fraPin.innerHTML =
      '<div class="px-2 py-0.5 rounded-full bg-[#081f5c] text-[#eab758] text-[10px] font-extrabold border border-white shadow-md whitespace-nowrap">EDDF · FRA</div>';
    markersRef.current.push(
      new maplibregl.Marker({ element: fraPin, anchor: 'center' })
        .setLngLat([8.5622, 50.0379])
        .addTo(map)
    );

    for (const p of filteredPlanes) {
      const isSelected = selectedPlane?.hex === p.hex;
      const color =
        p.phaseTone === 'approach'
          ? '#059669'
          : p.phaseTone === 'climb'
          ? '#2563eb'
          : p.phaseTone === 'ground'
          ? '#d97706'
          : '#475569';

      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'group relative flex flex-col items-center cursor-pointer focus:outline-none';
      el.innerHTML = `
        <div style="transform: rotate(${p.track || 0}deg);" class="transition-transform ${isSelected ? 'scale-125' : 'group-hover:scale-110'}">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="${isSelected ? '#e0a842' : color}" stroke="#ffffff" stroke-width="1.4">
            <path d="M12 2L14.3 9.2L21 12.6V14.8L14.3 13.1L14.1 18.4L16.8 20.4V22L12 20.8L7.2 22V20.4L9.9 18.4L9.7 13.1L3 14.8V12.6L9.7 9.2L12 2Z" />
          </svg>
        </div>
        <span class="mt-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold shadow-sm border whitespace-nowrap ${
          isSelected
            ? 'bg-[#081f5c] text-[#eab758] border-[#eab758]'
            : 'bg-white/95 text-slate-900 border-slate-300'
        }">
          ${p.fraFlight?.flightNumber || p.callsign} · ${p.isGround ? 'GND' : `${Math.round(p.altitudeFt / 100) * 100}ft`}
        </span>
      `;
      el.addEventListener('click', e => {
        e.stopPropagation();
        setSelectedHex(p.hex);
        map.flyTo({ center: [p.lng, p.lat], zoom: Math.max(map.getZoom(), 10.5), duration: 600 });
      });

      const marker = new maplibregl.Marker({ element: el, anchor: 'center' })
        .setLngLat([p.lng, p.lat])
        .addTo(map);
      markersRef.current.push(marker);
    }
  }, [filteredPlanes, selectedPlane]);

  const phaseBadgeClass = tone => {
    if (tone === 'approach') return 'bg-emerald-100 text-emerald-800';
    if (tone === 'climb') return 'bg-blue-100 text-blue-800';
    if (tone === 'ground') return 'bg-amber-100 text-amber-800';
    return 'bg-slate-100 text-slate-700';
  };

  return (
    <div className="space-y-4">
      {/* Radar Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-2xl p-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
            <Radio className="w-3.5 h-3.5 animate-pulse" />
            {radarMeta.source || t('radar.adsbLive')} · {t('radar.aircraftWithin', { count: planes.length })}
          </span>
          <div className="flex flex-wrap gap-1">
            {[
              { id: 'all', label: t('radar.allPlanes') },
              { id: 'approach', label: t('radar.approachingFra') },
              { id: 'climb', label: t('radar.climbing') },
              { id: 'ground', label: t('radar.onGround') },
              { id: 'cruise', label: t('radar.cruising') }
            ].map(f => (
              <button
                key={f.id}
                onClick={() => setPhaseFilter(f.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition ${
                  phaseFilter === f.id
                    ? 'bg-[#081f5c] text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={e => onToggleAutoRefresh?.(e.target.checked)}
              className="rounded accent-blue-600"
            />
            <span>{t('radar.auto15s')}</span>
          </label>
          <button
            onClick={onRefresh}
            disabled={loading}
            className="px-3 py-1.5 rounded-xl bg-[#1d4078] hover:bg-[#081f5c] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{t('radar.scanSky')}</span>
          </button>
        </div>
      </div>

      {/* Map + Live Plane List Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Interactive Map */}
        <div className="lg:col-span-7 relative h-[480px] rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
          <div ref={mapElRef} className="w-full h-full" />

          {/* Selected Aircraft Telemetry Card Overlay */}
          {selectedPlane && (
            <div className="absolute bottom-3 left-3 z-20 w-[310px] max-w-[calc(100%-24px)] bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200 shadow-xl p-3.5 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-display font-extrabold text-base text-slate-900">
                      {selectedPlane.fraFlight?.flightNumber || selectedPlane.callsign}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${phaseBadgeClass(selectedPlane.phaseTone)}`}>
                      {selectedPlane.phase}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {t('radar.callsign')} {selectedPlane.callsign} · {selectedPlane.aircraftType}
                    {selectedPlane.registration ? ` · ${t('radar.reg')} ${selectedPlane.registration}` : ''}
                  </div>
                </div>
                <button
                  onClick={() => mapRef.current?.flyTo({ center: [8.5622, 50.0379], zoom: 9.2 })}
                  className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[10px] font-bold text-slate-700 cursor-pointer"
                >
                  {t('radar.resetZoom')}
                </button>
              </div>

              {selectedPlane.aircraftDesc && (
                <div className="text-[11px] font-semibold text-blue-700">{selectedPlane.aircraftDesc}</div>
              )}

              <div className="grid grid-cols-4 gap-1.5 text-center">
                <div className="p-1.5 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="text-[9px] uppercase font-bold text-slate-400">Alt</div>
                  <div className="text-xs font-extrabold text-slate-900">
                    {selectedPlane.isGround ? 'GND' : `${selectedPlane.altitudeFt.toLocaleString()}ft`}
                  </div>
                </div>
                <div className="p-1.5 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="text-[9px] uppercase font-bold text-slate-400">Speed</div>
                  <div className="text-xs font-extrabold text-slate-900">{selectedPlane.speedKts} kts</div>
                </div>
                <div className="p-1.5 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="text-[9px] uppercase font-bold text-slate-400">V/S</div>
                  <div className="text-xs font-extrabold text-slate-900">{selectedPlane.verticalRateFpm}</div>
                </div>
                <div className="p-1.5 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="text-[9px] uppercase font-bold text-slate-400">Dist</div>
                  <div className="text-xs font-extrabold text-slate-900">{selectedPlane.distKm} km</div>
                </div>
              </div>

              {selectedPlane.fraFlight && (
                <div className="p-2.5 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-bold text-blue-900 truncate">
                      {selectedPlane.fraFlight.airline} · {selectedPlane.fraFlight.city}
                    </div>
                    <div className="text-[11px] text-blue-700">
                      T{selectedPlane.fraFlight.terminal} Gate {selectedPlane.fraFlight.gate} ·{' '}
                      {selectedPlane.fraFlight.punctualityLabel}
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      const g = `gate ${selectedPlane.fraFlight.gate}`.toLowerCase();
                      const poi =
                        pois.find(x => x.name.toLowerCase() === g) ||
                        pois.find(x => String(x.terminal) === String(selectedPlane.fraFlight.terminal));
                      if (poi) onLocateGate?.(poi);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[#081f5c] text-white text-[11px] font-bold shrink-0 cursor-pointer"
                  >
                    {t('tickets.gateMap')}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Live Aircraft List */}
        <div className="lg:col-span-5 bg-slate-50 rounded-2xl border border-slate-200 p-3 h-[480px] overflow-y-auto space-y-2">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 px-1 flex items-center justify-between">
            <span>{t('radar.liveAircraftRadar', { count: filteredPlanes.length })}</span>
            <span>{t('radar.updated')} {radarMeta.updatedAt ? new Date(radarMeta.updatedAt).toLocaleTimeString() : t('flightBoard.live')}</span>
          </div>

          {filteredPlanes.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              {t('radar.noAircraftMatch')}
            </div>
          ) : (
            filteredPlanes.map(p => {
              const active = selectedPlane?.hex === p.hex;
              return (
                <button
                  key={p.hex}
                  onClick={() => {
                    setSelectedHex(p.hex);
                    mapRef.current?.flyTo({ center: [p.lng, p.lat], zoom: 10.8, duration: 600 });
                  }}
                  className={`w-full text-left p-3 rounded-xl border transition cursor-pointer flex items-center justify-between gap-3 ${
                    active
                      ? 'bg-blue-50 border-blue-400 shadow-sm'
                      : 'bg-white border-slate-200 hover:border-blue-300'
                  }`}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <Plane className="w-3.5 h-3.5 text-blue-600 shrink-0" style={{ transform: `rotate(${p.track - 45}deg)` }} />
                      <span className="font-bold text-xs sm:text-sm text-slate-900 truncate">
                        {p.fraFlight?.flightNumber || p.callsign}
                      </span>
                      <span className="text-[11px] font-mono-code text-slate-500">{p.aircraftType}</span>
                      {p.registration && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-mono-code">
                          {p.registration}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-600 truncate">
                      {p.fraFlight
                        ? `${p.fraFlight.direction === 'arr' ? t('radar.from') : t('radar.to')} ${p.fraFlight.city} · T${p.fraFlight.terminal} ${t('flightBoard.gate')} ${p.fraFlight.gate}`
                        : `${p.aircraftDesc || t('radar.liveRadarTrack')} · ${p.distKm} km ${t('radar.fromFra')}`}
                    </div>
                  </div>

                  <div className="text-right shrink-0 space-y-0.5">
                    <div className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-block ${phaseBadgeClass(p.phaseTone)}`}>
                      {p.phase}
                    </div>
                    <div className="text-[11px] font-mono-code text-slate-600">
                      {p.isGround ? 'GND' : `${p.altitudeFt.toLocaleString()} ft`} · {p.speedKts} kt
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
