import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  CarFront, Clock, QrCode, MapPin, Search,
  CheckCircle2, AlertTriangle, Receipt, Zap, CalendarClock, ArrowRight
} from 'lucide-react';

function pad2(n) {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

function formatCountdown(targetIso, entryIso, nowMs) {
  const untilMs = new Date(targetIso).getTime();
  const entryMs = new Date(entryIso).getTime();
  if (Number.isFinite(entryMs) && nowMs < entryMs) {
    const waitMs = entryMs - nowMs;
    const h = Math.floor(waitMs / 3600_000);
    const m = Math.floor((waitMs % 3600_000) / 60_000);
    const totalDur = Math.max(1, (untilMs - entryMs) / 3600_000);
    return {
      state: 'UPCOMING',
      label: `Starts in ${h >= 24 ? `${Math.floor(h / 24)}d ${h % 24}h` : `${h}h ${m}m`}`,
      short: `In ${h >= 24 ? `${Math.floor(h / 24)}d` : `${h}h`}`,
      sublabel: `${Math.round(totalDur)}h pre-booked parking pass ready for entry barrier.`,
      pct: 100
    };
  }

  const diffMs = untilMs - nowMs;
  if (diffMs <= 0) {
    const overMin = Math.floor(Math.abs(diffMs) / 60_000);
    return {
      state: 'EXPIRED',
      label: `Expired (${overMin >= 60 ? `${Math.floor(overMin / 60)}h ${overMin % 60}m` : `${overMin}m`} over)`,
      short: 'Expired',
      sublabel: 'Add time below before driving to the exit barrier.',
      pct: 0
    };
  }

  const totalSec = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hrs = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;

  const spanMs = Math.max(3600_000, untilMs - (Number.isFinite(entryMs) ? entryMs : untilMs - 6 * 3600_000));
  const pct = Math.max(4, Math.min(100, Math.round((diffMs / spanMs) * 100)));

  return {
    state: diffMs < 3600_000 ? 'LOW' : 'ACTIVE',
    label: days > 0 ? `${days}d ${pad2(hrs)}h ${pad2(mins)}m left` : `${pad2(hrs)}h : ${pad2(mins)}m : ${pad2(secs)}s`,
    short: days > 0 ? `${days}d ${hrs}h` : `${pad2(hrs)}h ${pad2(mins)}m`,
    sublabel: diffMs < 3600_000 ? 'Under 1 hour remaining — extend now to avoid exit delay.' : 'Active stay · Plate recognition & QR exit ready.',
    pct
  };
}

function estimateFee(hours, hourlyRate = 5, dailyMax = 39, isForward = false) {
  const h = Math.max(1, Number(hours) || 1);
  const fullDays = Math.floor(h / 24);
  const remHours = h % 24;
  const raw = fullDays * dailyMax + Math.min(dailyMax, Math.ceil(remHours) * hourlyRate);
  return isForward ? Math.max(5, Math.round(raw * 0.85)) : Math.max(5, Math.round(raw));
}

function toLocalInputValue(dateObj) {
  const d = new Date(dateObj.getTime() - dateObj.getTimezoneOffset() * 60000);
  return d.toISOString().slice(0, 16);
}

function EuroPlateBadge({ plate }) {
  return (
    <span
      className="inline-flex items-stretch rounded border border-slate-400 overflow-hidden select-all"
      style={{ backgroundColor: '#f8fafc', color: '#0f172a' }}
    >
      <span
        className="px-1.5 flex items-center justify-center text-[10px] font-bold leading-none"
        style={{ backgroundColor: '#1b4ca1', color: '#ffffff' }}
      >
        D
      </span>
      <span className="px-2 py-0.5 font-mono-code font-bold text-xs tracking-wider">
        {plate || 'F-CF 2026'}
      </span>
    </span>
  );
}

export default function ParkingManager({ onLocateGarage, mobile = false }) {
  const { t } = useTranslation();
  const [view, setView] = useState('pass'); // 'pass' | 'book' | 'garages'
  const [garages, setGarages] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [selectedTicketId, setSelectedTicketId] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupNotice, setLookupNotice] = useState('');

  const [customHours, setCustomHours] = useState(3);
  const [extending, setExtending] = useState(false);
  const [extendNotice, setExtendNotice] = useState('');

  const [forwardForm, setForwardForm] = useState(() => {
    const start = new Date(Date.now() + 2 * 3600_000);
    const end = new Date(start.getTime() + 48 * 3600_000);
    return {
      garageId: 'P2_T1',
      plateNumber: 'F-CF 2026',
      flightNumber: 'LH 402',
      driverName: 'Elena Weber',
      entryTime: toLocalInputValue(start),
      exitTime: toLocalInputValue(end)
    };
  });
  const [booking, setBooking] = useState(false);
  const [bookNotice, setBookNotice] = useState('');
  const [bookError, setBookError] = useState('');

  const loadParking = async () => {
    try {
      const res = await fetch('/api/fra/parking');
      const data = await res.json();
      setGarages(data.garages || []);
      setTickets(data.tickets || []);
      if (!selectedTicketId && data.tickets?.length) {
        setSelectedTicketId(data.tickets[0].id);
      }
    } catch {}
  };

  useEffect(() => {
    loadParking();
  }, []);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const activeTicket = useMemo(
    () => tickets.find(t => t.id === selectedTicketId) || tickets[0] || null,
    [tickets, selectedTicketId]
  );

  const selectedGarageObj = useMemo(
    () =>
      garages.find(g => g.id === forwardForm.garageId) ||
      garages[1] || {
        id: 'P2_T1',
        code: 'P2',
        terminal: '1',
        hourlyRate: 5,
        dailyMax: 39,
        walkMinutes: 3,
        evChargers: 48,
        name: 'Terminal 1 · Parking Garage P2 (Direct)'
      },
    [garages, forwardForm.garageId]
  );

  const forwardPreview = useMemo(() => {
    const eMs = new Date(forwardForm.entryTime).getTime();
    const xMs = new Date(forwardForm.exitTime).getTime();
    const hrs = Number.isFinite(eMs) && Number.isFinite(xMs) && xMs > eMs ? Math.ceil((xMs - eMs) / 3600_000) : 24;
    const regular = estimateFee(hrs, selectedGarageObj.hourlyRate, selectedGarageObj.dailyMax, false);
    const discounted = estimateFee(hrs, selectedGarageObj.hourlyRate, selectedGarageObj.dailyMax, true);
    return { hours: hrs, regular, discounted, savings: Math.max(0, regular - discounted) };
  }, [forwardForm.entryTime, forwardForm.exitTime, selectedGarageObj]);

  const handleLookup = async e => {
    e.preventDefault();
    setLookupNotice('');
    const q = lookupQuery.trim();
    if (!q) return;
    try {
      const res = await fetch(`/api/fra/parking/lookup?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      if (data.found && data.ticket) {
        setSelectedTicketId(data.ticket.id);
        setLookupNotice(`Loaded pass ${data.ticket.ticketCode} (${data.ticket.plateNumber}).`);
      } else {
        setLookupNotice(`No pass matched "${q}". Try PK-FRA-2026-01 or plate F-CF 2026.`);
      }
    } catch {}
  };

  const handleExtend = async hours => {
    if (!activeTicket) return;
    setExtending(true);
    setExtendNotice('');
    try {
      const res = await fetch('/api/fra/parking/extend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: activeTicket.id, ticketCode: activeTicket.ticketCode, hours })
      });
      const data = await res.json();
      if (res.ok && data.ticket) {
        setTickets(prev => prev.map(t => (t.id === data.ticket.id ? data.ticket : t)));
        setExtendNotice(`Added +${hours}h (€${data.addedEur}) — valid until ${new Date(data.ticket.paidUntil).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}.`);
      }
    } finally {
      setExtending(false);
    }
  };

  const applyDurationPreset = hours => {
    const start = new Date(forwardForm.entryTime || Date.now() + 3600_000);
    const base = isNaN(start.getTime()) ? new Date(Date.now() + 3600_000) : start;
    const end = new Date(base.getTime() + hours * 3600_000);
    setForwardForm(prev => ({
      ...prev,
      entryTime: toLocalInputValue(base),
      exitTime: toLocalInputValue(end)
    }));
  };

  const handleBookForward = async e => {
    e.preventDefault();
    setBooking(true);
    setBookError('');
    setBookNotice('');
    try {
      const res = await fetch('/api/fra/parking/book', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(forwardForm)
      });
      const data = await res.json();
      if (!res.ok) {
        setBookError(data.error || 'Could not create parking reservation.');
        return;
      }
      if (data.ticket) {
        setTickets(prev => [data.ticket, ...prev]);
        setSelectedTicketId(data.ticket.id);
        setBookNotice(`Confirmed! Ticket ${data.ticket.ticketCode} for ${data.ticket.plateNumber} is active.`);
        setView('pass');
      }
    } catch {
      setBookError('Network error while reserving parking.');
    } finally {
      setBooking(false);
    }
  };

  const countdown = activeTicket
    ? formatCountdown(activeTicket.paidUntil, activeTicket.entryTime, nowMs)
    : null;

  const findGaragePoi = garageId => {
    const g = garages.find(x => x.id === garageId);
    if (g?.mapPoi) return g.mapPoi;
    return {
      name: 'Terminal 1 Parking P2',
      lat: 50.05194,
      lng: 8.57242,
      level: '2',
      terminal: '1',
      catName: 'Parking'
    };
  };

  const inputCls =
    'w-full px-3.5 py-2.5 rounded-lg bg-white border border-slate-200 focus:border-[#081f5c] text-sm text-slate-900 outline-none transition';

  const badgeTone = {
    EXPIRED: 'text-rose-700',
    LOW: 'text-amber-700',
    UPCOMING: 'text-[#081f5c]',
    ACTIVE: 'text-emerald-700'
  };

  return (
    <section
      className={
        mobile
          ? 'max-w-xl mx-auto px-4 py-6 pb-12 space-y-6'
          : 'max-w-5xl mx-auto px-6 py-10 space-y-8'
      }
    >
      {/* Clear Editorial Header + Main-Page Style Underline Navigation */}
      <header className="space-y-5">
        <div className="space-y-1.5">
          <div className="text-[11px] font-mono-code uppercase tracking-wider text-slate-500 flex items-center gap-2">
            <CarFront className="w-3.5 h-3.5 text-[#a87c38]" />
            <span>{t('parking.eyebrow')}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            {t('nav.parking')}
          </h1>
          <p className="text-sm text-slate-600">
            {t('parking.subheading')}
          </p>
        </div>

        {/* Step-by-Step High-Contrast Underline Tabs */}
        <nav className="cf-tabbar">
          {[
            { id: 'pass', label: t('parking.tabPass', { count: tickets.length }) },
            { id: 'book', label: t('parking.tabBook') },
            { id: 'garages', label: t('parking.tabGarages', { count: garages.length }) }
          ].map(tb => (
            <button
              key={tb.id}
              type="button"
              onClick={() => setView(tb.id)}
              data-active={view === tb.id}
              className="cf-tab"
            >
              {tb.label}
            </button>
          ))}
        </nav>
      </header>

      {/* TAB 1: MY CURRENT PASS */}
      {view === 'pass' && (
        <div key="pass" className="cf-subtab-enter space-y-6">
          {/* Switch Saved Passes or Lookup by Plate */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <span className="text-slate-400 font-medium">{t('parking.yourPasses')}</span>
              {tickets.map(t => {
                const selected = activeTicket?.id === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setSelectedTicketId(t.id);
                      setExtendNotice('');
                    }}
                    className={`pb-0.5 font-mono-code border-b-2 transition cursor-pointer ${
                      selected
                        ? 'border-[#081f5c] text-[#081f5c] font-bold'
                        : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {t.ticketCode} ({t.plateNumber})
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleLookup} className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={lookupQuery}
                  onChange={e => setLookupQuery(e.target.value)}
                  placeholder={t('parking.findPlaceholder')}
                  className="pl-8 pr-3 py-1.5 rounded-lg bg-white border border-slate-200 focus:border-[#081f5c] text-xs outline-none w-48"
                />
              </div>
              <button
                type="submit"
                className="text-xs font-semibold text-[#081f5c] hover:underline cursor-pointer"
              >
                {t('parking.find')}
              </button>
            </form>
          </div>

          {lookupNotice && (
            <div className="text-xs text-[#081f5c] font-medium">{lookupNotice}</div>
          )}
          {bookNotice && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>{bookNotice}</span>
            </div>
          )}

          {activeTicket && countdown && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6">
              {/* Top: Clear Plain-English Status & Countdown */}
              <div className="flex flex-wrap items-start justify-between gap-6 pb-6 border-b border-slate-200">
                <div className="space-y-2 flex-1 min-w-[240px]">
                  <div className={`text-xs font-mono-code font-semibold uppercase tracking-wider flex items-center gap-1.5 ${badgeTone[countdown.state]}`}>
                    <Clock className="w-3.5 h-3.5" />
                    <span>{countdown.state === 'UPCOMING' ? t('parking.upcomingReservation') : countdown.state === 'EXPIRED' ? t('parking.stayExpired') : t('parking.parkingActive')}</span>
                  </div>
                  <div className="font-mono-code text-3xl sm:text-5xl font-bold text-slate-900 tracking-tight">
                    {countdown.label}
                  </div>
                  <p className="text-sm text-slate-600">{countdown.sublabel}</p>
                </div>

                <div className="flex items-center gap-4">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-col items-center">
                    <QrCode className="w-14 h-14 text-slate-900" />
                    <span className="text-[10px] font-mono-code text-slate-500 mt-1">{t('parking.barrierQr')}</span>
                  </div>
                </div>
              </div>

              {/* Middle: 4 Simple Details */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-5 text-xs">
                <div>
                  <div className="text-slate-400 uppercase font-mono-code text-[10px]">{t('parking.vehicle')}</div>
                  <div className="mt-1">
                    <EuroPlateBadge plate={activeTicket.plateNumber} />
                  </div>
                </div>
                <div>
                  <div className="text-slate-400 uppercase font-mono-code text-[10px]">{t('parking.carParkBay')}</div>
                  <div className="font-semibold text-slate-900 text-sm mt-1">
                    {t('cabinet.terminalLabel')} {activeTicket.terminal} · {activeTicket.garageId.split('_')[0]} ({activeTicket.zone})
                  </div>
                </div>
                <div>
                  <div className="text-slate-400 uppercase font-mono-code text-[10px]">{t('parking.paidUntil')}</div>
                  <div className="font-semibold text-slate-900 text-sm mt-1">
                    {new Date(activeTicket.paidUntil).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400 uppercase font-mono-code text-[10px]">{t('parking.totalPaid')}</div>
                  <div className="font-semibold text-emerald-700 text-sm mt-1">
                    €{Number(activeTicket.totalPaidEur || 0).toFixed(2)}
                  </div>
                </div>
              </div>

              {/* Bottom: Simple 1-Row Extend Stay */}
              <div className="pt-6 border-t border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display font-bold text-base text-slate-900">{t('parking.needMoreTime')}</h2>
                    <p className="text-xs text-slate-500">
                      {t('parking.extendInstantly', { rate: activeTicket.hourlyRate, max: activeTicket.dailyMax })}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onLocateGarage?.(findGaragePoi(activeTicket.garageId))}
                    className="text-xs font-semibold text-[#081f5c] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    {t('parking.showGarageOnMap')}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  {[
                    { h: 1, label: t('parking.plus1Hour') },
                    { h: 2, label: t('parking.plus2Hours') },
                    { h: 6, label: t('parking.plus6Hours') },
                    { h: 24, label: t('parking.plus1Day') }
                  ].map(opt => (
                    <button
                      key={opt.h}
                      type="button"
                      disabled={extending}
                      onClick={() => handleExtend(opt.h)}
                      className="px-4 py-2 rounded-lg bg-slate-50 hover:bg-[#081f5c] hover:text-white border border-slate-200 text-xs font-semibold text-slate-800 transition cursor-pointer"
                    >
                      {opt.label} · €{estimateFee(opt.h, activeTicket.hourlyRate, activeTicket.dailyMax, false)}
                    </button>
                  ))}

                  <div className="flex items-center gap-2 ml-auto">
                    <input
                      type="number"
                      min={1}
                      max={336}
                      value={customHours}
                      onChange={e => setCustomHours(Math.max(1, Math.min(336, Number(e.target.value) || 1)))}
                      className="w-16 px-2.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono-code font-semibold outline-none"
                    />
                    <button
                      type="button"
                      disabled={extending}
                      onClick={() => handleExtend(customHours)}
                      className="px-4 py-2 rounded-lg bg-[#081f5c] hover:bg-[#14327a] text-white text-xs font-semibold cursor-pointer transition"
                    >
                      {extending ? t('parking.adding') : t('parking.addHours', { h: customHours })}
                    </button>
                  </div>
                </div>

                {extendNotice && (
                  <div className="pt-1 text-xs text-emerald-700 font-medium flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{extendNotice}</span>
                  </div>
                )}

                {(activeTicket.receipts || []).length > 0 && (
                  <div className="pt-3 flex flex-wrap items-center gap-x-6 gap-y-1 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                      <Receipt className="w-3.5 h-3.5" />
                      {t('parking.recentReceipts')}
                    </span>
                    {activeTicket.receipts.slice(0, 3).map(r => (
                      <span key={r.id}>
                        {r.label} (<strong>€{Number(r.amountEur).toFixed(2)}</strong>)
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: RESERVE A SPOT FORWARD (-15%) */}
      {view === 'book' && (
        <div key="book" className="cf-subtab-enter max-w-2xl">
          <form onSubmit={handleBookForward} className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-5">
            <div className="border-b border-slate-100 pb-4">
              <div className="text-[11px] font-mono-code uppercase tracking-wider text-emerald-700 flex items-center gap-1.5">
                <CalendarClock className="w-3.5 h-3.5" />
                <span>{t('parking.advanceDiscount')}</span>
              </div>
              <h2 className="font-display font-bold text-xl text-slate-900 mt-1">
                {t('parking.bookAhead')}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {t('parking.plateOpensBarriers')}
              </p>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1.5">{t('parking.chooseCarPark')}</label>
              <select
                value={forwardForm.garageId}
                onChange={e => setForwardForm(prev => ({ ...prev, garageId: e.target.value }))}
                className={inputCls}
              >
                {garages.map(g => (
                  <option key={g.id} value={g.id}>
                    {g.name} — €{g.hourlyRate}/hr · €{g.dailyMax}/day ({g.walkMinutes} min walk)
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1.5">{t('parking.licensePlate')}</label>
                <input
                  type="text"
                  required
                  value={forwardForm.plateNumber}
                  onChange={e => setForwardForm(prev => ({ ...prev, plateNumber: e.target.value.toUpperCase() }))}
                  placeholder="e.g. F-AB 4021"
                  className={`${inputCls} font-mono-code font-semibold uppercase`}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1.5">{t('parking.flightOptional')}</label>
                <input
                  type="text"
                  value={forwardForm.flightNumber}
                  onChange={e => setForwardForm(prev => ({ ...prev, flightNumber: e.target.value.toUpperCase() }))}
                  placeholder="e.g. LH 402"
                  className={`${inputCls} font-mono-code uppercase`}
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-700 block">{t('parking.entryExitTime')}</label>
              <div className="flex flex-wrap gap-4 text-xs font-semibold text-slate-500 pb-1">
                {[
                  { label: t('parking.hours4'), h: 4 },
                  { label: t('parking.day1'), h: 24 },
                  { label: t('parking.days3'), h: 72 },
                  { label: t('parking.days7'), h: 168 },
                  { label: t('parking.days14'), h: 336 }
                ].map(d => (
                  <button
                    key={d.h}
                    type="button"
                    onClick={() => applyDurationPreset(d.h)}
                    className="hover:text-[#081f5c] hover:underline underline-offset-4 cursor-pointer transition"
                  >
                    {d.label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="datetime-local"
                  required
                  value={forwardForm.entryTime}
                  onChange={e => setForwardForm(prev => ({ ...prev, entryTime: e.target.value }))}
                  className={inputCls}
                />
                <input
                  type="datetime-local"
                  required
                  value={forwardForm.exitTime}
                  onChange={e => setForwardForm(prev => ({ ...prev, exitTime: e.target.value }))}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-xs text-slate-500">{t('parking.totalForHours', { hours: forwardPreview.hours })}</div>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className="font-display text-2xl font-bold text-slate-900">€{forwardPreview.discounted}.00</span>
                  {forwardPreview.savings > 0 && (
                    <span className="text-xs line-through text-slate-400">€{forwardPreview.regular}.00</span>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={booking}
                className="px-6 py-3 rounded-lg bg-[#081f5c] hover:bg-[#14327a] text-white text-sm font-semibold cursor-pointer transition"
              >
                {booking ? t('parking.reserving') : t('parking.confirmReservation')}
              </button>
            </div>

            {bookError && (
              <div className="text-xs text-rose-700 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{bookError}</span>
              </div>
            )}
          </form>
        </div>
      )}

      {/* TAB 3: GARAGES & RATES */}
      {view === 'garages' && (
        <div key="garages" className="cf-subtab-enter bg-white rounded-2xl border border-slate-200 divide-y divide-slate-200">
          {garages.map(g => (
            <div key={g.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono-code text-xs font-bold text-[#081f5c]">
                    {g.code} · {t('cabinet.terminalLabel')} {g.terminal}
                  </span>
                  <span className="text-xs font-semibold text-emerald-700">
                    {t('parking.spacesFree', { count: g.availableSpots })}
                  </span>
                </div>
                <h3 className="font-display font-bold text-base text-slate-900">{g.name}</h3>
                <div className="text-xs text-slate-500 flex flex-wrap items-center gap-3">
                  <span><strong className="text-slate-800">€{g.hourlyRate}/hr</strong> · €{g.dailyMax}/day max</span>
                  <span>·</span>
                  <span>{t('parking.walkToTerminal', { min: g.walkMinutes })}</span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    <Zap className="w-3 h-3 text-emerald-600" /> {t('parking.evChargers', { count: g.evChargers })}
                  </span>
                  <span>·</span>
                  <span>{t('parking.maxHeight')} {g.maxHeight}</span>
                </div>
              </div>

              <div className="flex items-center gap-5 text-xs font-semibold shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setForwardForm(prev => ({ ...prev, garageId: g.id }));
                    setView('book');
                  }}
                  className="text-[#081f5c] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  {t('parking.reserveHere')} <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onLocateGarage?.(g.mapPoi)}
                  className="text-slate-600 hover:text-slate-900 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  {t('flightBoard.map')}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
