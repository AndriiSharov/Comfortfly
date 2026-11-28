import React from 'react';
import { Building2, Train, Bus, Car, Plane, MapPin, Navigation, ArrowRight, Info } from 'lucide-react';

const TERMINAL_CARDS = [
  {
    id: 't1',
    title: 'Terminal 1 · Concourses A, B, C & Z',
    badge: 'Main Hub · Lufthansa & Star Alliance',
    color: 'from-blue-700 to-indigo-800',
    levels: 'Levels U2, U1, 1 (Arrivals), 2 (Schengen & Check-In), 3 (Non-Schengen Z / SkyLine), 4',
    summary:
      'Frankfurt Airport’s largest terminal complex. Concourse A handles Schengen flights, Concourse Z sits directly above A for Non-Schengen departures (passport control required), Concourse B is mixed Schengen/Non-Schengen long-haul, and Concourse C serves international departures.',
    highlights: ['FRA SmartWay Security Booking', 'EasyPASS & EES Border Control', 'Baggage Belts 1–38', 'Medical Center (Pier A Lvl 1)'],
    poi: { name: 'Terminal 1 Check-In Hall B', lat: 50.050686, lng: 8.57172, level: '2', terminal: '1', catName: 'Terminal 1' }
  },
  {
    id: 't3',
    title: 'Terminal 3 · Piers G, H & J (New 2026)',
    badge: 'Newly Opened · T2 Airlines Moved Here',
    color: 'from-indigo-700 to-purple-800',
    levels: 'Levels 1 (Arrivals Belts 71–78), 2 (Pier H), 3 (Check-In / Pier J / SkyLine), 4, 5',
    summary:
      'Opened in 2026 on the southern side of the airfield. All former Terminal 2 carriers (Emirates, Delta, Air France, KLM, British Airways, Condor, easyJet, Qatar Airways) now operate from Terminal 3 with Fast Bag Drop, Tobias Rehberger art installations, work pods, and play areas.',
    highlights: ['Fast Bag Drop & Automated Gates', '16 EES Kiosks & EasyPASS', 'SkyLine Station T3 (8 min to T1)', 'Baggage Belts 71–78'],
    poi: { name: 'Terminal 3 Check-In & Pier J', lat: 50.029146, lng: 8.581485, level: '3', terminal: '3', catName: 'Terminal 3' }
  },
  {
    id: 'skyline',
    title: 'SkyLine People Mover (T1 ↔ T3)',
    badge: 'Free Airside & Landside Shuttle',
    color: 'from-purple-700 to-fuchsia-800',
    levels: 'Terminal 1 Level 3/4 ↔ Terminal 3 Level 3',
    summary:
      'Automated elevated train linking Terminal 1 (Concourses B, C, Z) with the new Terminal 3 in roughly 8 minutes. Runs every 2–3 minutes; allow 75–120 minutes for cross-terminal flight connections.',
    highlights: ['Free for all travelers', 'Runs every 2–3 minutes', 'Connects Pre- & Post-Security'],
    poi: { name: 'SkyLine Station Terminal 1', lat: 50.051569, lng: 8.572621, level: '3', terminal: '1', catName: 'Change of Terminal' }
  },
  {
    id: 'regio',
    title: 'Regional Railway Station (Regionalbahnhof)',
    badge: 'S-Bahn S8 / S9 & Regional Trains',
    color: 'from-emerald-700 to-teal-800',
    levels: 'Terminal 1 · Level U1 (Underground)',
    summary:
      'Located directly underneath Terminal 1 Hall B on Level U1. Frequent S-Bahn lines S8 and S9 connect to Frankfurt Central Station (Hauptbahnhof) in 11 minutes, plus Mainz, Wiesbaden, and Offenbach.',
    highlights: ['11 min to Frankfurt Hauptbahnhof', 'DB Travel Center & RMV Machines', 'Direct escalator to T1 Arrivals/Departures'],
    poi: { name: 'Regional Railway Station', lat: 50.051166, lng: 8.571503, level: 'U1', terminal: '1', catName: 'Train Station' }
  },
  {
    id: 'fern',
    title: 'Long-Distance Train Station & The Squaire',
    badge: 'ICE High-Speed Rail & Hotels',
    color: 'from-teal-700 to-cyan-800',
    levels: 'Level 3 Skywalk · Connected to Terminal 1',
    summary:
      'Germany’s largest airport high-speed ICE railway hub (AIRail Terminal) sits beneath The Squaire office & hotel complex, linked to Terminal 1 via a covered pedestrian skywalk.',
    highlights: ['ICE trains to Cologne, Munich, Berlin, Paris', 'Hilton & Hilton Garden Inn', 'Lufthansa Express Rail Check-In'],
    poi: { name: 'Long-Distance Train Station', lat: 50.052936, lng: 8.569758, level: '3', terminal: '1', catName: 'Train Station' }
  },
  {
    id: 'bus',
    title: 'Bus Stations, Long-Distance Bus & Parking',
    badge: 'Local Buses, FlixBus & Holiday Parking',
    color: 'from-amber-600 to-orange-700',
    levels: 'Level 1 Forecourt · T1, T3 & P36',
    summary:
      'Bus terminals right outside Terminal 1 Arrival Level 1, Terminal 3 Forecourt, and the Long-Distance Coach Terminal (including the new FlixBus ticket machine in T1). Terminal & Holiday Parking available via advance booking.',
    highlights: ['FlixBus Ticket Machine in T1', 'T1 & T3 Terminal Parking Garages', 'Holiday Parking Nord & Süd'],
    poi: { name: 'Bus Station Terminal 1', lat: 50.05114, lng: 8.570615, level: '1', terminal: '1', catName: 'Bus Station' }
  }
];

