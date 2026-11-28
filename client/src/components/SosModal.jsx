import React, { useEffect, useState } from 'react';
import {
  AlertTriangle, X, HeartPulse, ShieldAlert, Accessibility, Compass,
  MapPin, Navigation, PhoneCall, CheckCircle2, LocateFixed, Crosshair
} from 'lucide-react';

const SOS_SPOTS = [
  { id: 't1a', label: 'Terminal 1 · Concourse A (Lvl 2)', terminal: '1', level: '2', lat: 50.0479, lng: 8.5668 },
  { id: 't1b', label: 'Terminal 1 · Hall B / Check-In (Lvl 2)', terminal: '1', level: '2', lat: 50.0507, lng: 8.5718 },
  { id: 't1c', label: 'Terminal 1 · Concourse C (Lvl 2)', terminal: '1', level: '2', lat: 50.0504, lng: 8.5762 },
  { id: 't1z', label: 'Terminal 1 · Non-Schengen Pier Z (Lvl 3)', terminal: '1', level: '3', lat: 50.0473, lng: 8.5642 },
  { id: 't1arr', label: 'Terminal 1 · Baggage Claim / Arrivals (Lvl 1)', terminal: '1', level: '1', lat: 50.0507, lng: 8.5719 },
  { id: 't1trn', label: 'T1 Regional / Fernbahnhof Train Station (U1)', terminal: '1', level: 'U1', lat: 50.0512, lng: 8.5715 },
  { id: 't3j', label: 'Terminal 3 · Pier J / Check-In (Lvl 3)', terminal: '3', level: '3', lat: 50.0293, lng: 8.5812 },
  { id: 't3h', label: 'Terminal 3 · Pier H (Lvl 2)', terminal: '3', level: '2', lat: 50.0322, lng: 8.5798 },
  { id: 't3arr', label: 'Terminal 3 · Arrivals Belts 71–78 (Lvl 1)', terminal: '3', level: '1', lat: 50.0291, lng: 8.5815 }
];

const HELP_TYPES = [
  { id: 'medical', label: 'Medical / First Aid', sub: 'Doctors, AED, Pharmacy (112)', icon: HeartPulse, phone: '+49 69 690-66767' },
  { id: 'police', label: 'Police / Security', sub: 'Federal Police / Lost Child (110)', icon: ShieldAlert, phone: '+49 69 690-78578' },
  { id: 'mobility', label: 'Mobility / Wheelchair', sub: 'FraCareServices PRM Assistance', icon: Accessibility, phone: '+49 69 690-71500' },
  { id: 'passport', label: 'Urgent Flight / Passport', sub: 'InfoGate & Short Transfer Rescue', icon: Compass, phone: '+49 69 690-0' }
];

