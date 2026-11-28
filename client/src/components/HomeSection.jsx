import React, { useState } from 'react';
import {
  PlaneTakeoff, PlaneLanding, Map, Luggage, ShieldCheck, UserCheck,
  AlertTriangle, Building2, ArrowRight, Search, Clock, Sparkles, Train, Wifi
} from 'lucide-react';

export default function HomeSection({
  flights = [],
  pois = [],
  onSelectTab,
  onOpenSos,
  onLocateGate,
  onTrackLuggage
}) {
  const [heroMode, setHeroMode] = useState('dep');
  const [flightQuery, setFlightQuery] = useState('');

  const quickFlights = flights
    .filter(f => f.direction === heroMode)
    .filter(f => {
      const q = flightQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        f.flightNumber.toLowerCase().includes(q) ||
        f.city.toLowerCase().includes(q) ||
        f.airline.toLowerCase().includes(q) ||
        f.iata.toLowerCase().includes(q)
      );
    })
    .slice(0, 5);

  const formatTime = iso => {
    if (!iso) return '--:--';
    const d = new Date(iso);
    return isNaN(d.getTime()) ? iso.slice(11, 16) : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  };

  const locateFlightGate = f => {
    const g = `gate ${f.gate}`.toLowerCase();
    const poi =
      pois.find(p => p.name.toLowerCase() === g) ||
      pois.find(p => String(p.terminal) === String(f.terminal) && p.pier === f.concourse) ||
      pois[0];
    if (poi) onLocateGate?.(poi);
  };

  return (
    <div className="space-y-12 pb-16">
      {/* Official FRA Hero Section */}
      <section className="relative bg-gradient-to-br from-[#00001d] via-[#0b2353] to-[#1a4789] text-white overflow-hidden">
        <div
          className="absolute inset-0 opacity-20 pointer-events-none"
          style={{
            backgroundImage: 'radial-gradient(circle at 80% 20%, rgba(251,191,36,0.45), transparent 45%), radial-gradient(circle at 15% 80%, rgba(56,189,248,0.4), transparent 50%)'
          }}
        />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur border border-white/20 text-xs font-bold text-amber-300">
              <Sparkles className="w-3.5 h-3.5" />
              Welcome to Frankfurt Airport · Terminal 1 &amp; New Terminal 3
            </div>
            <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.1]">
              A warm welcome to Frankfurt Airport
            </h1>
            <p className="text-sm sm:text-base text-sky-100 leading-relaxed max-w-xl">
              Navigate across 2,909 terminal facilities from your live location, check real-time Passport Control &amp; EasyPASS wait times, track where your luggage is right now, or test flights inside your FRA-ID Cabinet.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                onClick={() => onSelectTab('map')}
                className="px-5 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm inline-flex items-center gap-2 shadow-lg transition cursor-pointer"
              >
                <Map className="w-4 h-4" />
                Open Interactive FRA Map
              </button>
              <button
                onClick={onOpenSos}
                className="px-5 py-3 rounded-2xl bg-red-600 hover:bg-red-500 text-white font-bold text-sm inline-flex items-center gap-2 shadow-lg transition cursor-pointer"
              >
                <AlertTriangle className="w-4 h-4" />
                SOS · Choose Location &amp; Help
              </button>
            </div>
          </div>

          {/* Departures / Arrivals Quick Widget (matching frankfurt-airport.com) */}
          <div className="lg:col-span-6 bg-white text-slate-900 rounded-3xl shadow-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
                <button
                  onClick={() => setHeroMode('dep')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                    heroMode === 'dep' ? 'bg-[#00001d] text-white' : 'text-slate-600'
                  }`}
                >
                  <PlaneTakeoff className="w-3.5 h-3.5" />
                  Departures
                </button>
                <button
                  onClick={() => setHeroMode('arr')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                    heroMode === 'arr' ? 'bg-[#00001d] text-white' : 'text-slate-600'
                  }`}
                >
                  <PlaneLanding className="w-3.5 h-3.5" />
                  Arrivals
                </button>
              </div>
              <button
                onClick={() => onSelectTab('flights')}
                className="text-xs font-bold text-blue-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                All Flights <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={flightQuery}
                onChange={e => setFlightQuery(e.target.value)}
                placeholder={`Search ${heroMode === 'dep' ? 'departures' : 'arrivals'} (e.g. EK 048, LH 1222, Dubai, Tokyo)...`}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-600 text-xs sm:text-sm outline-none"
              />
            </div>

            <div className="divide-y divide-slate-100">
              {quickFlights.map(f => (
                <div key={f.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono-code font-bold text-slate-900 w-11 shrink-0">{formatTime(f.scheduledTime)}</span>
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 truncate">
                        {f.flightNumber} · {f.city} ({f.iata})
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {f.airline} · Terminal {f.terminal} · Gate {f.gate}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => locateFlightGate(f)}
                      className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold cursor-pointer"
                    >
                      Gate Map
                    </button>
                    <button
                      onClick={() => onTrackLuggage?.(f.flightNumber)}
                      className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold cursor-pointer"
                    >
                      Bag
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Core Modules Feature Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            {
              id: 'map',
              icon: Map,
              color: 'bg-blue-600',
              title: 'Working Airport Map & Mini POIs',
              desc: 'Explore indoor levels U2–5, all 2,909 gates, toilets, water fountains, shops & route from your exact spot.'
            },
            {
              id: 'luggage',
              icon: Luggage,
              color: 'bg-emerald-600',
              title: 'Luggage Status & Live Tracker',
              desc: 'Enter or scan your ticket/bag tag to see where your suitcase is right now and navigate to its carousel.'
            },
            {
              id: 'passport',
              icon: ShieldCheck,
              color: 'bg-amber-500',
              title: 'Passport Control Availability',
              desc: 'Live open checkpoints, EasyPASS automated gates, EES kiosks & Short Transfer Lanes across T1 & T3.'
            },
            {
              id: 'cabinet',
              icon: UserCheck,
              color: 'bg-indigo-600',
              title: 'FRA-ID Cabinet & Flight Lab',
              desc: 'Save your login & password, store flights, and simulate gate changes, boarding & baggage stages.'
            }
          ].map(card => {
            const Icon = card.icon;
            return (
              <button
                key={card.id}
                onClick={() => onSelectTab(card.id)}
                className="bg-white rounded-3xl border border-slate-200 p-6 text-left shadow-sm hover:shadow-xl hover:-translate-y-1 transition cursor-pointer flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className={`w-12 h-12 rounded-2xl ${card.color} text-white flex items-center justify-center shadow-md`}>
                    <Icon className="w-6 h-6" />
                  </div>
                  <h2 className="font-display font-bold text-lg text-slate-900 leading-snug">{card.title}</h2>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{card.desc}</p>
                </div>
                <span className="text-xs font-extrabold text-blue-700 inline-flex items-center gap-1">
                  Open Now <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Terminal 3 & Terminal 1 Highlights (matching frankfurt-airport.com) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <span className="px-3 py-1 rounded-full bg-indigo-50 text-indigo-800 text-xs font-bold uppercase tracking-wider">
              Discover Terminal 3
            </span>
            <h2 className="font-display text-2xl font-extrabold text-slate-900">
              Airlines from Terminal 2 are now in the new Terminal 3
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Experience Piers G, H, and J featuring Fast Bag Drop, Tobias Rehberger art installations (&ldquo;Surprisingly FRA&rdquo;), quiet tarmac-view workspaces, children&apos;s play areas, and 8-minute SkyLine connections to Terminal 1.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => onSelectTab('terminals')}
              className="px-4 py-2.5 rounded-xl bg-[#00001d] hover:bg-[#2f6fc4] text-white text-xs font-bold cursor-pointer"
            >
              Explore Terminal 3 Overview
            </button>
            <button
              onClick={() => onLocateGate?.({ name: 'Terminal 3 Check-In & Pier J', lat: 50.029146, lng: 8.581485, level: '3', terminal: '3', catName: 'Terminal 3' })}
              className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer"
            >
              View T3 on Airport Map
            </button>
          </div>
        </div>

        {/* Travel Recommendations & News from FRA 2026 */}
        <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-4">
          <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-800 text-xs font-bold uppercase tracking-wider">
            FRA Travel Recommendations &amp; News
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
              <div className="font-bold text-xs text-slate-900">Entry/Exit System (EES)</div>
              <p className="text-xs text-slate-600 leading-relaxed">Non-EU travelers register biometrics at EES kiosks before passport control desks.</p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
              <div className="font-bold text-xs text-slate-900">USA Fast Bag Drop</div>
              <p className="text-xs text-slate-600 leading-relaxed">Lufthansa &amp; Discover flyers to the US can complete entry data verification right at Fast Bag Drop.</p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
              <div className="font-bold text-xs text-slate-900">New FlixBus Ticket Machine</div>
              <p className="text-xs text-slate-600 leading-relaxed">First of its kind at a German airport — located inside Terminal 1 Arrivals/Bus Zone.</p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
              <div className="font-bold text-xs text-slate-900">Free Airport Wi-Fi &amp; WiNG eSIM</div>
              <p className="text-xs text-slate-600 leading-relaxed">Unlimited 24/7 airport Wi-Fi across T1 &amp; T3 plus global eSIM connectivity in 190+ countries.</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
