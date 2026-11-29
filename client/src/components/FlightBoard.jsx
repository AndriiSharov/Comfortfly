import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  PlaneTakeoff, PlaneLanding, Search, MapPin, Luggage, BookmarkPlus,
  Check, RefreshCw, Database, Radar, Clock, AlertTriangle, CheckCircle2,
  XCircle, Plane, X
} from 'lucide-react';
import LiveSkyRadar from './LiveSkyRadar.jsx';

export default function FlightBoard({
  flights = [],
  flightMeta = {},
  pois = [],
  savedFlightNumbers = new Set(),
  onRefreshFlights,
  onLocateGate,
  onTrackLuggage,
  onSaveFlight
}) {
  const { t } = useTranslation();
  const [boardView, setBoardView] = useState('dep'); // 'dep' | 'arr' | 'radar'
  const [terminal, setTerminal] = useState('all');
  const [stateFilter, setStateFilter] = useState('all'); // 'all' | 'delayed' | 'ontime' | 'active' | 'cancelled'
  const [planesOnly, setPlanesOnly] = useState(false);
  const [query, setQuery] = useState('');
  const [justSaved, setJustSaved] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [autoRefreshFlights, setAutoRefreshFlights] = useState(true);
  const [selectedFlight, setSelectedFlight] = useState(null);

  // Live ADS-B Radar state
  const [radarPlanes, setRadarPlanes] = useState([]);
  const [radarMeta, setRadarMeta] = useState({});
  const [radarLoading, setRadarLoading] = useState(false);
  const [autoRefreshRadar, setAutoRefreshRadar] = useState(true);

  const loadRadar = async (forceRefresh = false) => {
    setRadarLoading(true);
    try {
      const res = await fetch(`/api/fra/radar${forceRefresh ? '?refresh=1' : ''}`);
      const data = await res.json();
      setRadarPlanes(data.planes || []);
      setRadarMeta({ source: data.source, updatedAt: data.updatedAt });
    } catch {
      // ignore transient radar errors
    } finally {
      setRadarLoading(false);
    }
  };

  useEffect(() => {
    loadRadar(false);
  }, []);

  useEffect(() => {
    if (!autoRefreshRadar) return;
    const id = setInterval(() => loadRadar(true), 15000);
    return () => clearInterval(id);
  }, [autoRefreshRadar]);

  useEffect(() => {
    if (!autoRefreshFlights) return;
    const id = setInterval(() => {
      onRefreshFlights?.();
    }, 30000);
    return () => clearInterval(id);
  }, [autoRefreshFlights, onRefreshFlights]);

  const directionFlights = useMemo(() => {
    if (boardView === 'radar') return flights;
    return flights
      .filter(f => f.direction === boardView)
      .filter(f => (planesOnly ? !f.isTrain : true));
  }, [flights, boardView, planesOnly]);

  const kpiStats = useMemo(() => {
    const base = directionFlights;
    return {
      total: base.length,
      onTime: base.filter(f => f.punctuality === 'ON_TIME' || f.punctuality === 'EARLY').length,
      delayed: base.filter(f => f.punctuality === 'DELAYED' || f.punctuality === 'SLIGHT_DELAY').length,
      active: base.filter(f =>
        ['inapproach', 'onblock', 'bagclaimstarted', 'landed', 'boarding', 'departed'].includes(
          String(f.status || '').toLowerCase()
        )
      ).length,
      cancelled: base.filter(f => f.punctuality === 'CANCELLED').length
    };
  }, [directionFlights]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return directionFlights
      .filter(f => (terminal === 'all' ? true : String(f.terminal) === terminal))
      .filter(f => {
        if (stateFilter === 'delayed') return f.punctuality === 'DELAYED' || f.punctuality === 'SLIGHT_DELAY';
        if (stateFilter === 'ontime') return f.punctuality === 'ON_TIME' || f.punctuality === 'EARLY';
        if (stateFilter === 'cancelled') return f.punctuality === 'CANCELLED';
        if (stateFilter === 'active') {
          return ['inapproach', 'onblock', 'bagclaimstarted', 'landed', 'boarding', 'departed'].includes(
            String(f.status || '').toLowerCase()
          );
        }
        return true;
      })
      .filter(f => {
        if (!q) return true;
        return (
          f.flightNumber.toLowerCase().includes(q) ||
          f.city.toLowerCase().includes(q) ||
          f.airline.toLowerCase().includes(q) ||
          f.iata.toLowerCase().includes(q) ||
          (f.gate || '').toLowerCase().includes(q) ||
          (f.registration || '').toLowerCase().includes(q) ||
          (f.codeshares || []).some(cs => cs.toLowerCase().includes(q))
        );
      })
      .slice(0, 120);
  }, [directionFlights, terminal, stateFilter, query]);

  const formatTime = iso => {
    if (!iso) return '--:--';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso.slice(11, 16) || '--:--';
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  };

  const findPoiForFlight = f => {
    const gateName = `gate ${f.gate}`.toLowerCase();
    return (
      pois.find(p => p.name.toLowerCase() === gateName) ||
      pois.find(p => String(p.terminal) === String(f.terminal) && p.pier === f.concourse && p.catId === 12) ||
      pois.find(p => String(p.terminal) === String(f.terminal))
    );
  };

  const punctualityPill = f => {
    if (f.punctuality === 'CANCELLED') return 'bg-red-100 text-red-800 border border-red-200';
    if (f.punctuality === 'DELAYED') return 'bg-red-100 text-red-800 border border-red-200';
    if (f.punctuality === 'SLIGHT_DELAY') return 'bg-amber-100 text-amber-800 border border-amber-200';
    if (f.punctuality === 'EARLY') return 'bg-emerald-100 text-emerald-800 border border-emerald-200';
    return 'bg-emerald-50 text-emerald-700 border border-emerald-200';
  };

  const statusPill = f => {
    const s = String(f.status || '').toLowerCase();
    if (s.includes('cancel')) return 'bg-red-100 text-red-800';
    if (s.includes('approach')) return 'bg-sky-100 text-sky-800';
    if (s.includes('board') || s.includes('bag') || s.includes('block') || s.includes('land')) {
      return 'bg-emerald-100 text-emerald-800';
    }
    if (s.includes('train')) return 'bg-indigo-100 text-indigo-800';
    return 'bg-slate-100 text-slate-700';
  };

  return (
    <section className="max-w-7xl mx-auto px-6 py-10 space-y-6">
      {/* Open Editorial Header — Main Page Underline Style (Zero Pill-Box Clutter) */}
      <header className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono-code uppercase tracking-wider text-emerald-700">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
              <Database className="w-3 h-3" />
              <span>
                {flightMeta.source || t('flightBoard.liveDbFallback')} ·{' '}
                {flightMeta.updatedAt ? new Date(flightMeta.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : t('flightBoard.live')}
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              {t('flightBoard.heading')}
            </h1>
            <p className="text-sm text-slate-600">
              {t('flightBoard.subheading')}
            </p>
          </div>

          <div className="flex items-center gap-5 text-xs font-semibold text-slate-600">
            <label className="inline-flex items-center gap-1.5 cursor-pointer hover:text-slate-900 transition">
              <input
                type="checkbox"
                checked={autoRefreshFlights}
                onChange={e => setAutoRefreshFlights(e.target.checked)}
                className="rounded accent-[#081f5c]"
              />
              <span>{t('flightBoard.auto30s')}</span>
            </label>
            <button
              onClick={async () => {
                setRefreshing(true);
                await Promise.all([onRefreshFlights?.(), loadRadar(true)]);
                setRefreshing(false);
              }}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 text-slate-800 hover:text-[#081f5c] cursor-pointer transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>{refreshing ? t('flightBoard.refreshing') : t('flightBoard.refresh')}</span>
            </button>
          </div>
        </div>

        {/* High-Contrast Underline Tabs + Clear Status Links */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200">
          <div className="flex items-stretch gap-6">
            <button
              onClick={() => {
                setBoardView('dep');
                setStateFilter('all');
              }}
              data-active={boardView === 'dep'}
              className="cf-tab inline-flex items-center gap-1.5"
            >
              <PlaneTakeoff className="w-4 h-4" />
              {t('home.departures')}
            </button>
            <button
              onClick={() => {
                setBoardView('arr');
                setStateFilter('all');
              }}
              data-active={boardView === 'arr'}
              className="cf-tab inline-flex items-center gap-1.5"
            >
              <PlaneLanding className="w-4 h-4" />
              {t('home.arrivals')}
            </button>
            <button
              onClick={() => setBoardView('radar')}
              data-active={boardView === 'radar'}
              className="cf-tab inline-flex items-center gap-1.5"
            >
              <Radar className="w-4 h-4" />
              {t('flightBoard.skyRadar')} ({radarPlanes.length})
            </button>
          </div>

          {boardView !== 'radar' && (
            <div className="flex flex-wrap items-center gap-4 pb-2.5 text-xs">
              {[
                { id: 'all', label: t('flightBoard.all'), count: kpiStats.total, dot: 'bg-slate-500' },
                { id: 'ontime', label: t('flightBoard.onTime'), count: kpiStats.onTime, dot: 'bg-emerald-600' },
                { id: 'delayed', label: t('flightBoard.delayed'), count: kpiStats.delayed, dot: 'bg-amber-600' },
                { id: 'active', label: t('flightBoard.active'), count: kpiStats.active, dot: 'bg-[#081f5c]' },
                { id: 'cancelled', label: t('flightBoard.cancelled'), count: kpiStats.cancelled, dot: 'bg-rose-600' }
              ].map(card => {
                const selected = stateFilter === card.id;
                return (
                  <button
                    key={card.id}
                    onClick={() => setStateFilter(card.id)}
                    className={`inline-flex items-center gap-1.5 transition cursor-pointer ${
                      selected
                        ? 'text-[#081f5c] font-bold underline underline-offset-4 decoration-2 decoration-[#081f5c]'
                        : 'text-slate-600 hover:text-slate-900 font-medium'
                    }`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${card.dot}`} />
                    <span>{card.label}</span>
                    <span className="font-mono-code opacity-80">{card.count}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </header>

      {/* View 1: Live Sky Radar */}
      {boardView === 'radar' ? (
        <div key="radar" className="cf-subtab-enter">
          <LiveSkyRadar
            planes={radarPlanes}
            radarMeta={radarMeta}
            loading={radarLoading}
            autoRefresh={autoRefreshRadar}
            onToggleAutoRefresh={setAutoRefreshRadar}
            onRefresh={() => loadRadar(true)}
            onLocateGate={onLocateGate}
            pois={pois}
          />
        </div>
      ) : (
        <div key={boardView} className="cf-subtab-enter space-y-4">
          {/* Clean Search & Flat Underline Terminal Switch */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="relative flex-1 max-w-2xl">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder={t('flightBoard.searchPlaceholder')}
                className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-white border border-slate-200 focus:border-[#081f5c] text-sm outline-none"
              />
            </div>
            <div className="flex flex-wrap items-center gap-5 text-xs font-semibold">
              {['all', '1', '3'].map(tm => (
                <button
                  key={tm}
                  onClick={() => setTerminal(tm)}
                  className={`pb-1 border-b-2 transition cursor-pointer ${
                    terminal === tm
                      ? 'border-[#081f5c] text-[#081f5c]'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {tm === 'all' ? t('flightBoard.allTerminals') : t('flightBoard.terminalN', { n: tm })}
                </button>
              ))}
              <button
                onClick={() => setPlanesOnly(v => !v)}
                className={`pb-1 border-b-2 transition cursor-pointer ${
                  planesOnly
                    ? 'border-[#2b6e5b] text-[#2b6e5b]'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                {planesOnly ? t('flightBoard.planesOnly') : t('flightBoard.includeAirail')}
              </button>
            </div>
          </div>

          {/* Open Clean Table */}
          <div className="overflow-x-auto bg-white rounded-xl border border-slate-200">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">{t('flightBoard.colTime')}</th>
                    <th className="py-3 px-4">{t('flightBoard.colFlight')}</th>
                    <th className="py-3 px-4">{boardView === 'dep' ? t('flightBoard.destination') : t('flightBoard.origin')}</th>
                    <th className="py-3 px-4">{t('flightBoard.colTerminalGateBag')}</th>
                    <th className="py-3 px-4">{t('flightBoard.colState')}</th>
                    <th className="py-3 px-4 text-right">{t('flightBoard.colActions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                  {filtered.map(f => {
                    const isSaved = savedFlightNumbers.has(f.flightNumber) || justSaved === f.id;
                    const liveTime = formatTime(f.actualTime || f.estimatedTime);
                    const schedTime = formatTime(f.scheduledTime);
                    return (
                      <tr
                        key={f.id}
                        onClick={() => setSelectedFlight(f)}
                        className="hover:bg-blue-50/40 transition cursor-pointer"
                      >
                        <td className="py-3 px-4 font-mono-code whitespace-nowrap">
                          {f.hasTimeChange ? (
                            <div>
                              <div className="text-[11px] line-through text-slate-400">{schedTime}</div>
                              <div
                                className={`font-extrabold ${
                                  f.delayMinutes >= 15 ? 'text-red-600' : f.delayMinutes <= -3 ? 'text-emerald-600' : 'text-amber-700'
                                }`}
                              >
                                {liveTime}
                              </div>
                            </div>
                          ) : (
                            <div className="font-bold text-slate-900">{schedTime}</div>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900">{f.flightNumber}</div>
                          <div className="text-[11px] text-slate-500">
                            {f.airline} · {f.aircraft}
                            {f.registration ? ` (${f.registration})` : ''}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900">{f.city}</div>
                          <div className="text-[11px] font-mono-code text-slate-500">{f.iata}</div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 font-bold text-xs mr-1.5">
                            T{f.terminal}
                          </span>
                          <span className="font-mono-code font-bold text-blue-700">
                            {f.gate ? `${t('flightBoard.gate')} ${f.gate}` : `${t('flightBoard.pier')} ${f.concourse}`}
                          </span>
                          {f.checkIn && (
                            <div className="text-[11px] text-slate-500 mt-0.5">{t('flightBoard.checkIn')} {f.checkIn}</div>
                          )}
                          {f.belt && (
                            <div className="text-[11px] text-emerald-700 font-semibold mt-0.5">
                              {t('flightBoard.belt')} {f.belt} {f.exit ? `· ${t('flightBoard.exit')} ${f.exit}` : ''}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex flex-col items-start gap-1">
                            <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${punctualityPill(f)}`}>
                              {f.punctualityLabel}
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${statusPill(f)}`}>
                              {f.statusLabel}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap" onClick={e => e.stopPropagation()}>
                          <div className="inline-flex items-center gap-3 text-xs font-semibold">
                            <button
                              onClick={() => {
                                const poi = findPoiForFlight(f);
                                if (poi) onLocateGate?.(poi);
                              }}
                              className="text-[#081f5c] hover:underline inline-flex items-center gap-1 cursor-pointer"
                            >
                              <MapPin className="w-3.5 h-3.5" />
                              {t('flightBoard.map')}
                            </button>
                            <button
                              onClick={() => onTrackLuggage?.(f.flightNumber)}
                              className="text-emerald-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Luggage className="w-3.5 h-3.5" />
                              {t('flightBoard.bag')}
                            </button>
                            <button
                              onClick={() => {
                                onSaveFlight?.(f);
                                setJustSaved(f.id);
                              }}
                              className={`hover:underline inline-flex items-center gap-1 cursor-pointer ${
                                isSaved ? 'text-emerald-700 font-bold' : 'text-slate-500 hover:text-slate-900'
                              }`}
                            >
                              {isSaved ? <Check className="w-3.5 h-3.5" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
                              {isSaved ? t('flightBoard.saved') : t('flightBoard.save')}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {filtered.length === 0 && (
                <div className="p-8 text-center text-sm text-slate-500">
                  {t('flightBoard.noMatch')}
                </div>
              )}
          </div>
        </div>
      )}

      {/* Selected Flight Live Telemetry Detail Drawer */}
      {selectedFlight && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-display font-bold text-xl text-slate-900">
                  {selectedFlight.flightNumber} · {selectedFlight.airline}
                </span>
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${punctualityPill(selectedFlight)}`}>
                  {selectedFlight.punctualityLabel}
                </span>
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${statusPill(selectedFlight)}`}>
                  {selectedFlight.statusLabel}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                {selectedFlight.direction === 'dep' ? `Frankfurt (FRA) → ${selectedFlight.city} (${selectedFlight.iata})` : `${selectedFlight.city} (${selectedFlight.iata}) → Frankfurt (FRA)`}
                {' · '}{t('flightBoard.aircraft')} {selectedFlight.aircraft}
                {selectedFlight.registration ? ` · ${t('flightBoard.tailReg')} ${selectedFlight.registration}` : ''}
              </p>
            </div>
            <button
              onClick={() => setSelectedFlight(null)}
              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-[10px] font-mono-code uppercase text-slate-400">{t('flightBoard.scheduledTime')}</div>
              <div className="font-mono-code font-bold text-base text-slate-900 mt-0.5">
                {formatTime(selectedFlight.scheduledTime)}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-[10px] font-mono-code uppercase text-slate-400">{t('flightBoard.estimatedRunway')}</div>
              <div className="font-mono-code font-bold text-base text-slate-900 mt-0.5">
                {formatTime(selectedFlight.estimatedTime)}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-[10px] font-mono-code uppercase text-slate-400">{t('flightBoard.atGateBlock')}</div>
              <div className="font-mono-code font-bold text-base text-slate-900 mt-0.5">
                {selectedFlight.actualTime ? formatTime(selectedFlight.actualTime) : '--:--'}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-[10px] font-mono-code uppercase text-slate-400">{t('flightBoard.terminalAndGate')}</div>
              <div className="font-bold text-base text-blue-700 mt-0.5">
                T{selectedFlight.terminal} · {selectedFlight.gate || `${t('flightBoard.pier')} ${selectedFlight.concourse}`}
              </div>
            </div>
          </div>

          {selectedFlight.codeshares?.length > 0 && (
            <div className="text-xs text-slate-600">
              <span className="font-semibold text-slate-800">{t('flightBoard.codeshareNumbers')}</span> {selectedFlight.codeshares.join(', ')}
            </div>
          )}

          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              onClick={() => {
                const poi = findPoiForFlight(selectedFlight);
                if (poi) onLocateGate?.(poi);
              }}
              className="px-4 py-2 rounded-lg bg-[#081f5c] hover:bg-[#14327a] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5" />
              {t('flightBoard.navigateToGate')}
            </button>
            <button
              onClick={() => onTrackLuggage?.(selectedFlight.flightNumber)}
              className="px-4 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Luggage className="w-3.5 h-3.5 text-[#2b6e5b]" />
              {t('flightBoard.trackBaggage')}
            </button>
            <button
              onClick={() => setBoardView('radar')}
              className="px-4 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Radar className="w-3.5 h-3.5 text-[#081f5c]" />
              {t('flightBoard.liveSkyRadar')}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
