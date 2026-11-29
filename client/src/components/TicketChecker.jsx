import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  BadgeCheck, ShieldAlert, Search, MapPin, Luggage, Ticket,
  CheckCircle2, XCircle, RotateCcw, ScanLine, ShieldCheck
} from 'lucide-react';

export default function TicketChecker({ onLocateGate, onTrackLuggage, mobile = false }) {
  const { t } = useTranslation();
  const [form, setForm] = useState({
    ticketCode: '',
    flightNumber: '',
    passengerName: '',
    terminal: '1',
    gate: '',
    seat: ''
  });
  const [result, setResult] = useState(null);
  const [checking, setChecking] = useState(false);

  const verifyTicket = async (payload = form) => {
    setChecking(true);
    try {
      const res = await fetch('/api/fra/tickets/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      setResult(data);
    } catch {
      setResult({
        valid: false,
        verdict: 'FAKE',
        headline: t('tickets.verificationError'),
        summary: t('tickets.couldNotReachServer'),
        checks: []
      });
    } finally {
      setChecking(false);
    }
  };

  const handleClear = () => {
    setForm({
      ticketCode: '',
      flightNumber: '',
      passengerName: '',
      terminal: '1',
      gate: '',
      seat: ''
    });
    setResult(null);
  };

  const inputCls =
    'w-full px-3.5 py-2.5 rounded-lg bg-white border border-slate-200 focus:border-[#081f5c] text-sm text-slate-900 outline-none transition';

  return (
    <section
      className={
        mobile
          ? 'max-w-xl mx-auto px-4 py-6 pb-12 space-y-6'
          : 'max-w-6xl mx-auto px-6 py-10 space-y-8'
      }
    >
      {/* Open Editorial Header */}
      <header className="border-b border-slate-200 pb-5 flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex items-center gap-2 text-[11px] font-mono-code uppercase tracking-wider text-slate-500">
            <ShieldCheck className="w-3.5 h-3.5 text-[#a87c38]" />
            <span>{t('tickets.eyebrow')}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            {t('tickets.heading')}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            {t('tickets.subheading')}
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-emerald-700 font-semibold shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
          <span>{t('tickets.strictCheck')}</span>
        </div>
      </header>

      {/* Main Workspace: Boarding Pass Stub Input + e-Gate Scanner Output */}
      <div className={`grid gap-5 items-start ${mobile ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12'}`}>
        {/* Left: Physical Boarding Pass Form */}
        <form
          onSubmit={e => {
            e.preventDefault();
            verifyTicket();
          }}
          className={`${mobile ? '' : 'lg:col-span-6'} bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden`}
        >
          {/* Boarding Pass Top Strip */}
          <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-[#081f5c] text-[#c9994a] flex items-center justify-center">
                <Ticket className="w-4 h-4" />
              </div>
              <div>
                <div className="text-[10px] font-mono-code font-bold uppercase text-slate-500">FRA SECURITY E-GATE</div>
                <div className="font-display font-bold text-sm text-slate-900 leading-none">{t('tickets.enterDetails')}</div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleClear}
              className="px-2.5 py-1.5 rounded-lg hover:bg-slate-200/70 text-xs font-semibold text-slate-600 inline-flex items-center gap-1 cursor-pointer transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t('tickets.reset')}
            </button>
          </div>

          <div className="p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2">
                <label className="text-[11px] font-mono-code font-bold uppercase tracking-wider text-slate-500 block mb-1.5">
                  {t('tickets.ticketPnr')}
                </label>
                <input
                  type="text"
                  required
                  value={form.ticketCode}
                  onChange={e => setForm({ ...form, ticketCode: e.target.value })}
                  placeholder={t('tickets.ticketPnrPlaceholder')}
                  className={`${inputCls} font-mono-code`}
                />
              </div>

              <div>
                <label className="text-[11px] font-mono-code font-bold uppercase tracking-wider text-slate-500 block mb-1.5">
                  {t('tickets.passengerName')}
                </label>
                <input
                  type="text"
                  required
                  value={form.passengerName}
                  onChange={e => setForm({ ...form, passengerName: e.target.value })}
                  placeholder="FIRST LAST"
                  className={inputCls}
                />
              </div>

              <div>
                <label className="text-[11px] font-mono-code font-bold uppercase tracking-wider text-slate-500 block mb-1.5">
                  {t('cabinet.flightNumber')}
                </label>
                <input
                  type="text"
                  required
                  value={form.flightNumber}
                  onChange={e => setForm({ ...form, flightNumber: e.target.value })}
                  placeholder="e.g. XX 000"
                  className={`${inputCls} font-mono-code`}
                />
              </div>

              <div>
                <label className="text-[11px] font-mono-code font-bold uppercase tracking-wider text-slate-500 block mb-1.5">
                  {t('cabinet.terminalLabel')}
                </label>
                <select
                  value={form.terminal}
                  onChange={e => setForm({ ...form, terminal: e.target.value })}
                  className={inputCls}
                >
                  <option value="1">{t('cabinet.terminal1').split(' (')[0]}</option>
                  <option value="3">{t('cabinet.terminal3').split(' (')[0]}</option>
                  <option value="2">{t('tickets.terminal2Closed')}</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[11px] font-mono-code font-bold uppercase tracking-wider text-slate-500 block mb-1.5">
                    {t('flightBoard.gate')}
                  </label>
                  <input
                    type="text"
                    required
                    value={form.gate}
                    onChange={e => setForm({ ...form, gate: e.target.value })}
                    placeholder={t('flightBoard.gate')}
                    className={`${inputCls} font-mono-code uppercase`}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-mono-code font-bold uppercase tracking-wider text-slate-500 block mb-1.5">
                    {t('cabinet.seat')}
                  </label>
                  <input
                    type="text"
                    required
                    value={form.seat}
                    onChange={e => setForm({ ...form, seat: e.target.value })}
                    placeholder={t('cabinet.seat')}
                    className={`${inputCls} font-mono-code uppercase`}
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={checking}
              className="w-full py-3 rounded-xl bg-[#081f5c] hover:bg-[#1d4078] text-white font-bold text-sm inline-flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
            >
              <Search className="w-4 h-4 text-[#c9994a]" />
              {checking ? t('tickets.authenticating') : t('tickets.authenticateButton')}
            </button>
          </div>
        </form>

        {/* Right: Scanner Inspection Readout */}
        <div className={`${mobile ? '' : 'lg:col-span-6'} space-y-4`}>
          {result ? (
            <div
              key={`${result.verdict}-${result.ticket?.ticketCode || form.ticketCode}-${form.gate}-${form.seat}`}
              className={`cf-subtab-enter rounded-2xl border-2 overflow-hidden shadow-sm bg-white ${
                result.valid ? 'border-emerald-500' : 'border-rose-500'
              }`}
            >
              <div
                className={`p-5 flex items-start justify-between gap-3 border-b ${
                  result.valid
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                    : 'bg-red-50 border-red-200 text-red-900'
                }`}
              >
                <div className="space-y-1">
                  <div
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold tracking-wider uppercase ${
                      result.valid ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
                    }`}
                  >
                    {result.valid ? <BadgeCheck className="w-3.5 h-3.5" /> : <ShieldAlert className="w-3.5 h-3.5" />}
                    {result.verdict}
                  </div>
                  <h3 className="font-display text-lg sm:text-xl font-extrabold leading-tight">
                    {result.headline}
                  </h3>
                  <p className="text-xs opacity-85">{result.summary}</p>
                </div>

                <div
                  className={`px-3.5 py-2 rounded-xl font-mono-code font-extrabold text-sm shrink-0 border ${
                    result.valid
                      ? 'bg-emerald-600 border-emerald-700 text-white'
                      : 'bg-rose-600 border-rose-700 text-white'
                  }`}
                >
                  {result.valid ? t('tickets.validBadge') : t('tickets.fakeBadge')}
                </div>
              </div>

              <div className="p-5 space-y-4">
                {result.ticket && result.valid && (
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-display font-bold text-sm text-slate-900">
                        {result.ticket.airline} · {result.ticket.route}
                      </div>
                      <div className="text-slate-600 mt-0.5">
                        {t('tickets.cabin')} <strong>{result.ticket.cabin}</strong> · {t('tickets.boarding')}{' '}
                        <strong>{result.ticket.boardingTime}</strong> · {t('cabinet.bag')}{' '}
                        <span className="font-mono-code">{result.ticket.bagTag}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {result.mapPoi && (
                        <button
                          type="button"
                          onClick={() => onLocateGate?.(result.mapPoi)}
                          className="px-3 py-1.5 rounded-lg bg-[#081f5c] hover:bg-[#1d4078] text-white font-bold inline-flex items-center gap-1 cursor-pointer transition"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          {t('tickets.gateMap')}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onTrackLuggage?.(result.ticket.flightNumber)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1 cursor-pointer transition"
                      >
                        <Luggage className="w-3.5 h-3.5" />
                        {t('tickets.trackBag')}
                      </button>
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <div className="text-[11px] font-mono-code font-bold uppercase tracking-wider text-slate-500">
                    {t('tickets.fieldBreakdown')}
                  </div>
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                    {(result.checks || []).map((c, idx) => (
                      <div
                        key={idx}
                        className={`px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs ${
                          c.match ? 'bg-white' : 'bg-red-50'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900">{c.field}</div>
                          <div className={`text-[11px] ${c.match ? 'text-slate-500' : 'text-red-700 font-semibold'}`}>
                            {c.note}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono-code text-slate-800">{c.provided}</span>
                          {c.match ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <XCircle className="w-4 h-4 text-rose-600" />
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
              <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                <div className="w-11 h-11 rounded-xl bg-slate-100 text-[#1d4078] flex items-center justify-center shrink-0">
                  <ScanLine className="w-6 h-6" />
                </div>
                <div>
                  <div className="font-display font-bold text-base text-slate-900">{t('tickets.readyToScan')}</div>
                  <div className="text-xs text-slate-500">
                    {t('tickets.mustMatchRegistry')}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                {[
                  t('tickets.checkTicketPnr'),
                  t('tickets.checkPassengerName'),
                  t('cabinet.flightNumber'),
                  t('tickets.checkDepartureTerminal'),
                  t('tickets.checkBoardingGate'),
                  t('tickets.checkAssignedSeat')
                ].map(label => (
                  <div
                    key={label}
                    className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/80 text-slate-700 font-medium flex items-center gap-2"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-[#c9994a] shrink-0" />
                    <span className="truncate">{label}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