export default function TerminalsGuide({ onFlyToTerminal }) {
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4">
        <div className="max-w-3xl space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 text-blue-800 text-xs font-bold uppercase tracking-wider">
            <Building2 className="w-3.5 h-3.5" />
            Frankfurt Airport Campus Directory
          </div>
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            Terminals, Concourses &amp; Transit Locations
          </h1>
          <p className="text-sm text-slate-600">
            Explore Terminal 1 (A, B, C, Z), newly opened Terminal 3 (G, H, J), SkyLine People Mover, Railway Stations, Bus Stations, and The Squaire — tap any card to jump directly into the interactive map and route from your location.
          </p>
        </div>

        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 max-w-sm text-xs text-amber-950 flex items-start gap-2.5">
          <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            <strong>2026 Terminal Update:</strong> Terminal 2 is closed. All 57 former Terminal 2 airlines now depart and arrive at the new <strong>Terminal 3</strong>.
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {TERMINAL_CARDS.map(card => (
          <div key={card.id} className="bg-white rounded-3xl border border-slate-200 shadow-sm hover:shadow-xl transition overflow-hidden flex flex-col">
            <div className={`bg-gradient-to-r ${card.color} p-5 text-white`}>
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-white/20 text-[10px] font-bold uppercase tracking-wider mb-2">
                {card.badge}
              </span>
              <h2 className="font-display text-lg font-extrabold leading-snug">{card.title}</h2>
              <div className="text-[11px] text-white/80 mt-1">{card.levels}</div>
            </div>

            <div className="p-5 flex-1 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{card.summary}</p>
                <div className="flex flex-wrap gap-1.5">
                  {card.highlights.map(h => (
                    <span key={h} className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-semibold">
                      {h}
                    </span>
                  ))}
                </div>
              </div>

              <button
                onClick={() => onFlyToTerminal?.(card.poi)}
                className="w-full py-2.5 rounded-xl bg-[#00001d] hover:bg-[#2f6fc4] text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Navigation className="w-3.5 h-3.5" />
                Open &amp; Navigate on Airport Map
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
