import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle, X, HeartPulse, Shield, Accessibility, Compass,
  Navigation, PhoneCall, CheckCircle2, LocateFixed, Crosshair, ArrowRight
} from 'lucide-react';

const SOS_SPOT_IDS = ['t1a', 't1b', 't1c', 't1z', 't1arr', 't1rail', 't3j', 't3h', 't3g'];
const SOS_SPOT_META = {
  t1a: { terminal: '1', level: '2', lat: 50.0479, lng: 8.5668 },
  t1b: { terminal: '1', level: '2', lat: 50.0507, lng: 8.5718 },
  t1c: { terminal: '1', level: '2', lat: 50.0504, lng: 8.5762 },
  t1z: { terminal: '1', level: '3', lat: 50.0481, lng: 8.5669 },
  t1arr: { terminal: '1', level: '1', lat: 50.0503, lng: 8.5715 },
  t1rail: { terminal: '1', level: 'U1', lat: 50.0512, lng: 8.5715 },
  t3j: { terminal: '3', level: '3', lat: 50.0292, lng: 8.5815 },
  t3h: { terminal: '3', level: '2', lat: 50.0289, lng: 8.5784 },
  t3g: { terminal: '3', level: '2', lat: 50.0287, lng: 8.5754 }
};

const HELP_TYPE_IDS = ['medical', 'police', 'mobility', 'passport'];
const HELP_TYPE_META = {
  medical: { icon: HeartPulse, phone: '+49 69 690-66767' },
  police: { icon: Shield, phone: '110' },
  mobility: { icon: Accessibility, phone: '+49 69 690-0' },
  passport: { icon: Compass, phone: '+49 69 690-0' }
};

