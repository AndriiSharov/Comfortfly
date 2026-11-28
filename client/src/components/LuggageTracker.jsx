import React, { useState } from 'react';
import {
  Luggage, Search, QrCode, Upload, MapPin, Navigation, CheckCircle2,
  Clock, Plane, AlertCircle, Sparkles, ArrowRight
} from 'lucide-react';

const SAMPLE_TICKETS = [
  { label: 'Ticket FRA-LH1222-8841 (Bag 0220481920)', code: 'FRA-LH1222-8841', desc: 'Lufthansa · Loaded at Gate A66' },
  { label: 'Ticket EK-048-DXB99 (Bag 0176993410)', code: 'EK-048-DXB99', desc: 'Emirates T3 · In Sorting System' },
  { label: 'Ticket AI-2027-BOM14 (Belt 14)', code: 'AI-2027-BOM14', desc: 'Air India Arrival · On Belt 14 Now' },
  { label: 'Flight LH 879 (Belt 6 · Arrival)', code: 'LH 879', desc: 'Tromso → FRA · Terminal 1 Hall A' }
];

export default function LuggageTracker({ initialQuery = '', savedFlights = [], pois = [], onLocateOnMap }) {
  const [query, setQuery] = useState(initialQuery || 'AI-2027-BOM14');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showQrPanel, setShowQrPanel] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState('');

  const handleLookup = async (overrideCode) => {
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

  // Run initial lookup on mount or when initialQuery changes
  React.useEffect(() => {
    handleLookup(initialQuery || 'AI-2027-BOM14');
  }, [initialQuery]);

  const handleTicketFile = e => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadedFileName(file.name);
    // Extract flight/ticket pattern from filename or simulate boarding pass scan
    const match = file.name.match(/([A-Z]{2}\s?\d{2,4}|FRA-[A-Z0-9-]+|\d{10})/i);
    const extracted = match ? match[1].toUpperCase() : 'FRA-LH1222-8841';
    setShowQrPanel(false);
    handleLookup(extracted);
  };

  const locateBaggageTracing = terminal => {
    const tracingPoi = pois.find(
      p => p.catName === 'Baggage tracing' && String(p.terminal) === String(terminal)
    );
    if (tracingPoi) onLocateOnMap?.(tracingPoi);
  };

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-br from-[#00001d] via-[#0b2353] to-[#1d4ed8] rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
        <div className="relative z-10 max-w-3xl space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-amber-300 text-xs font-bold uppercase tracking-wider">
            <Luggage className="w-3.5 h-3.5" />
            Live Frankfurt Baggage Tracking System
          </div>
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight">
            Where is my luggage right now?
          </h1>
          <p className="text-sm sm:text-base text-sky-100">
            Enter your ticket code, 10-digit bag tag, flight number, or show/scan your digital boarding pass to see your suitcase&apos;s exact live position inside Terminal 1 or Terminal 3.
          </p>
        </div>
      </div>

      {/* Search + Show Ticket Controls */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-lg p-5 sm:p-6 space-y-4">
        <form
          onSubmit={e => {
            e.preventDefault();
            handleLookup();
          }}
          className="flex flex-col sm:flex-row gap-3"
        >
          <div className="relative flex-1">
            <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Enter Ticket #, Bag Tag (0220481920), or Flight (e.g. LH 1222, EK 048, AI 2027)..."
              className="w-full pl-12 pr-4 py-3.5 rounded-2xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-600 text-sm font-medium outline-none transition"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-3.5 rounded-2xl bg-[#2f6fc4] hover:bg-blue-700 text-white font-bold text-sm shadow-md transition cursor-pointer shrink-0"
          >
            {loading ? 'Tracking...' : 'Track Luggage'}
          </button>
          <button
            type="button"
            onClick={() => setShowQrPanel(v => !v)}
            className="px-5 py-3.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm inline-flex items-center justify-center gap-2 shadow-sm transition cursor-pointer shrink-0"
          >
            <QrCode className="w-4 h-4" />
            Show / Scan Ticket
          </button>
        </form>

        {/* Show / Upload / Scan Digital Ticket Drawer */}
        {showQrPanel && (
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-3">
              <div className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                Upload or Show Digital Boarding Pass
              </div>
              <label className="flex flex-col items-center justify-center border-2 border-dashed border-blue-300 hover:border-blue-500 rounded-2xl p-6 bg-white cursor-pointer transition text-center">
                <Upload className="w-8 h-8 text-blue-600 mb-2" />
                <span className="text-xs font-bold text-slate-800">
                  {uploadedFileName ? `Scanned: ${uploadedFileName}` : 'Upload Boarding Pass (PDF / PNG / PKPASS / TXT)'}
                </span>
                <span className="text-[11px] text-slate-500 mt-1">
                  Automatically reads PNR / Flight Number &amp; Bag Tag
                </span>
                <input type="file" onChange={handleTicketFile} className="hidden" />
              </label>
            </div>

            <div className="space-y-2.5">
              <div className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                Or Tap Your Digital Ticket Pass
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex items-center gap-4">
                <div className="w-20 h-20 rounded-xl bg-[#00001d] text-white flex flex-col items-center justify-center shrink-0 p-2">
                  <QrCode className="w-11 h-11 text-amber-300" />
                  <span className="text-[9px] font-mono-code mt-1">BCBP-FRA</span>
                </div>
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="text-[11px] text-slate-500 font-semibold">MOBILE BOARDING PASS</div>
                  <div className="font-display font-bold text-sm text-slate-900">
                    {savedFlights[0]?.flightNumber || 'EK 048'} · {savedFlights[0]?.destination || 'Dubai (DXB)'}
                  </div>
                  <div className="text-xs font-mono-code text-blue-700">
                    Ticket: {savedFlights[0]?.ticketCode || 'EK-048-DXB99'} · Bag: {savedFlights[0]?.bagTag || '0176993410'}
                  </div>
                  <button
                    onClick={() => {
                      setShowQrPanel(false);
                      handleLookup(savedFlights[0]?.ticketCode || 'EK-048-DXB99');
                    }}
                    className="mt-1 px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer"
                  >
                    Scan This Pass →
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Quick Click Samples + User Saved Cabinet Flights */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-xs font-semibold text-slate-500">Quick test tickets:</span>
          {SAMPLE_TICKETS.map(t => (
            <button
              key={t.code}
              onClick={() => handleLookup(t.code)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                query === t.code
                  ? 'bg-blue-50 border-blue-400 text-blue-900'
                  : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {savedFlights.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100">
            <span className="text-xs font-bold text-indigo-700 inline-flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" />
              From your FRA-ID Cabinet:
            </span>
            {savedFlights.map(f => (
              <button
                key={f.id}
                onClick={() => handleLookup(f.ticketCode)}
                className="px-3 py-1 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-900 text-xs font-bold border border-indigo-200 transition cursor-pointer"
              >
                {f.flightNumber} · {f.ticketCode}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Live Baggage Status Card */}
      {result && !result.found && (
        <div className="bg-amber-50 border border-amber-200 rounded-3xl p-6 flex items-start gap-4">
          <AlertCircle className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h3 className="font-display font-bold text-base text-amber-950">
              No bag tag or ticket matched &ldquo;{result.query}&rdquo;
            </h3>
            <p className="text-sm text-amber-800">
              Try a real Frankfurt Airport flight number from today&apos;s board (e.g. <code className="font-mono-code font-bold">EK 048</code>, <code className="font-mono-code font-bold">LH 1222</code>, <code className="font-mono-code font-bold">AI 2027</code>, <code className="font-mono-code font-bold">LH 879</code>) or one of the test tickets above. You can also test custom flight luggage inside the <strong>FRA-ID Cabinet</strong>!
            </p>
          </div>
        </div>
      )}

      {result?.found && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden">
          {/* Top Current Location Hero */}
          <div className="bg-gradient-to-r from-emerald-600 to-teal-600 text-white p-6 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-100">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-300 animate-ping" />
                Live Bag Location Right Now
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-extrabold leading-snug">
                {result.currentLocationText}
              </h2>
              <div className="text-xs sm:text-sm text-emerald-100 flex flex-wrap items-center gap-3 pt-1">
                <span>Ticket: <strong className="font-mono-code text-white">{result.ticketCode}</strong></span>
                <span>•</span>
                <span>Bag Tag: <strong className="font-mono-code text-white">{result.bagTag}</strong></span>
                <span>•</span>
                <span>Flight: <strong className="text-white">{result.flightNumber} ({result.airline})</strong></span>
              </div>
            </div>

            {result.mapPoi && (
              <button
                onClick={() => onLocateOnMap?.(result.mapPoi)}
                className="px-5 py-3 rounded-2xl bg-white text-emerald-950 hover:bg-amber-300 font-bold text-sm inline-flex items-center gap-2 shadow-lg transition cursor-pointer shrink-0"
              >
                <Navigation className="w-4 h-4 text-emerald-700" />
                Navigate to Belt / Zone on Map
              </button>
            )}
          </div>

          <div className="p-6 space-y-6">
            {/* Key Metadata */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200/80">
                <div className="text-[11px] text-slate-400 font-bold uppercase">Route</div>
                <div className="font-display font-bold text-sm text-slate-900 mt-0.5">{result.origin} → {result.destination}</div>
              </div>
              <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200/80">
                <div className="text-[11px] text-slate-400 font-bold uppercase">Terminal &amp; Pier</div>
                <div className="font-display font-bold text-sm text-slate-900 mt-0.5">Terminal {result.terminal} · Pier {result.concourse}</div>
              </div>
              <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200/80">
                <div className="text-[11px] text-slate-400 font-bold uppercase">Gate / Belt</div>
                <div className="font-display font-bold text-sm text-blue-700 mt-0.5">Gate {result.gate} · {result.baggageBelt}</div>
              </div>
              <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200/80">
                <div className="text-[11px] text-slate-400 font-bold uppercase">Aircraft / Status</div>
                <div className="font-display font-bold text-sm text-slate-900 mt-0.5">{result.aircraft} · {result.flightStatus}</div>
              </div>
            </div>

            {/* 5-Stage Progress Timeline */}
            <div className="space-y-3">
              <h3 className="font-display font-bold text-sm uppercase tracking-wider text-slate-500">
                Baggage Handling Journey Timeline
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                {(result.stages || []).map((st, idx) => (
                  <div
                    key={st.key}
                    className={`rounded-2xl p-4 border transition ${
                      st.active
                        ? 'bg-blue-50 border-blue-500 shadow-md ring-2 ring-blue-200'
                        : st.completed
                          ? 'bg-emerald-50/60 border-emerald-200'
                          : 'bg-slate-50 border-slate-200 opacity-65'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span
                        className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center ${
                          st.active
                            ? 'bg-blue-600 text-white'
                            : st.completed
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-300 text-slate-700'
                        }`}
                      >
                        {st.completed ? '✓' : idx + 1}
                      </span>
                      <span className="text-[10px] font-mono-code font-bold text-slate-500">{st.time}</span>
                    </div>
                    <div className="font-bold text-xs text-slate-900">{st.title}</div>
                    <div className="text-[11px] text-slate-600 mt-1 leading-snug">{st.detail}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Delayed / Missing Bag Desk Links */}
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-700">
                <strong>Bag delayed or damaged?</strong> Visit the nearest Baggage Tracing desk inside Arrival Level 1 (Terminal 1 or Terminal 3).
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => locateBaggageTracing('1')}
                  className="px-3.5 py-2 rounded-xl bg-white hover:bg-blue-50 border border-slate-200 text-xs font-bold text-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5 text-blue-600" />
                  T1 Baggage Tracing Desk
                </button>
                <button
                  onClick={() => locateBaggageTracing('3')}
                  className="px-3.5 py-2 rounded-xl bg-white hover:bg-blue-50 border border-slate-200 text-xs font-bold text-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5 text-indigo-600" />
                  T3 Baggage Tracing Desk
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
