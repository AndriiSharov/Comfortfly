import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Building2, Search, ArrowRight, Info, Train } from 'lucide-react';

const AIRLINE_TERMINALS = [
  { airline: 'Lufthansa', code: 'LH', terminal: '1', concourse: 'A / B / Z', note: 'Schengen at Pier A; Non-Schengen / US at Z & B' },
  { airline: 'SWISS', code: 'LX', terminal: '1', concourse: 'A', note: 'Main Schengen pier' },
  { airline: 'Austrian Airlines', code: 'OS', terminal: '1', concourse: 'A', note: 'Terminal 1 Hall A check-in' },
  { airline: 'United Airlines', code: 'UA', terminal: '1', concourse: 'Z / B', note: 'Direct US departures' },
  { airline: 'Air Canada', code: 'AC', terminal: '1', concourse: 'Z / B', note: 'Terminal 1 Non-Schengen' },
  { airline: 'Turkish Airlines', code: 'TK', terminal: '1', concourse: 'B', note: 'Terminal 1 Hall B' },
  { airline: 'Singapore Airlines', code: 'SQ', terminal: '1', concourse: 'B / C', note: 'Terminal 1 long-haul' },
  { airline: 'Emirates', code: 'EK', terminal: '3', concourse: 'J', note: 'Former T2 carrier — now Terminal 3' },
  { airline: 'British Airways', code: 'BA', terminal: '3', concourse: 'J', note: 'Former T2 carrier — now Terminal 3' },
  { airline: 'Air France', code: 'AF', terminal: '3', concourse: 'H', note: 'Former T2 carrier — now Terminal 3' },
  { airline: 'KLM', code: 'KL', terminal: '3', concourse: 'H', note: 'Former T2 carrier — now Terminal 3' },
  { airline: 'Delta Air Lines', code: 'DL', terminal: '3', concourse: 'J', note: 'Former T2 carrier — now Terminal 3' },
  { airline: 'Qatar Airways', code: 'QR', terminal: '3', concourse: 'J', note: 'Former T2 carrier — now Terminal 3' },
  { airline: 'Condor', code: 'DE', terminal: '3', concourse: 'G / H / J', note: 'Operates from Terminal 3' },
  { airline: 'Iberia', code: 'IB', terminal: '3', concourse: 'H', note: 'Former T2 carrier — now Terminal 3' }
];

const TRANSIT_LINKS = [
  {
    name: 'SkyLine Shuttle (Terminal 1 ↔ Terminal 3)',
    sub: 'Free automated train every 2–3 minutes · 8 min ride between T1 & T3',
    where: 'T1 Level 3 / 4 · T3 Level 3',
    poi: { name: 'SkyLine Station Terminal 1', lat: 50.051569, lng: 8.572621, level: '3', terminal: '1', catName: 'Change of Terminal' }
  },
  {
    name: 'Regional & S-Bahn Station (Lines S8 / S9)',
    sub: '11 minutes to Frankfurt Central Station (Hauptbahnhof) & city center',
    where: 'Underground below Terminal 1 Hall B · Level U1',
    poi: { name: 'Regional Railway Station', lat: 50.051166, lng: 8.571503, level: 'U1', terminal: '1', catName: 'Train Station' }
  },
  {
    name: 'ICE High-Speed Rail Station (The Squaire)',
    sub: 'Long-distance trains across Germany & Europe + Hilton hotels',
    where: 'Connected to Terminal 1 via Level 3 Pedestrian Skywalk',
    poi: { name: 'Long-Distance Train Station', lat: 50.052936, lng: 8.569758, level: '3', terminal: '1', catName: 'Train Station' }
  },
  {
    name: 'Bus & Long-Distance Coach Terminal',
    sub: 'Local airport buses, FlixBus, and regional coach connections',
    where: 'Terminal 1 Arrivals Level 1 Forecourt & P36',
    poi: { name: 'Bus Station Terminal 1', lat: 50.05114, lng: 8.570615, level: '1', terminal: '1', catName: 'Bus Station' }
  }
];