export default function SosModal({
  open,
  initialLocation,
  onClose,
  onStartMapPick,
  onShowRescueRoute
}) {
  const [chosenSpot, setChosenSpot] = useState(SOS_SPOTS[1]);
  const [helpType, setHelpType] = useState('medical');
  const [note, setNote] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [nearestData, setNearestData] = useState(null);
  const [loadingNearest, setLoadingNearest] = useState(false);
  const [dispatchResult, setDispatchResult] = useState(null);
  const [dispatching, setDispatching] = useState(false);

  useEffect(() => {
    if (initialLocation?.lat && initialLocation?.lng) {
      setChosenSpot({
        id: 'custom',
        label: initialLocation.label || `Selected Spot · Terminal ${initialLocation.terminal || '1'}`,
        terminal: initialLocation.terminal || (initialLocation.lat < 50.039 ? '3' : '1'),
        level: String(initialLocation.level || '2'),
        lat: initialLocation.lat,
        lng: initialLocation.lng
      });
    }
  }, [initialLocation]);

  useEffect(() => {
    if (!open || !chosenSpot) return;
    let cancelled = false;
    async function loadNearest() {
      setLoadingNearest(true);
      try {
        const res = await fetch('/api/fra/sos/nearest', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            lat: chosenSpot.lat,
            lng: chosenSpot.lng,
            level: chosenSpot.level,
            helpType
          })
        });
        const data = await res.json();
        if (!cancelled) setNearestData(data);
      } catch {
      } finally {
        if (!cancelled) setLoadingNearest(false);
      }
    }
    loadNearest();
    return () => {
      cancelled = true;
    };
  }, [open, chosenSpot, helpType]);

  if (!open) return null;

  const activeHelpMeta = HELP_TYPES.find(h => h.id === helpType) || HELP_TYPES[0];
  const topCandidate = nearestData?.candidates?.[0];

  const handleDispatch = async () => {
    setDispatching(true);
    try {
      const res = await fetch('/api/fra/sos/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          locationLabel: chosenSpot.label,
          terminal: chosenSpot.terminal,
          level: chosenSpot.level,
          lat: chosenSpot.lat,
          lng: chosenSpot.lng,
          helpType,
          note,
          contactPhone
        })
      });
      const data = await res.json();
      setDispatchResult(data.dispatch);
    } finally {
      setDispatching(false);
    }
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(pos => {
      const { latitude, longitude } = pos.coords;
      const inFra = latitude > 50.01 && latitude < 50.07 && longitude > 8.51 && longitude < 8.63;
      if (inFra) {
        const t = latitude < 50.039 ? '3' : '1';
        setChosenSpot({
          id: 'gps',
          label: `Live GPS Coordinates · Terminal ${t}`,
          terminal: t,
          level: '2',
          lat: latitude,
          lng: longitude
        });
      }
    });
  };

  return (
    <div className="fixed inset-0 z-[100] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="bg-white rounded-3xl shadow-2xl border border-red-200 w-full max-w-3xl overflow-hidden my-auto">
        {/* Urgent Header */}
        <div className="bg-gradient-to-r from-red-700 via-red-600 to-rose-600 text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-white/20 flex items-center justify-center">
              <AlertTriangle className="w-6 h-6 text-amber-300" />
            </div>
            <div>
              <h2 className="font-display text-lg sm:text-xl font-extrabold tracking-tight">Frankfurt Airport SOS &amp; Immediate Help</h2>
              <p className="text-xs text-red-100">Choose where you are inside FRA to locate nearest responders or send a dispatch beacon</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-white/15 hover:bg-white/25 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          {/* Emergency Direct Call Bar */}
          <div className="bg-red-50 border border-red-200 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-red-900">
              <strong>Life-threatening emergency?</strong> Dial European Emergency <span className="font-mono-code font-bold">112</span> or FRA Medical <span className="font-mono-code font-bold">+49 69 690-66767</span>
            </div>
            <a
              href={`tel:${activeHelpMeta.phone.replace(/\s+/g, '')}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold shadow-sm"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              Call {activeHelpMeta.phone}
            </a>
          </div>

          {/* Step 1: Choose Where You Are */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                1. Where are you right now?
              </label>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleUseGps}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <LocateFixed className="w-3.5 h-3.5 text-blue-600" />
                  Use GPS
                </button>
                <button
                  onClick={onStartMapPick}
                  className="px-3 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  Pick My Exact Spot on Map
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {SOS_SPOTS.map(s => {
                const active = chosenSpot?.id === s.id;
                return (
                  <button
                    key={s.id}
                    onClick={() => {
                      setChosenSpot(s);
                      setDispatchResult(null);
                    }}
                    className={`p-2.5 rounded-xl text-left border text-xs transition cursor-pointer ${
                      active
                        ? 'bg-red-600 text-white border-red-600 shadow-md'
                        : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200'
                    }`}
                  >
                    <div className="font-bold leading-snug">{s.label}</div>
                    <div className={`text-[10px] mt-0.5 ${active ? 'text-red-100' : 'text-slate-500'}`}>
                      Terminal {s.terminal} · Level {s.level}
                    </div>
                  </button>
                );
              })}
            </div>

            {chosenSpot?.id === 'custom' || chosenSpot?.id === 'gps' ? (
              <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-300 text-xs font-semibold text-amber-950 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-red-600 shrink-0" />
                <span>Selected Spot: <strong>{chosenSpot.label}</strong> ({chosenSpot.lat.toFixed(5)}, {chosenSpot.lng.toFixed(5)})</span>
              </div>
            ) : null}
          </div>

          {/* Step 2: Help Type */}
          <div className="space-y-2.5">
            <label className="text-xs font-extrabold uppercase tracking-wider text-slate-700 block">
              2. What help do you need?
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {HELP_TYPES.map(ht => {
                const Icon = ht.icon;
                const active = helpType === ht.id;
                return (
                  <button
                    key={ht.id}
                    onClick={() => {
                      setHelpType(ht.id);
                      setDispatchResult(null);
                    }}
                    className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                      active
                        ? 'bg-[#00001d] text-white border-[#00001d] shadow-md'
                        : 'bg-white hover:bg-slate-50 text-slate-800 border-slate-200'
                    }`}
                  >
                    <Icon className={`w-5 h-5 mb-1.5 ${active ? 'text-amber-300' : 'text-red-600'}`} />
                    <div className="text-xs font-bold leading-tight">{ht.label}</div>
                    <div className={`text-[10px] mt-0.5 ${active ? 'text-slate-300' : 'text-slate-500'}`}>{ht.sub}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Nearest Help Station Result + Map Rescue Route */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Nearest Help From Your Location
              </div>
              {loadingNearest && <span className="text-xs text-blue-600 animate-pulse">Locating closest station...</span>}
            </div>

            {topCandidate && (
              <div className="bg-white rounded-xl border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-3 shadow-sm">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full mb-1">
                    Closest Responder Station · {topCandidate.distanceMeters} m away
                  </div>
                  <div className="font-display font-bold text-sm text-slate-900">{topCandidate.name}</div>
                  <div className="text-xs text-slate-500">
                    Terminal {topCandidate.terminal} · Pier {topCandidate.pier || 'Main'} · Level {topCandidate.level} ({topCandidate.catName})
                  </div>
                </div>
                <button
                  onClick={() => {
                    onShowRescueRoute?.({
                      origin: chosenSpot,
                      target: topCandidate,
                      route: nearestData?.route ? { ...nearestData.route, isSos: true } : null
                    });
                    onClose();
                  }}
                  className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow cursor-pointer"
                >
                  <Navigation className="w-4 h-4" />
                  Show Rescue Route on Map
                </button>
              </div>
            )}

            {nearestData?.candidates?.length > 1 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {nearestData.candidates.slice(1, 3).map(c => (
                  <button
                    key={c.id}
                    onClick={() => {
                      onShowRescueRoute?.({ origin: chosenSpot, target: c, route: null });
                      onClose();
                    }}
                    className="p-2.5 rounded-xl bg-white hover:bg-red-50 border border-slate-200 text-left text-xs transition cursor-pointer flex items-center justify-between"
                  >
                    <div className="truncate">
                      <div className="font-semibold text-slate-800 truncate">{c.name}</div>
                      <div className="text-[10px] text-slate-500">T{c.terminal} · Lvl {c.level} · {c.distanceMeters} m</div>
                    </div>
                    <span className="text-[11px] font-bold text-red-600 ml-2 shrink-0">Route →</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Optional Note + Dispatch Beacon */}
          {!dispatchResult ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={contactPhone}
                  onChange={e => setContactPhone(e.target.value)}
                  placeholder="Optional phone / seat / gate detail..."
                  className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs outline-none focus:border-red-500"
                />
                <input
                  type="text"
                  value={note}
                  onChange={e => setNote(e.target.value)}
                  placeholder="Describe what you need (optional)..."
                  className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs outline-none focus:border-red-500"
                />
              </div>
              <button
                onClick={handleDispatch}
                disabled={dispatching}
                className="w-full py-3 rounded-xl bg-[#00001d] hover:bg-slate-800 text-white font-bold text-sm transition cursor-pointer flex items-center justify-center gap-2"
              >
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                {dispatching ? 'Transmitting SOS Coordinates...' : 'Send Help Beacon to FRA Operations Desk'}
              </button>
            </div>
          ) : (
            <div className="bg-emerald-50 border border-emerald-300 rounded-2xl p-4 flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
              <div className="text-xs sm:text-sm text-emerald-950 space-y-1">
                <div className="font-bold">
                  SOS Beacon Dispatched · Reference <span className="font-mono-code">{dispatchResult.id}</span>
                </div>
                <p className="text-emerald-800">
                  Location shared: <strong>{dispatchResult.locationLabel}</strong> (Terminal {dispatchResult.terminal}, Level {dispatchResult.level}). Closest FRA {activeHelpMeta.label} response team notified (ETA 3–5 minutes).
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
