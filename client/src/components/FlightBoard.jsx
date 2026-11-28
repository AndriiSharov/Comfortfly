import React, { useMemo, useState } from 'react';
import {
  PlaneTakeoff, PlaneLanding, Search, MapPin, Luggage, BookmarkPlus,
  Check, Clock
} from 'lucide-react';

export default function FlightBoard({
  flights = [],
  pois = [],
  savedFlightNumbers = new Set(),
  onLocateGate,
  onTrackLuggage,
  onSaveFlight
}) {
  const [direction, setDirection] = useState('dep');
  const [terminal, setTerminal] = useState('all');
  const [query, setQuery] = useState('');
  const [justSaved, setJustSaved] = useState(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return flights
      .filter(f => f.direction === direction)
      .filter(f => (terminal === 'all' ? true : String(f.terminal) === terminal))
      .filter(f => {
        if (!q) return true;
        return (
          f.flightNumber.toLowerCase().includes(q) ||
          f.city.toLowerCase().includes(q) ||
          f.airline.toLowerCase().includes(q) ||
          f.iata.toLowerCase().includes(q) ||
          (f.gate || '').toLowerCase().includes(q)
        );
      })
      .slice(0, 80);
  }, [flights, direction, terminal, query]);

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

  const statusPill = status => {
    const s = (status || '').toLowerCase();
    if (s.includes('board') || s.includes('bag')) return 'bg-emerald-100 text-emerald-800';
    if (s.includes('off') || s.includes('depart') || s.includes('land')) return 'bg-blue-100 text-blue-800';
    if (s.includes('delay') || s.includes('cancel')) return 'bg-red-100 text-red-800';
    return 'bg-slate-100 text-slate-700';
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-5">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-lg p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
              Live Frankfurt Airport Flights
            </h1>
            <p className="text-xs sm:text-sm text-slate-500">
              Real-time departures &amp; arrivals across Terminal 1 and Terminal 3. Click any gate to navigate or save to your Test Cabinet.
            </p>
          </div>

          <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-2xl">
            <button
              onClick={() => setDirection('dep')}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition cursor-pointer ${
                direction === 'dep' ? 'bg-[#00001d] text-white shadow' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <PlaneTakeoff className="w-4 h-4" />
              Departures
            </button>
            <button
              onClick={() => setDirection('arr')}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition cursor-pointer ${
                direction === 'arr' ? 'bg-[#00001d] text-white shadow' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <PlaneLanding className="w-4 h-4" />
              Arrivals
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search flight (LH 1222, EK 048), destination (Tokyo, Dubai, London), airline or gate..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 text-sm outline-none"
            />
          </div>
          <div className="flex items-center gap-1.5">
            {['all', '1', '3'].map(t => (
              <button
                key={t}
                onClick={() => setTerminal(t)}
                className={`px-3.5 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  terminal === t
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {t === 'all' ? 'All Terminals' : `Terminal ${t}`}
              </button>
            ))}
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto rounded-2xl border border-slate-200">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Time</th>
                <th className="py-3 px-4">Flight</th>
                <th className="py-3 px-4">{direction === 'dep' ? 'Destination' : 'Origin'}</th>
                <th className="py-3 px-4">Terminal / Gate</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
              {filtered.map(f => {
                const isSaved = savedFlightNumbers.has(f.flightNumber) || justSaved === f.id;
                return (
                  <tr key={f.id} className="hover:bg-blue-50/40 transition">
                    <td className="py-3 px-4 font-mono-code font-bold text-slate-900 whitespace-nowrap">
                      {formatTime(f.scheduledTime)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{f.flightNumber}</div>
                      <div className="text-[11px] text-slate-500">{f.airline} · {f.aircraft}</div>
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
                        {f.gate ? `Gate ${f.gate}` : `Pier ${f.concourse}`}
                      </span>
                      {f.belt && (
                        <div className="text-[11px] text-emerald-700 font-semibold mt-0.5">
                          Belt {f.belt} {f.exit ? `· Exit ${f.exit}` : ''}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${statusPill(f.status)}`}>
                        {f.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => {
                            const poi = findPoiForFlight(f);
                            if (poi) onLocateGate?.(poi);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          Map
                        </button>
                        <button
                          onClick={() => onTrackLuggage?.(f.flightNumber)}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Luggage className="w-3.5 h-3.5" />
                          Bag
                        </button>
                        <button
                          onClick={() => {
                            onSaveFlight?.(f);
                            setJustSaved(f.id);
                          }}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                            isSaved
                              ? 'bg-indigo-600 text-white'
                              : 'bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700'
                          }`}
                        >
                          {isSaved ? <Check className="w-3.5 h-3.5" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
                          {isSaved ? 'Saved' : 'Cabinet'}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