export default function TerminalsGuide({ onFlyToTerminal, mobile = false }) {
  const { t } = useTranslation();
  const [view, setView] = useState('terminals'); // 'terminals' | 'transit' | 'airlines'
  const [airlineQuery, setAirlineQuery] = useState('');

  const matchedAirlines = useMemo(() => {
    const q = airlineQuery.trim().toLowerCase();
    if (!q) return AIRLINE_TERMINALS;
    return AIRLINE_TERMINALS.filter(
      a => a.airline.toLowerCase().includes(q) || a.code.toLowerCase().includes(q)
    );
  }, [airlineQuery]);

  return (
    <section
      className={
        mobile
          ? 'max-w-xl mx-auto px-4 py-6 pb-12 space-y-6'
          : 'max-w-5xl mx-auto px-6 py-10 space-y-8'
      }
    >
      <header className="space-y-5">
        <div className="space-y-1.5">
          <div className="text-[11px] font-mono-code uppercase tracking-wider text-slate-500 flex items-center gap-2">
            <Building2 className="w-3.5 h-3.5 text-[#a87c38]" />
            <span>{t('terminals.eyebrow')}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            {t('terminals.heading')}
          </h1>
          <p className="text-sm text-slate-600">
            {t('terminals.subheading')}
          </p>
        </div>

        {/* Quiet T2 -> T3 Notice */}
        <div className="border-l-2 border-[#a87c38] pl-3.5 text-xs text-slate-700 flex items-start gap-2">
          <Info className="w-4 h-4 text-[#a87c38] shrink-0 mt-0.5" />
          <span>
            <strong>{t('terminals.important')}</strong> {t('terminals.t2ClosedNotice')}
          </span>
        </div>

        {/* High-Contrast Underline Navigation */}
        <nav className="cf-tabbar">
          {[
            { id: 'terminals', label: t('terminals.tabTerminals') },
            { id: 'transit', label: t('terminals.tabTransit') },
            { id: 'airlines', label: t('terminals.tabAirlines') }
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

      {/* TAB 1: TERMINAL 1 VS TERMINAL 3 */}
      {view === 'terminals' && (
        <div key="terminals" className="cf-subtab-enter grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="border-b border-slate-100 pb-3">
                <span className="text-[11px] font-mono-code font-bold uppercase tracking-wider text-[#081f5c]">
                  {t('terminals.t1Eyebrow')}
                </span>
                <h2 className="font-display text-xl font-bold text-slate-900 mt-1">
                  {t('terminals.t1Headline')}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {t('terminals.t1Desc')}
                </p>
              </div>

              <dl className="space-y-2.5 text-xs">
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">{t('terminals.checkInSchengenGates')}</dt>
                  <dd className="font-semibold text-slate-900 text-right">{t('terminals.t1Level2')}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">{t('terminals.nonSchengenGates')}</dt>
                  <dd className="font-semibold text-slate-900 text-right">{t('terminals.t1Level3')}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">{t('terminals.arrivalsBaggage')}</dt>
                  <dd className="font-semibold text-slate-900 text-right">{t('terminals.t1Level1')}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">{t('terminals.trainsMedical')}</dt>
                  <dd className="font-semibold text-slate-900 text-right">{t('terminals.t1DirectAccess')}</dd>
                </div>
              </dl>
            </div>

            <button
              type="button"
              onClick={() =>
                onFlyToTerminal?.({
                  name: 'Terminal 1 Check-In Hall B',
                  lat: 50.050686,
                  lng: 8.57172,
                  level: '2',
                  terminal: '1',
                  catName: 'Terminal 1'
                })
              }
              className="text-xs font-semibold text-[#081f5c] hover:underline inline-flex items-center gap-1.5 cursor-pointer"
            >
              {t('terminals.openT1OnMap')} <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="border-b border-slate-100 pb-3">
                <span className="text-[11px] font-mono-code font-bold uppercase tracking-wider text-emerald-700">
                  {t('terminals.t3Eyebrow')}
                </span>
                <h2 className="font-display text-xl font-bold text-slate-900 mt-1">
                  {t('terminals.t3Headline')}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {t('terminals.t3Desc')}
                </p>
              </div>

              <dl className="space-y-2.5 text-xs">
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">{t('terminals.checkInFastBagDrop')}</dt>
                  <dd className="font-semibold text-slate-900 text-right">{t('terminals.t3Level3')}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">{t('terminals.schengenNonSchengen')}</dt>
                  <dd className="font-semibold text-slate-900 text-right">{t('terminals.t3Piers')}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">{t('terminals.arrivalsBaggage')}</dt>
                  <dd className="font-semibold text-slate-900 text-right">{t('terminals.t3Level1')}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">{t('terminals.skylineToT1')}</dt>
                  <dd className="font-semibold text-slate-900 text-right">{t('terminals.t3SkylineLevel')}</dd>
                </div>
              </dl>
            </div>

            <button
              type="button"
              onClick={() =>
                onFlyToTerminal?.({
                  name: 'Terminal 3 Check-In & Pier J',
                  lat: 50.029146,
                  lng: 8.581485,
                  level: '3',
                  terminal: '3',
                  catName: 'Terminal 3'
                })
              }
              className="text-xs font-semibold text-[#081f5c] hover:underline inline-flex items-center gap-1.5 cursor-pointer"
            >
              {t('terminals.openT3OnMap')} <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: TRAINS, SKYLINE & BUSES */}
      {view === 'transit' && (
        <div key="transit" className="cf-subtab-enter bg-white rounded-2xl border border-slate-200 divide-y divide-slate-200">
          {TRANSIT_LINKS.map(item => (
            <div key={item.name} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 font-display font-bold text-base text-slate-900">
                  <Train className="w-4 h-4 text-[#081f5c]" />
                  <span>{item.name}</span>
                </div>
                <p className="text-xs text-slate-600">{item.sub}</p>
                <p className="text-[11px] font-mono-code text-slate-400">{item.where}</p>
              </div>
              <button
                type="button"
                onClick={() => onFlyToTerminal?.(item.poi)}
                className="text-xs font-semibold text-[#081f5c] hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                {t('lostFound.showOnMap')} <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* TAB 3: WHICH TERMINAL IS MY AIRLINE? */}
      {view === 'airlines' && (
        <div key="airlines" className="cf-subtab-enter space-y-4">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={airlineQuery}
              onChange={e => setAirlineQuery(e.target.value)}
              placeholder={t('terminals.airlineSearchPlaceholder')}
              className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-white border border-slate-200 focus:border-[#081f5c] text-sm outline-none"
            />
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-200">
            {matchedAirlines.map(a => (
              <div key={a.code} className="p-4 sm:px-5 flex items-center justify-between gap-4 text-xs sm:text-sm">
                <div>
                  <div className="font-semibold text-slate-900">
                    {a.airline} <span className="font-mono-code text-slate-400">({a.code})</span>
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">{a.note}</div>
                </div>
                <div className="text-right shrink-0">
                  <span className="font-mono-code font-bold text-[#081f5c]">
                    {t('flightBoard.terminalN', { n: a.terminal })}
                  </span>
                  <div className="text-[11px] text-slate-400">{t('flightBoard.pier')} {a.concourse}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
