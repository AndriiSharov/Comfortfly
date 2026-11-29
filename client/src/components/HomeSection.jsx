import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  PlaneTakeoff, PlaneLanding, Map, Luggage, ShieldCheck, UserCheck,
  ArrowRight, Search, ChevronDown, Radar, Building2, Ticket, CarFront, PackageSearch
} from 'lucide-react';

function clamp(v, min = 0, max = 1) {
  return Math.max(min, Math.min(max, v));
}

function smoothstep(t) {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

export default function HomeSection({
  flights = [],
  pois = [],
  onSelectTab,
  onLocateGate,
  onNavVisibilityChange,
  theme = 'light'
}) {
  const { t } = useTranslation();
  const isDark = theme === 'dark';
  const [heroMode, setHeroMode] = useState('dep');
  const [flightQuery, setFlightQuery] = useState('');
  const [scrollProgress, setScrollProgress] = useState(0);
  const [fraClock, setFraClock] = useState(() =>
    new Date().toLocaleTimeString('en-GB', {
      timeZone: 'Europe/Berlin',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    })
  );
  const trackRef = useRef(null);
  const lastNavVisibleRef = useRef(false);

  useEffect(() => {
    const id = setInterval(() => {
      setFraClock(
        new Date().toLocaleTimeString('en-GB', {
          timeZone: 'Europe/Berlin',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false
        })
      );
    }, 15000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    let rafId = 0;

    const updateScroll = () => {
      const el = trackRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const totalTravel = Math.max(1, el.offsetHeight - window.innerHeight);
      const raw = clamp((-rect.top) / totalTravel, 0, 1);
      setScrollProgress(raw);

      const currentRise = smoothstep((raw - 0.48) / 0.48);
      const shouldShowNav = currentRise >= 0.38;
      if (shouldShowNav !== lastNavVisibleRef.current) {
        lastNavVisibleRef.current = shouldShowNav;
        onNavVisibilityChange?.(shouldShowNav);
      }
    };

    const onScroll = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(updateScroll);
    };

    updateScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [onNavVisibilityChange]);

  const jumpToHeroContent = () => {
    const el = trackRef.current;
    if (!el) return;
    const targetY = el.offsetTop + el.offsetHeight - window.innerHeight;
    window.scrollTo({ top: Math.max(0, targetY), behavior: 'smooth' });
  };

  const p = scrollProgress;
  const planeReveal = smoothstep(p / 0.52);
  const fadeOut = smoothstep((p - 0.54) / 0.38);
  const riseProgress = smoothstep((p - 0.48) / 0.48);
  const planeAndCloudsOpacity = 1 - fadeOut;
  const heroFadeOpacity = clamp(riseProgress * 1.45, 0, 1);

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
    .slice(0, 4);

  const formatTime = iso => {
    if (!iso) return '--:--';
    const d = new Date(iso);
    return isNaN(d.getTime())
      ? iso.slice(11, 16)
      : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  };

  const locateFlightGate = f => {
    const g = `gate ${f.gate}`.toLowerCase();
    const poi =
      pois.find(p => p.name.toLowerCase() === g) ||
      pois.find(p => String(p.terminal) === String(f.terminal) && p.pier === f.concourse) ||
      pois[0];
    if (poi) onLocateGate?.(poi);
  };

  const services = [
    { id: 'map', icon: Map, title: t('home.services.map.title'), desc: t('home.services.map.desc') },
    { id: 'flights', icon: Radar, title: t('home.services.flights.title'), desc: t('home.services.flights.desc') },
    { id: 'luggage', icon: Luggage, title: t('home.services.luggage.title'), desc: t('home.services.luggage.desc') },
    { id: 'lost-found', icon: PackageSearch, title: t('home.services.lostFound.title'), desc: t('home.services.lostFound.desc') },
    { id: 'parking', icon: CarFront, title: t('home.services.parking.title'), desc: t('home.services.parking.desc') },
    { id: 'tickets', icon: Ticket, title: t('home.services.tickets.title'), desc: t('home.services.tickets.desc') },
    { id: 'passport', icon: ShieldCheck, title: t('home.services.passport.title'), desc: t('home.services.passport.desc') },
    { id: 'terminals', icon: Building2, title: t('home.services.terminals.title'), desc: t('home.services.terminals.desc') },
    { id: 'cabinet', icon: UserCheck, title: t('home.services.cabinet.title'), desc: t('home.services.cabinet.desc') }
  ];

  return (
    <div className="pb-20">
      {/* Scroll-Driven Sky Reveal -> Minimal Calm Main Hero */}
      <section ref={trackRef} className="relative h-[230vh]">
        <div className="sticky top-0 h-screen min-h-[560px] w-full overflow-hidden flex items-center">
          <div
            className="absolute inset-0"
            style={{
              background: 'linear-gradient(180deg, #163963 0%, #376ca0 48%, #85b0d4 84%, #dce8f2 100%)'
            }}
          />

          <div
            className="absolute -top-24 -left-24 w-[620px] h-[620px] rounded-full pointer-events-none"
            style={{
              opacity: planeAndCloudsOpacity * 0.8,
              background: 'radial-gradient(circle, rgba(255,250,240,0.4) 0%, rgba(255,255,255,0) 70%)'
            }}
          />

          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background: isDark ? '#0c1726' : '#f6f4ef',
              opacity: fadeOut * 0.75
            }}
          />

          {/* Plane & Clouds Stage */}
          <div
            className="absolute inset-0 flex items-center justify-center pointer-events-none select-none overflow-hidden"
            style={{ opacity: planeAndCloudsOpacity }}
          >
            <div className="relative w-full max-w-6xl h-full flex items-center justify-center">
              <img
                src="/assets/cloud1.png"
                alt=""
                draggable={false}
                className="absolute w-[62vw] max-w-[680px]"
                style={{
                  left: '2%',
                  top: '5%',
                  opacity: 0.92 - planeReveal * 0.25,
                  transform: `translate3d(${10 - planeReveal * 85}px, ${planeReveal * 22}px, 0) scale(${1 + planeReveal * 0.06})`
                }}
              />
              <img
                src="/assets/cloud2.png"
                alt=""
                draggable={false}
                className="absolute w-[56vw] max-w-[640px]"
                style={{
                  right: '5%',
                  top: '14%',
                  opacity: 0.88 - planeReveal * 0.3,
                  transform: `translate3d(${-15 + planeReveal * 120}px, ${10 + planeReveal * 25}px, 0) scale(${0.98 + planeReveal * 0.06})`
                }}
              />
              <img
                src="/assets/plane.png"
                alt="Comfortfly aircraft emerging from clouds"
                draggable={false}
                className="relative z-10 w-[85vw] max-w-[900px] drop-shadow-[0_24px_36px_rgba(12,23,38,0.28)]"
                style={{
                  transform: `translate3d(${72 - planeReveal * 100 - fadeOut * 40}px, ${45 - planeReveal * 62 - fadeOut * 36}px, 0) scale(${0.92 + planeReveal * 0.11})`
                }}
              />
              <img
                src="/assets/cloud2.png"
                alt=""
                draggable={false}
                className="absolute z-20 w-[74vw] max-w-[820px]"
                style={{
                  right: '-6%',
                  bottom: '2%',
                  opacity: clamp(1 - planeReveal * 0.92, 0, 1),
                  transform: `translate3d(${-75 + planeReveal * 350}px, ${-42 + planeReveal * 185}px, 0) scale(${1.08 + planeReveal * 0.12})`
                }}
              />
              <img
                src="/assets/cloud1.png"
                alt=""
                draggable={false}
                className="absolute z-20 w-[56vw] max-w-[640px]"
                style={{
                  left: '-6%',
                  bottom: '-6%',
                  opacity: clamp(0.96 - planeReveal * 0.92, 0, 1),
                  transform: `translate3d(${35 - planeReveal * 290}px, ${-50 + planeReveal * 195}px, 0) scale(${1.06 + planeReveal * 0.1})`
                }}
              />
            </div>

            <div
              className="absolute inset-x-0 bottom-0 h-44 pointer-events-none"
              style={{
                background: isDark
                  ? 'linear-gradient(to bottom, rgba(12,23,38,0) 0%, rgba(12,23,38,0.6) 100%)'
                  : 'linear-gradient(to bottom, rgba(246,244,239,0) 0%, rgba(246,244,239,0.62) 100%)',
                opacity: clamp(0.25 + riseProgress * 0.75, 0, 1)
              }}
            />

            <div
              className="absolute bottom-6 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-2 pointer-events-auto"
              style={{ opacity: clamp(1 - riseProgress * 2.4, 0, 1) }}
            >
              <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-[#081f5c]/75 backdrop-blur-md border border-white/20 text-white text-xs font-medium shadow-lg">
                <ChevronDown className="w-4 h-4 text-[#c9994a] animate-bounce" />
                <span>
                  {planeReveal < 0.85
                    ? t('home.scrollReveal', { pct: Math.round(planeReveal * 100) })
                    : t('home.continueScrolling')}
                </span>
                <button
                  onClick={jumpToHeroContent}
                  className="ml-1 px-2.5 py-0.5 rounded-full bg-white text-[#081f5c] font-semibold text-[11px] cursor-pointer transition"
                >
                  {t('home.skip')}
                </button>
              </div>
            </div>
          </div>

          {/* Layer 5: Serene, Minimal Main Hero */}
          <div
            className="absolute inset-0 z-30 flex items-center"
            style={{
              opacity: heroFadeOpacity,
              transform: `translate3d(0, ${(1 - riseProgress) * 100}%, 0)`,
              pointerEvents: riseProgress > 0.25 ? 'auto' : 'none'
            }}
          >
            <div
              className="absolute inset-x-0 -top-[278px] h-[280px] pointer-events-none"
              style={{
                background: isDark
                  ? 'linear-gradient(to bottom, rgba(12,23,38,0) 0%, rgba(12,23,38,0.6) 65%, #0c1726 100%)'
                  : 'linear-gradient(to bottom, rgba(246,244,239,0) 0%, rgba(246,244,239,0.65) 65%, #f6f4ef 100%)'
              }}
            />

            <div
              className="w-full h-full flex items-center overflow-y-auto relative pt-20 pb-10"
              style={{
                backgroundColor: isDark ? '#0c1726' : '#f6f4ef'
              }}
            >
              {/* Whisper-quiet background airport silhouette */}
              <div className="absolute inset-0 pointer-events-none overflow-hidden">
                <img
                  src="/assets/fra-apron.jpg"
                  alt=""
                  className="w-full h-full object-cover object-center"
                  style={{ opacity: isDark ? 0.08 : 0.06 }}
                />
              </div>

              <div
                className={`max-w-7xl mx-auto px-6 py-8 w-full relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center ${
                  isDark ? 'text-[#efede8]' : 'text-[#162236]'
                }`}
              >
                {/* Left Column: Calm Editorial Focus — Only 1 Primary CTA */}
                <div className="lg:col-span-6 space-y-6">
                  <div className="flex items-center gap-2.5 text-xs font-mono-code tracking-wider uppercase opacity-70">
                    <span className="w-2 h-2 rounded-full bg-[#2b6e5b]" />
                    <span>{t('home.liveClock', { time: fraClock })}</span>
                  </div>

                  <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight leading-[1.08]">
                    {t('home.heroTitlePrefix')}{' '}
                    <span className={isDark ? 'text-[#c9a059]' : 'text-[#081f5c]'}>
                      {t('home.heroTitleHighlight')}
                    </span>
                  </h1>

                  <p
                    className={`text-base sm:text-lg leading-relaxed max-w-lg ${
                      isDark ? 'text-slate-300' : 'text-[#5b6676]'
                    }`}
                  >
                    {t('home.heroDesc')}
                  </p>

                  <div className="flex flex-wrap items-center gap-6 pt-2">
                    <button
                      onClick={() => onSelectTab('map')}
                      className={`px-6 py-3 rounded-lg font-semibold text-sm inline-flex items-center gap-2 transition cursor-pointer ${
                        isDark
                          ? 'bg-[#244b85] hover:bg-[#2d599b] text-white'
                          : 'bg-[#081f5c] hover:bg-[#14327a] text-white'
                      }`}
                    >
                      <Map className="w-4 h-4" />
                      {t('home.openMap')}
                    </button>

                    <button
                      onClick={() => onSelectTab('flights')}
                      className={`text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition ${
                        isDark ? 'text-slate-200 hover:text-white' : 'text-[#081f5c] hover:opacity-75'
                      }`}
                    >
                      <span>{t('home.viewLiveFlights')}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Right Column: Clean Minimalist Live Flight Board */}
                <div
                  className={`lg:col-span-6 rounded-2xl border p-5 sm:p-6 space-y-4 ${
                    isDark
                      ? 'bg-[#122136]/90 border-[#253b59] text-[#efede8]'
                      : 'bg-[#fdfcfa] border-[#dedad0] text-[#162236]'
                  }`}
                >
                  <div className="flex items-end justify-between gap-3 border-b border-slate-200">
                    <div className="flex items-stretch gap-5">
                      <button
                        onClick={() => setHeroMode('dep')}
                        data-active={heroMode === 'dep'}
                        className="cf-tab inline-flex items-center gap-1.5"
                      >
                        <PlaneTakeoff className="w-4 h-4" />
                        {t('home.departures')}
                      </button>
                      <button
                        onClick={() => setHeroMode('arr')}
                        data-active={heroMode === 'arr'}
                        className="cf-tab inline-flex items-center gap-1.5"
                      >
                        <PlaneLanding className="w-4 h-4" />
                        {t('home.arrivals')}
                      </button>
                    </div>

                    <button
                      onClick={() => onSelectTab('flights')}
                      className="pb-3 text-xs font-semibold text-[#081f5c] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      {t('home.allFlights')} <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={flightQuery}
                      onChange={e => setFlightQuery(e.target.value)}
                      placeholder={t('home.searchPlaceholder', { mode: heroMode === 'dep' ? t('home.departures') : t('home.arrivals') })}
                      className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-slate-50 border border-slate-200 focus:bg-white text-sm outline-none transition"
                    />
                  </div>

                  <div key={heroMode} className="cf-subtab-enter divide-y divide-slate-100">
                    {quickFlights.map(f => (
                      <div key={f.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                        <div className="flex items-center gap-3.5 min-w-0">
                          <span className="font-mono-code font-semibold w-12 shrink-0">
                            {f.hasTimeChange ? formatTime(f.actualTime || f.estimatedTime) : formatTime(f.scheduledTime)}
                          </span>
                          <div className="min-w-0">
                            <div className="font-semibold truncate">
                              {f.flightNumber} · {f.city}
                            </div>
                            <div className="text-xs text-slate-500 truncate">
                              T{f.terminal} · {t('home.gate')} {f.gate || f.concourse} · {f.punctualityLabel || t('home.onTime')}
                            </div>
                          </div>
                        </div>

                        <button
                          onClick={() => locateFlightGate(f)}
                          className="text-xs font-semibold text-blue-700 hover:underline shrink-0 cursor-pointer"
                        >
                          {t('home.gate')}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Open Un-Boxed Services Directory */}
      <section className="max-w-7xl mx-auto px-6 pt-16 pb-14 space-y-8">
        <div className="max-w-xl space-y-2">
          <div className="text-xs font-mono-code uppercase tracking-wider text-slate-500">
            {t('home.directoryEyebrow')}
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            {t('home.directoryTitle')}
          </h2>
        </div>

        <div
          className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t ${
            isDark ? 'border-[#253b59]' : 'border-[#dedad0]'
          }`}
        >
          {services.map(item => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => onSelectTab(item.id)}
                className={`group text-left py-6 pr-6 pl-1 sm:px-5 border-b transition cursor-pointer flex flex-col justify-between gap-4 ${
                  isDark
                    ? 'border-[#253b59] hover:bg-[#122136]/60'
                    : 'border-[#dedad0] hover:bg-[#fdfcfa]'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Icon className={`w-5 h-5 ${isDark ? 'text-[#c9a059]' : 'text-[#081f5c]'}`} />
                    <ArrowRight className="w-4 h-4 opacity-0 group-hover:opacity-70 group-hover:translate-x-0.5 transition" />
                  </div>
                  <h3 className="font-display font-bold text-base">{item.title}</h3>
                  <p className={`text-xs leading-relaxed ${isDark ? 'text-slate-400' : 'text-[#5b6676]'}`}>
                    {item.desc}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Open Editorial Highlights (Terminals & Connections) */}
      <section className="max-w-7xl mx-auto px-6 pt-6 pb-8">
        <div
          className={`grid grid-cols-1 lg:grid-cols-2 gap-10 pt-12 border-t ${
            isDark ? 'border-[#253b59]' : 'border-[#dedad0]'
          }`}
        >
          <article className="space-y-4">
            <div className="aspect-[16/9] rounded-xl overflow-hidden bg-slate-200">
              <img
                src="/assets/fra-terminal3.jpg"
                alt="Frankfurt Airport Terminal 3"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="space-y-2">
              <div className="text-xs font-mono-code uppercase tracking-wider text-slate-500">
                {t('home.terminalsEyebrow')}
              </div>
              <h3 className="font-display text-xl font-bold">
                {t('home.terminalsHeadline')}
              </h3>
              <p className={`text-sm leading-relaxed ${isDark ? 'text-slate-300' : 'text-[#5b6676]'}`}>
                {t('home.terminalsDesc')}
              </p>
              <button
                onClick={() => onSelectTab('terminals')}
                className={`pt-1 text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                  isDark ? 'text-[#c9a059]' : 'text-[#081f5c]'
                } hover:underline`}
              >
                {t('home.exploreTerminalGuide')} <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </article>

          <article className="space-y-4">
            <div className="aspect-[16/9] rounded-xl overflow-hidden bg-slate-200">
              <img
                src="/assets/fra-apron.jpg"
                alt="Frankfurt Airport Apron and Connections"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="space-y-2">
              <div className="text-xs font-mono-code uppercase tracking-wider text-slate-500">
                {t('home.railEyebrow')}
              </div>
              <h3 className="font-display text-xl font-bold">
                {t('home.railHeadline')}
              </h3>
              <p className={`text-sm leading-relaxed ${isDark ? 'text-slate-300' : 'text-[#5b6676]'}`}>
                {t('home.railDesc')}
              </p>
              <div className="pt-1 flex flex-wrap gap-6">
                <button
                  onClick={() => onSelectTab('passport')}
                  className={`text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                    isDark ? 'text-[#c9a059]' : 'text-[#081f5c]'
                  } hover:underline`}
                >
                  {t('nav.passport')} <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  onClick={() =>
                    onLocateGate?.({
                      name: 'Frankfurt Airport Long-Distance Station (The Squaire)',
                      lat: 50.05318,
                      lng: 8.56994,
                      level: '3',
                      terminal: '1',
                      catName: 'ICE Rail'
                    })
                  }
                  className={`text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                    isDark ? 'text-[#c9a059]' : 'text-[#081f5c]'
                  } hover:underline`}
                >
                  {t('home.locateIceRailHub')} <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </article>
        </div>
      </section>
    </div>
  );
}