export default function SosModal({
  open,
  initialLocation,
  onClose,
  onStartMapPick,
  onShowRescueRoute
}) {
  const { t } = useTranslation();
  const SOS_SPOTS = SOS_SPOT_IDS.map(id => ({ id, label: t(`sos.spots.${id}`), ...SOS_SPOT_META[id] }));
  const HELP_TYPES = HELP_TYPE_IDS.map(id => ({
    id,
    label: t(`sos.helpTypes.${id}.label`),
    sub: t(`sos.helpTypes.${id}.sub`),
    ...HELP_TYPE_META[id]
  }));
  const [chosenSpot, setChosenSpot] = useState(SOS_SPOTS[1]);
  const [helpType, setHelpType] = useState('medical');
  const [note, setNote] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [nearestData, setNearestData] = useState(null);
  const [loadingNearest, setLoadingNearest] = useState(false);
  const [dispatching, setDispatching] = useState(false);
  const [dispatchResult, setDispatchResult] = useState(null);

  useEffect(() => {
    if (initialLocation?.lat && initialLocation?.lng) {
      setChosenSpot({
        id: 'custom',
        label: initialLocation.label || t('sos.mapLocation', { terminal: initialLocation.terminal || '1' }),
        terminal: initialLocation.terminal || (initialLocation.lat < 50.039 ? '3' : '1'),
        level: initialLocation.level || '2',
        lat: initialLocation.lat,
        lng: initialLocation.lng
      });
    }
  }, [initialLocation]);

  useEffect(() => {
    if (!open || !chosenSpot) return;
    let alive = true;
    setLoadingNearest(true);
    const params = new URLSearchParams({
      lat: String(chosenSpot.lat),
      lng: String(chosenSpot.lng),
      level: String(chosenSpot.level || '2'),
      type: helpType
    });
    fetch(`/api/fra/sos/nearest?${params.toString()}`)
      .then(r => r.json())
      .then(d => {
        if (alive) setNearestData(d);
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoadingNearest(false);
      });
    return () => {
      alive = false;
    };
  }, [open, chosenSpot, helpType]);

  if (!open) return null;

  const activeHelpMeta = HELP_TYPES.find(h => h.id === helpType) || HELP_TYPES[0];
  const topCandidate = nearestData?.candidates?.[0] || null;

  const handleDispatch = async () => {
    setDispatching(true);
    try {
      const res = await fetch('/api/fra/sos/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lat: chosenSpot.lat,
          lng: chosenSpot.lng,
          terminal: chosenSpot.terminal,
          level: chosenSpot.level,
          locationLabel: chosenSpot.label,
          helpType,
          note,
          contactPhone
        })
      });
      const data = await res.json();
      setDispatchResult(data.incident);
    } finally {
      setDispatching(false);
    }
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(pos => {
      const { latitude, longitude } = pos.coords;
      const inFra = latitude > 50.01 && latitude < 50.07 && longitude > 8.49 && longitude < 8.63;
      if (inFra) {
        const terminalNum = latitude < 50.039 ? '3' : '1';
        setChosenSpot({
          id: 'gps',
          label: t('sos.gpsCoordinates', { terminal: terminalNum }),
          terminal: terminalNum,
          level: '2',
          lat: latitude,
          lng: longitude
        });
      }
    });
  };

  return (
    <div
      className="fixed inset-0 z-[100] bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        onClick={e => e.stopPropagation()}
        className="cf-ai-panel-open bg-[#fdfcfa] rounded-2xl shadow-2xl border border-[#dedad0] w-full max-w-2xl overflow-hidden my-auto"
      >
        {/* Clean Calm Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <div className="text-[11px] font-mono-code font-semibold uppercase tracking-wider text-[#b93838] flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>{t('sos.header')}</span>
            </div>
            <h2 className="font-display text-lg font-bold text-slate-900 mt-0.5">
              {t('sos.title')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[82vh] overflow-y-auto">
          {/* Direct Call Line */}
          <div className="pb-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-600">
              <strong className="text-slate-900">{t('sos.lifeThreatening')}</strong> {t('sos.callNow')}{' '}
              <span className="font-mono-code font-bold text-[#b93838]">112</span> {t('sos.immediately')}
            </div>
            <a
              href={`tel:${activeHelpMeta.phone.replace(/\s+/g, '')}`}
              className="px-4 py-2 rounded-lg bg-[#b93838] hover:bg-[#9c2b2b] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              {t('sos.call')} {activeHelpMeta.phone}
            </a>
          </div>

          {/* Step 1: Where are you? */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-900">
                {t('sos.step1')}
              </label>
              <div className="flex items-center gap-4 text-xs font-semibold">
                <button
                  type="button"
                  onClick={handleUseGps}
                  className="text-[#081f5c] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <LocateFixed className="w-3.5 h-3.5" />
                  {t('sos.useGps')}
                </button>
                <button
                  type="button"
                  onClick={onStartMapPick}
                  className="text-slate-600 hover:text-slate-900 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  {t('sos.pickOnMap')}
                </button>
              </div>
            </div>

            <select
              value={chosenSpot?.id || 'custom'}
              onChange={e => {
                const found = SOS_SPOTS.find(s => s.id === e.target.value);
                if (found) {
                  setChosenSpot(found);
                  setDispatchResult(null);
                }
              }}
              className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-slate-200 focus:border-[#081f5c] text-sm text-slate-900 outline-none"
            >
              {!SOS_SPOTS.some(s => s.id === chosenSpot?.id) && chosenSpot && (
                <option value={chosenSpot.id}>{chosenSpot.label}</option>
              )}
              {SOS_SPOTS.map(s => (
                <option key={s.id} value={s.id}>{s.label}</option>
              ))}
            </select>
          </div>

          {/* Step 2: What help do you need? */}
          <div className="space-y-2.5">
            <label className="text-xs font-semibold text-slate-900 block">
              {t('sos.step2')}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {HELP_TYPES.map(h => {
                const Icon = h.icon;
                const active = helpType === h.id;
                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => {
                      setHelpType(h.id);
                      setDispatchResult(null);
                    }}
                    className={`p-3.5 rounded-xl border text-left flex items-start gap-3 transition cursor-pointer ${
                      active
                        ? 'bg-white border-[#081f5c] ring-1 ring-[#081f5c]'
                        : 'bg-white border-slate-200 hover:border-slate-300 opacity-85 hover:opacity-100'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${active ? 'text-[#b93838]' : 'text-slate-500'}`} />
                    <div>
                      <div className="font-semibold text-xs text-slate-900">{h.label}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{h.sub}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Closest Responder Result */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
            {loadingNearest ? (
              <div className="text-xs text-slate-500">{t('sos.findingDesk')}</div>
            ) : topCandidate ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-[10px] font-mono-code uppercase tracking-wider text-emerald-700">
                    {t('sos.closestDesk')}
                  </div>
                  <div className="font-display font-bold text-sm text-slate-900 mt-0.5">
                    {topCandidate.name}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {t('cabinet.terminalLabel')} {topCandidate.terminal} · {t('sos.level')} {topCandidate.level} ·{' '}
                    {nearestData?.route ? `${nearestData.route.distanceText} (${nearestData.route.durationText})` : t('sos.approxAway', { m: topCandidate.approxMeters })}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onShowRescueRoute?.({
                      origin: chosenSpot,
                      target: topCandidate,
                      route: nearestData?.route ? { ...nearestData.route, isSos: true } : null
                    });
                    onClose();
                  }}
                  className="px-4 py-2 rounded-lg bg-[#081f5c] hover:bg-[#14327a] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  {t('sos.routeOnMap')}
                </button>
              </div>
            ) : (
              <div className="text-xs text-slate-500">
                {t('sos.respondersAvailable')}
              </div>
            )}
          </div>

          {/* Step 3: Send Beacon to Operations Desk */}
          {!dispatchResult ? (
            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={contactPhone}
                  onChange={e => setContactPhone(e.target.value)}
                  placeholder={t('sos.phonePlaceholder')}
                  className="px-3.5 py-2 rounded-lg bg-white border border-slate-200 focus:border-[#081f5c] text-xs outline-none"
                />
                <input
                  type="text"
                  value={note}
                  onChange={e => setNote(e.target.value)}
                  placeholder={t('sos.notePlaceholder')}
                  className="px-3.5 py-2 rounded-lg bg-white border border-slate-200 focus:border-[#081f5c] text-xs outline-none"
                />
              </div>
              <button
                type="button"
                onClick={handleDispatch}
                disabled={dispatching}
                className="w-full py-2.5 rounded-lg bg-[#081f5c] hover:bg-[#14327a] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition"
              >
                <span>{dispatching ? t('sos.sendingLocation') : t('sos.notifyDesk')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              <div className="text-xs text-emerald-950 space-y-1">
                <div className="font-bold">
                  {t('sos.requestSent')} · {t('sos.reference')} <span className="font-mono-code">{dispatchResult.id}</span>
                </div>
                <p className="text-emerald-800">
                  {t('sos.locationShared')} <strong>{dispatchResult.locationLabel}</strong>. {t('sos.teamNotified', { team: activeHelpMeta.label })}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
