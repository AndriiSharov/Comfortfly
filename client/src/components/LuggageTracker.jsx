import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Luggage, Search, QrCode, Upload, MapPin, Navigation,
  AlertCircle, ArrowRight
} from 'lucide-react';

export default function LuggageTracker({
  initialQuery = '',
  savedFlights = [],
  pois = [],
  onLocateOnMap,
  onOpenLostFound,
  mobile = false
}) {
  const { t } = useTranslation();
  const [query, setQuery] = useState(initialQuery || '');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showQrPanel, setShowQrPanel] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState('');

  const handleLookup = async overrideCode => {
    const q = (overrideCode ?? query).trim();
    if (!q) return;
    setQuery(q);
    setLoading(true);
    try {
      const res = await fetch(`/api/fra/luggage?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      setResult(data);
    } catch {
      setResult({ found: false, query: q });
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    if (initialQuery && initialQuery.trim()) {
      handleLookup(initialQuery);
    }
  }, [initialQuery]);

  const handleTicketFile = e => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadedFileName(file.name);
    const match = file.name.match(/([A-Z]{2}\s?\d{2,4}|FRA-[A-Z0-9-]+|\d{10})/i);
    if (match) {
      setShowQrPanel(false);
      handleLookup(match[1].toUpperCase());
    }
  };

  const locateBaggageTracing = terminal => {
    const tracingPoi = pois.find(
      p => p.catName === 'Baggage tracing' && String(p.terminal) === String(terminal)
    );
    if (tracingPoi) onLocateOnMap?.(tracingPoi);
  };

  return (
    <section
      className={
        mobile
          ? 'max-w-xl mx-auto px-4 py-6 pb-12 space-y-6'
          : 'max-w-5xl mx-auto px-6 py-10 space-y-8'
      }
    >
      {/* Open Editorial Header */}
      <header className="border-b border-slate-200 pb-5 flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <div className="text-[11px] font-mono-code uppercase tracking-wider text-slate-500 flex items-center gap-2">
            <Luggage className="w-3.5 h-3.5 text-[#a87c38]" />
            <span>{t('luggage.eyebrow')}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            {t('luggage.heading')}
          </h1>
          <p className="text-sm text-slate-600">
            {t('luggage.subheading')}
          </p>
        </div>

        {onOpenLostFound && (
          <button
            type="button"
            onClick={onOpenLostFound}
            className="text-xs font-semibold text-[#081f5c] hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            {t('luggage.lostItemCta')} <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </header>

      {/* Ask for Ticket / Bag Tag First */}
      <div className="space-y-4">
        <form
          onSubmit={e => {
            e.preventDefault();
            handleLookup();
          }}
          className="flex flex-col sm:flex-row gap-2.5"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder={t('luggage.inputPlaceholder')}
              className="w-full pl-10 pr-4 py-3 rounded-lg bg-white border border-slate-200 focus:border-[#081f5c] text-sm outline-none transition"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="px-6 py-3 rounded-lg bg-[#081f5c] hover:bg-[#14327a] disabled:opacity-50 text-white font-semibold text-sm transition cursor-pointer shrink-0"
          >
            {loading ? t('luggage.checking') : t('luggage.checkBaggage')}
          </button>
          <button
            type="button"
            onClick={() => setShowQrPanel(v => !v)}
            className="px-3.5 py-3 text-sm font-semibold text-[#081f5c] hover:underline inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            <QrCode className="w-4 h-4" />
            {t('luggage.scanTicket')}
          </button>
        </form>

        {showQrPanel && (
          <div className="cf-subtab-enter bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-2 gap-5">
            <label className="flex flex-col items-center justify-center border border-dashed border-slate-300 hover:border-[#081f5c] rounded-xl p-5 bg-slate-50 cursor-pointer transition text-center">
              <Upload className="w-6 h-6 text-[#081f5c] mb-2" />
              <span className="text-xs font-semibold text-slate-800">
                {uploadedFileName ? t('luggage.uploaded', { name: uploadedFileName }) : t('luggage.uploadOrSnap')}
              </span>
              <span className="text-[11px] text-slate-500 mt-1">
                {t('luggage.extractsAuto')}
              </span>
              <input
                type="file"
                accept="image/*,.pdf,.pkpass,.txt"
                capture="environment"
                onChange={handleTicketFile}
                className="hidden"
              />
            </label>

            {savedFlights.length > 0 ? (
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-700">{t('luggage.savedTrips')}</div>
                <div className="divide-y divide-slate-100">
                  {savedFlights.map(f => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        setShowQrPanel(false);
                        handleLookup(f.ticketCode || f.flightNumber);
                      }}
                      className="w-full py-2 text-left text-xs flex items-center justify-between hover:text-[#081f5c] cursor-pointer"
                    >
                      <span className="font-semibold">{f.flightNumber} · {f.destination}</span>
                      <span className="font-mono-code text-slate-500">{f.ticketCode}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex items-center text-xs text-slate-500 leading-relaxed">
                {t('luggage.signInToPick')}
              </div>
            )}
          </div>
        )}

        {savedFlights.length > 0 && !showQrPanel && (
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <span className="text-slate-500">{t('luggage.savedTripsColon')}</span>
            {savedFlights.map(f => (
              <button
                key={f.id}
                type="button"
                onClick={() => handleLookup(f.ticketCode || f.flightNumber)}
                className="pb-0.5 border-b-2 border-transparent text-[#081f5c] hover:border-[#081f5c] font-semibold transition cursor-pointer"
              >
                {f.flightNumber} · {f.ticketCode}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Empty Initial State: Calm Prompt Asking for Ticket */}
      {!result && (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2.5">
          <Luggage className="w-8 h-8 text-[#081f5c] mx-auto opacity-80" />
          <h2 className="font-display font-bold text-base text-slate-900">
            {t('luggage.emptyTitle')}
          </h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
            {t('luggage.emptyDescPrefix')} <span className="font-mono-code">LH 402</span> {t('luggage.or')} <span className="font-mono-code">EK 048</span>).
          </p>
        </div>
      )}

      {/* Not Found State */}
      {result && !result.found && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div className="space-y-1 text-sm">
            <div className="font-semibold text-amber-950">{t('luggage.noMatch', { query: result.query })}</div>
            <p className="text-xs text-amber-800">
              {t('luggage.checkSpelling')}{' '}
              <button
                type="button"
                onClick={onOpenLostFound}
                className="underline font-semibold cursor-pointer"
              >
                {t('luggage.lostFoundPage')}
              </button>{' '}
              {t('luggage.ifMisplaced')}
            </p>
          </div>
        </div>
      )}

      {/* Found Baggage Result */}
      {result?.found && (
        <div className="cf-subtab-enter bg-white rounded-2xl border border-slate-200 divide-y divide-slate-200">
          <div className="p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 text-[11px] font-mono-code font-semibold uppercase tracking-wider text-emerald-700">
                <span className="w-2 h-2 rounded-full bg-emerald-600" />
                {t('luggage.liveBagLocation')}
              </div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 leading-snug">
                {result.currentLocationText}
              </h2>
              <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2.5">
                <span>{t('luggage.ticket')} <strong className="font-mono-code text-slate-800">{result.ticketCode}</strong></span>
                <span>·</span>
                <span>{t('luggage.tag')} <strong className="font-mono-code text-slate-800">{result.bagTag}</strong></span>
                <span>·</span>
                <span>{result.flightNumber} ({result.airline})</span>
              </div>
            </div>

            {result.mapPoi && (
              <button
                onClick={() => onLocateOnMap?.(result.mapPoi)}
                className="px-4 py-2.5 rounded-lg bg-[#081f5c] hover:bg-[#14327a] text-white font-semibold text-xs inline-flex items-center gap-2 transition cursor-pointer shrink-0"
              >
                <Navigation className="w-3.5 h-3.5" />
                {t('luggage.locateOnMap')}
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 text-xs">
            <div className="p-4">
              <div className="text-[10px] font-mono-code uppercase text-slate-400">{t('luggage.route')}</div>
              <div className="font-semibold text-slate-900 mt-0.5">{result.origin} → {result.destination}</div>
            </div>
            <div className="p-4">
              <div className="text-[10px] font-mono-code uppercase text-slate-400">{t('luggage.terminalPier')}</div>
              <div className="font-semibold text-slate-900 mt-0.5">{t('cabinet.terminalLabel')} {result.terminal} · {t('flightBoard.pier')} {result.concourse}</div>
            </div>
            <div className="p-4">
              <div className="text-[10px] font-mono-code uppercase text-slate-400">{t('luggage.gateBelt')}</div>
              <div className="font-semibold text-[#081f5c] mt-0.5">{t('flightBoard.gate')} {result.gate} · {result.baggageBelt}</div>
            </div>
            <div className="p-4">
              <div className="text-[10px] font-mono-code uppercase text-slate-400">{t('flightBoard.aircraft')}</div>
              <div className="font-semibold text-slate-900 mt-0.5">{result.aircraft} · {result.flightStatus}</div>
            </div>
          </div>

          <div className="p-5 sm:p-6 space-y-3">
            <div className="text-xs font-mono-code uppercase tracking-wider text-slate-500">
              {t('luggage.handlingTimeline')}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
              {(result.stages || []).map((st, idx) => (
                <div
                  key={st.key}
                  className={`rounded-lg p-3.5 border transition ${
                    st.active
                      ? 'bg-blue-50 border-blue-200'
                      : st.completed
                      ? 'bg-emerald-50 border-emerald-200'
                      : 'bg-slate-50 border-slate-200 opacity-65'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span
                      className={`w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center ${
                        st.active
                          ? 'bg-[#081f5c] text-white'
                          : st.completed
                          ? 'bg-emerald-700 text-white'
                          : 'bg-slate-300 text-slate-700'
                      }`}
                    >
                      {st.completed ? '✓' : idx + 1}
                    </span>
                    <span className="text-[10px] font-mono-code text-slate-500">{st.time}</span>
                  </div>
                  <div className="font-semibold text-xs text-slate-900">{st.title}</div>
                  <div className="text-[11px] text-slate-600 mt-0.5 leading-snug">{st.detail}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="px-5 py-4 bg-slate-50 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="text-slate-600">
              {t('luggage.delayedOrMissing')}
            </span>
            <div className="flex flex-wrap gap-4 font-semibold">
              <button
                onClick={() => locateBaggageTracing('1')}
                className="text-[#081f5c] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <MapPin className="w-3.5 h-3.5" />
                {t('luggage.t1TracingDesk')}
              </button>
              <button
                onClick={() => locateBaggageTracing('3')}
                className="text-[#081f5c] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <MapPin className="w-3.5 h-3.5" />
                {t('luggage.t3TracingDesk')}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
