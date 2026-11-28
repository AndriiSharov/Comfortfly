import React, { useEffect, useMemo, useState } from 'react';
import {
  ShieldCheck, Clock, Users, Navigation, CheckCircle2, AlertTriangle,
  ScanFace, Zap, Building2
} from 'lucide-react';

const PASSPORT_GROUPS = [
  { id: 'EU_EEA', label: 'EU / EEA / Swiss Passport', hint: 'Fast automated EasyPASS e-Gates available (ages 12+)' },
  { id: 'RTP', label: 'EasyPASS-RTP (US, UAE, HK, KR, TW)', hint: 'Automated e-Gates after one-time Federal Police registration' },
  { id: 'NON_EU', label: 'Non-EU (EES Biometric)', hint: 'Use EES Self-Service Kiosks before border desk (15–25 min peak)' },
  { id: 'SCHENGEN', label: 'Flying Within Schengen', hint: 'No passport control needed — proceed directly to Concourse A / G / H' }
];

export default function PassportControl({ passportGroup = 'EU_EEA', onNavigateToCheckpoint }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedPassport, setSelectedPassport] = useState(passportGroup);
  const [terminalFilter, setTerminalFilter] = useState('all');
  const [openOnly, setOpenOnly] = useState(false);

  useEffect(() => {
    setSelectedPassport(passportGroup);
  }, [passportGroup]);

  useEffect(() => {
    let alive = true;
    fetch('/api/fra/passport-control')
      .then(r => r.json())
      .then(d => {
        if (alive) setData(d);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const filteredCheckpoints = useMemo(() => {
    const list = data?.checkpoints || [];
    return list.filter(cp => {
      if (terminalFilter !== 'all' && String(cp.terminal) !== terminalFilter) return false;
      if (openOnly && cp.status === 'STANDBY') return false;
      return true;
    });
  }, [data, terminalFilter, openOnly]);

  const openCount = (data?.checkpoints || []).filter(c => c.status !== 'STANDBY').length;
  const fastestOpen = useMemo(() => {
    const open = filteredCheckpoints.filter(c => c.status !== 'STANDBY');
    if (!open.length) return null;
    const isFast = selectedPassport === 'EU_EEA' || selectedPassport === 'RTP';
    return [...open].sort((a, b) =>
      isFast ? (a.waitMinutesEu ?? 99) - (b.waitMinutesEu ?? 99) : (a.waitMinutesNonEu ?? 99) - (b.waitMinutesNonEu ?? 99)
    )[0];
  }, [filteredCheckpoints, selectedPassport]);

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Top Hero */}
      <div className="bg-gradient-to-br from-[#00001d] via-[#0c285e] to-[#1e3a8a] rounded-3xl p-6 sm:p-8 text-white shadow-xl">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-400/20 border border-emerald-300/30 text-emerald-200 text-xs font-bold uppercase tracking-wider">
              <ShieldCheck className="w-3.5 h-3.5" />
              Live Passport Control &amp; Border Availability · {openCount} Checkpoints Active
            </div>
            <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight">
              Passport Control, EasyPASS &amp; EES Availability
            </h1>
            <p className="text-sm text-sky-100 leading-relaxed">
              Check which Frankfurt Airport border checkpoints are currently open across Terminal 1 (A/Z, B, C) and Terminal 3 (Pier J), see live EasyPASS &amp; Entry-Exit System (EES) wait times, and navigate directly to the fastest open lane.
            </p>
          </div>
          {fastestOpen && selectedPassport !== 'SCHENGEN' && (
            <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-4 min-w-[240px]">
              <div className="text-[11px] uppercase tracking-wider text-amber-300 font-bold">Fastest Open Checkpoint Now</div>
              <div className="font-display font-bold text-base mt-1">{fastestOpen.name}</div>
              <div className="text-xs text-sky-100 mt-1">
                Est. Wait:{' '}
                <strong className="text-white">
                  {selectedPassport === 'EU_EEA' || selectedPassport === 'RTP'
                    ? `${fastestOpen.waitMinutesEu} min (EasyPASS)`
                    : `${fastestOpen.waitMinutesNonEu} min (EES / Desk)`}
                </strong>
              </div>
              <button
                onClick={() => onNavigateToCheckpoint?.(fastestOpen)}
                className="mt-3 w-full py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Navigation className="w-3.5 h-3.5" />
                Navigate to Fastest Lane
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Passport Type Selector */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display font-bold text-sm uppercase tracking-wider text-slate-600">
            Select Your Passport / Travel Eligibility
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            {['all', '1', '3'].map(t => (
              <button
                key={t}
                onClick={() => setTerminalFilter(t)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  terminalFilter === t
                    ? 'bg-[#00001d] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {t === 'all' ? 'All Terminals' : `Terminal ${t}`}
              </button>
            ))}
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-900 text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={openOnly}
                onChange={e => setOpenOnly(e.target.checked)}
                className="accent-emerald-600"
              />
              Open Checkpoints Only
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {PASSPORT_GROUPS.map(pg => {
            const active = selectedPassport === pg.id;
            return (
              <button
                key={pg.id}
                onClick={() => setSelectedPassport(pg.id)}
                className={`p-3.5 rounded-2xl border text-left transition cursor-pointer ${
                  active
                    ? 'bg-blue-50 border-blue-600 ring-2 ring-blue-100 shadow-sm'
                    : 'bg-slate-50 hover:bg-slate-100 border-slate-200'
                }`}
              >
                <div className="font-bold text-xs text-slate-900">{pg.label}</div>
                <div className="text-[11px] text-slate-600 mt-1 leading-snug">{pg.hint}</div>
              </button>
            );
          })}
        </div>

        {selectedPassport === 'SCHENGEN' && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center gap-3 text-sm text-emerald-950">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>
              <strong>No Passport Control Required:</strong> Flights between Schengen Area countries depart from Terminal 1 Concourse A / lower B or Terminal 3 Pier H without border checks.
            </span>
          </div>
        )}
      </div>

      {/* Live Checkpoints Grid */}
      {loading ? (
        <div className="p-10 text-center text-slate-500 text-sm">Loading Frankfurt Airport border checkpoints...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredCheckpoints.map(cp => {
            const isOpen = cp.status === 'OPEN';
            const isBusy = cp.status === 'BUSY';
            return (
              <div
                key={cp.id}
                className={`bg-white rounded-2xl border p-4 shadow-sm flex flex-col justify-between gap-3 transition ${
                  cp.status === 'STANDBY' ? 'border-slate-200 opacity-70' : 'border-slate-200 hover:border-blue-300 hover:shadow-md'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Terminal {cp.terminal} · Pier {cp.pier} · Level {cp.level}
                      </div>
                      <h3 className="font-display font-bold text-base text-slate-900 leading-snug">
                        {cp.name}
                      </h3>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase shrink-0 ${
                        isOpen
                          ? 'bg-emerald-100 text-emerald-800'
                          : isBusy
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {cp.status}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">{cp.directionsHint}</p>

                  {cp.status !== 'STANDBY' ? (
                    <div className="grid grid-cols-2 gap-2">
                      <div className="bg-blue-50/70 border border-blue-100 rounded-xl p-2.5">
                        <div className="text-[10px] font-bold uppercase text-blue-800 flex items-center gap-1">
                          <Zap className="w-3 h-3" /> EasyPASS e-Gates
                        </div>
                        <div className="font-display font-extrabold text-lg text-blue-950">
                          {cp.waitMinutesEu} min
                        </div>
                        <div className="text-[10px] text-blue-700">{cp.easypassLanesOpen} automated gates open</div>
                      </div>
                      <div className="bg-amber-50/70 border border-amber-100 rounded-xl p-2.5">
                        <div className="text-[10px] font-bold uppercase text-amber-800 flex items-center gap-1">
                          <ScanFace className="w-3 h-3" /> Non-EU / EES
                        </div>
                        <div className="font-display font-extrabold text-lg text-amber-950">
                          {cp.waitMinutesNonEu} min
                        </div>
                        <div className="text-[10px] text-amber-800">
                          {cp.eesKiosksAvailable ? `${cp.eesKiosksCount} EES kiosks` : `${cp.staffedBoothsOpen} desks open`}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-slate-100 rounded-xl p-2.5 text-xs text-slate-600">
                      Currently in off-peak standby. Proceed to adjacent Pier {cp.pier} main checkpoint.
                    </div>
                  )}

                  {cp.shortTransferLane && (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-800 text-[11px] font-semibold">
                      <Clock className="w-3.5 h-3.5" />
                      Short Transfer Lane Active (Tight Connections)
                    </div>
                  )}
                </div>

                <button
                  onClick={() => onNavigateToCheckpoint?.(cp)}
                  className="w-full py-2.5 rounded-xl bg-[#00001d] hover:bg-[#2f6fc4] text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  Route From My Location to Checkpoint
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* FRA SmartWay & Family Security Lanes */}
      {data?.smartWay?.length > 0 && (
        <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
          <div>
            <h2 className="font-display font-bold text-lg text-slate-900">FRA SmartWay &amp; Family Security Lanes</h2>
            <p className="text-xs text-slate-500">Reserve a free security checkpoint time slot up to 72 hours before departure.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {data.smartWay.map(sw => (
              <div key={sw.id} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col justify-between gap-2.5">
                <div>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                    Wait: ~{sw.waitMinutes} min
                  </span>
                  <div className="font-bold text-xs text-slate-900 mt-1.5">{sw.name}</div>
                </div>
                <button
                  onClick={() => onNavigateToCheckpoint?.(sw)}
                  className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer"
                >
                  Locate on Map →
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
