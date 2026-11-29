import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ShieldCheck, Navigation, CheckCircle2, ArrowRight, LocateFixed } from 'lucide-react';

const PASSPORT_GROUP_IDS = ['EU_EEA', 'RTP', 'NON_EU', 'SCHENGEN'];

export default function PassportControl({
  passportGroup = 'EU_EEA',
  preferredTerminal = '1',
  onNavigateToCheckpoint,
  mobile = false
}) {
  const { t } = useTranslation();
  const PASSPORT_GROUPS = PASSPORT_GROUP_IDS.map(id => ({
    id,
    label: t(`passport.groups.${id}.label`),
    hint: t(`passport.groups.${id}.hint`)
  }));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState('border'); // 'border' | 'security'
  const [selectedPassport, setSelectedPassport] = useState(passportGroup);
  const [currentTerminal, setCurrentTerminal] = useState(String(preferredTerminal || '1'));
  const [terminalFilter, setTerminalFilter] = useState('all');
  const [showStandby, setShowStandby] = useState(false);
  const [gpsMsg, setGpsMsg] = useState('');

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

  const isFastLane = selectedPassport === 'EU_EEA' || selectedPassport === 'RTP';

  const allSortedOpen = useMemo(() => {
    const list = (data?.checkpoints || []).filter(cp => cp.status !== 'STANDBY');
    return [...list].sort((a, b) => {
      const wa = isFastLane ? a.waitMinutesEu ?? 99 : a.waitMinutesNonEu ?? 99;
      const wb = isFastLane ? b.waitMinutesEu ?? 99 : b.waitMinutesNonEu ?? 99;
      return wa - wb;
    });
  }, [data, isFastLane]);

  const closestInCurrentTerminal = useMemo(
    () => allSortedOpen.find(c => String(c.terminal) === String(currentTerminal)) || allSortedOpen[0] || null,
    [allSortedOpen, currentTerminal]
  );

  const fastestOverall = useMemo(() => allSortedOpen[0] || null, [allSortedOpen]);

  const filteredCheckpoints = useMemo(() => {
    const list = data?.checkpoints || [];
    return list
      .filter(cp => {
        if (terminalFilter !== 'all' && String(cp.terminal) !== terminalFilter) return false;
        if (!showStandby && cp.status === 'STANDBY') return false;
        return true;
      })
      .sort((a, b) => {
        if (a.status === 'STANDBY' && b.status !== 'STANDBY') return 1;
        if (b.status === 'STANDBY' && a.status !== 'STANDBY') return -1;
        const wa = isFastLane ? a.waitMinutesEu ?? 99 : a.waitMinutesNonEu ?? 99;
        const wb = isFastLane ? b.waitMinutesEu ?? 99 : b.waitMinutesNonEu ?? 99;
        return wa - wb;
      });
  }, [data, terminalFilter, showStandby, isFastLane]);

  const detectTerminalGps = () => {
    setGpsMsg('');
    if (!navigator.geolocation) {
      setGpsMsg(t('passport.gpsUnavailable'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      pos => {
        const { latitude } = pos.coords;
        const term = latitude < 50.039 ? '3' : '1';
        setCurrentTerminal(term);
        setTerminalFilter(term);
        setGpsMsg(t('passport.terminalDetected', { terminal: term }));
      },
      () => setGpsMsg(t('passport.gpsDenied'))
    );
  };

  return (
    <section
      className={
        mobile
          ? 'max-w-xl mx-auto px-4 py-6 pb-12 space-y-6'
          : 'max-w-5xl mx-auto px-6 py-10 space-y-8'
      }
    >
      {/* Clear Editorial Header + High-Contrast Underline Tabs */}
      <header className="space-y-5">
        <div className="space-y-1.5">
          <div className="text-[11px] font-mono-code uppercase tracking-wider text-emerald-700 flex items-center gap-2">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{t('passport.eyebrow')}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            {t('passport.heading')}
          </h1>
          <p className="text-sm text-slate-600">
            {t('passport.subheading')}
          </p>
        </div>

        <nav className="cf-tabbar">
          <button
            type="button"
            onClick={() => setView('border')}
            data-active={view === 'border'}
            className="cf-tab"
          >
            {t('passport.tabCheckpoints')}
          </button>
          <button
            type="button"
            onClick={() => setView('security')}
            data-active={view === 'security'}
            className="cf-tab"
          >
            {t('passport.tabSecurity')}
          </button>
        </nav>
      </header>

      {/* TAB 1: BORDER CHECKPOINTS */}
      {view === 'border' && (
        <div key="border" className="cf-subtab-enter space-y-6">
          {/* Step 1: Passport Choice + Current Terminal */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-semibold text-slate-800">
                {t('passport.step1')}
              </span>

              <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
                <span className="text-slate-500">{t('passport.yourTerminal')}</span>
                {['1', '3'].map(tm => (
                  <button
                    key={tm}
                    type="button"
                    onClick={() => {
                      setCurrentTerminal(tm);
                      setTerminalFilter(tm);
                    }}
                    className={`pb-0.5 cursor-pointer transition ${
                      currentTerminal === tm
                        ? 'text-[#081f5c] font-bold border-b-2 border-[#081f5c]'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t('flightBoard.terminalN', { n: tm })}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={detectTerminalGps}
                  className="text-[#081f5c] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <LocateFixed className="w-3.5 h-3.5" />
                  GPS
                </button>
              </div>
            </div>

            {gpsMsg && <div className="text-xs text-[#081f5c] font-medium">{gpsMsg}</div>}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {PASSPORT_GROUPS.map(pg => {
                const active = selectedPassport === pg.id;
                return (
                  <button
                    key={pg.id}
                    type="button"
                    onClick={() => setSelectedPassport(pg.id)}
                    className={`p-3.5 rounded-xl border text-left transition cursor-pointer ${
                      active
                        ? 'bg-white border-[#081f5c] ring-1 ring-[#081f5c]'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="font-semibold text-xs text-slate-900">{pg.label}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{pg.hint}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Closest Terminal Checkpoint + Fastest Overall */}
          {selectedPassport === 'SCHENGEN' ? (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              <div className="space-y-1 text-sm text-emerald-950">
                <div className="font-bold">{t('passport.noControlRequired')}</div>
                <p className="text-xs text-emerald-900 leading-relaxed">
                  {t('passport.schengenDesc', { terminal: currentTerminal, area: currentTerminal === '1' ? t('passport.concourseA') : t('passport.pierH') })}
                </p>
              </div>
            </div>
          ) : (
            (closestInCurrentTerminal || fastestOverall) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {closestInCurrentTerminal && (
                  <div className="bg-white rounded-2xl border border-[#081f5c]/40 p-5 flex flex-col justify-between gap-4">
                    <div className="space-y-1">
                      <div className="text-[11px] font-mono-code font-bold uppercase tracking-wider text-[#081f5c]">
                        {t('passport.closestToYou')} · {t('flightBoard.terminalN', { n: closestInCurrentTerminal.terminal })}
                      </div>
                      <h2 className="font-display text-lg font-bold text-slate-900">
                        {closestInCurrentTerminal.name}
                      </h2>
                      <p className="text-sm text-slate-600">
                        {t('passport.estimatedWait')}{' '}
                        <strong className="text-slate-900">
                          {isFastLane
                            ? `${closestInCurrentTerminal.waitMinutesEu} min`
                            : `${closestInCurrentTerminal.waitMinutesNonEu} min`}
                        </strong>{' '}
                        · {t('flightBoard.pier')} {closestInCurrentTerminal.pier}, {t('sos.level')} {closestInCurrentTerminal.level}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onNavigateToCheckpoint?.(closestInCurrentTerminal)}
                      className="self-start px-4 py-2 rounded-lg bg-[#081f5c] hover:bg-[#14327a] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      {t('passport.guideMeHere')}
                    </button>
                  </div>
                )}

                {fastestOverall && (
                  <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-4">
                    <div className="space-y-1">
                      <div className="text-[11px] font-mono-code font-semibold uppercase tracking-wider text-emerald-700">
                        {t('passport.shortestWaitOverall')} · {t('flightBoard.terminalN', { n: fastestOverall.terminal })}
                      </div>
                      <h2 className="font-display text-lg font-bold text-slate-900">
                        {fastestOverall.name}
                      </h2>
                      <p className="text-sm text-slate-600">
                        {t('passport.estimatedWait')}{' '}
                        <strong className="text-slate-900">
                          {isFastLane
                            ? `${fastestOverall.waitMinutesEu} min`
                            : `${fastestOverall.waitMinutesNonEu} min`}
                        </strong>{' '}
                        · {t('flightBoard.terminalN', { n: fastestOverall.terminal })}, {t('flightBoard.pier')} {fastestOverall.pier}, {t('sos.level')} {fastestOverall.level}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onNavigateToCheckpoint?.(fastestOverall)}
                      className="text-xs font-semibold text-[#081f5c] hover:underline inline-flex items-center gap-1 cursor-pointer self-start"
                    >
                      {t('passport.guideMeHere')} <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            )
          )}

          {/* Step 3: Clean Scannable List */}
          {selectedPassport !== 'SCHENGEN' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-4 font-semibold">
                  <span className="text-slate-500">{t('passport.show')}</span>
                  {['all', '1', '3'].map(tm => (
                    <button
                      key={tm}
                      type="button"
                      onClick={() => setTerminalFilter(tm)}
                      className={`pb-0.5 cursor-pointer transition ${
                        terminalFilter === tm
                          ? 'text-[#081f5c] font-bold border-b-2 border-[#081f5c]'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tm === 'all' ? t('flightBoard.allTerminals') : t('flightBoard.terminalN', { n: tm })}
                    </button>
                  ))}
                </div>

                <label className="inline-flex items-center gap-1.5 text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showStandby}
                    onChange={e => setShowStandby(e.target.checked)}
                    className="accent-[#081f5c]"
                  />
                  <span>{t('passport.showStandby')}</span>
                </label>
              </div>

              {loading ? (
                <div className="py-10 text-center text-sm text-slate-500">{t('passport.loadingWaitTimes')}</div>
              ) : (
                <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-200">
                  {filteredCheckpoints.map(cp => {
                    const isStandby = cp.status === 'STANDBY';
                    const waitVal = isFastLane ? cp.waitMinutesEu : cp.waitMinutesNonEu;
                    return (
                      <div
                        key={cp.id}
                        className={`p-4 sm:px-5 flex items-center justify-between gap-4 ${
                          isStandby ? 'opacity-55' : ''
                        }`}
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2.5 flex-wrap">
                            <span className="font-display font-bold text-sm text-slate-900">
                              {cp.name}
                            </span>
                            <span className="text-[11px] font-mono-code text-slate-500">
                              T{cp.terminal} · {t('flightBoard.pier')} {cp.pier} · {t('sos.level')} {cp.level}
                            </span>
                            <span
                              className={`text-[10px] font-semibold uppercase ${
                                cp.status === 'OPEN'
                                  ? 'text-emerald-700'
                                  : cp.status === 'BUSY'
                                  ? 'text-amber-700'
                                  : 'text-slate-500'
                              }`}
                            >
                              {cp.status}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 truncate">{cp.directionsHint}</p>
                        </div>

                        <div className="flex items-center gap-5 shrink-0">
                          {!isStandby && (
                            <div className="text-right">
                              <div className="font-display font-bold text-base text-slate-900">
                                {waitVal} min
                              </div>
                              <div className="text-[10px] text-slate-500">
                                {isFastLane ? t('passport.eGatesOpen', { count: cp.easypassLanesOpen }) : t('passport.desksOpen', { count: cp.staffedBoothsOpen })}
                              </div>
                            </div>
                          )}

                          <button
                            type="button"
                            onClick={() => onNavigateToCheckpoint?.(cp)}
                            className="text-xs font-semibold text-[#081f5c] hover:underline inline-flex items-center gap-1 cursor-pointer"
                          >
                            {t('passport.route')} <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: SECURITY CHECKPOINTS (SMARTWAY) */}
      {view === 'security' && (
        <div key="security" className="cf-subtab-enter space-y-4">
          <p className="text-sm text-slate-600">
            {t('passport.smartWayDesc')}
          </p>

          <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-200">
            {(data?.smartWay || []).map(sw => (
              <div key={sw.id} className="p-4 sm:px-5 flex items-center justify-between gap-4">
                <div>
                  <div className="font-display font-bold text-sm text-slate-900">{sw.name}</div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {t('flightBoard.terminalN', { n: sw.terminal })} · {t('sos.level')} {sw.level}
                  </div>
                </div>
                <div className="flex items-center gap-5 shrink-0">
                  <span className="font-display font-bold text-sm text-emerald-700">
                    ~{sw.waitMinutes} min
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigateToCheckpoint?.(sw)}
                    className="text-xs font-semibold text-[#081f5c] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    {t('passport.route')} <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
