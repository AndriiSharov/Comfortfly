import React, { useEffect, useState } from 'react';
import { Plane, FastForward } from 'lucide-react';

/**
 * Launch animation per plane animatiion.txt + reference images:
 * 1. Plane starts partially hidden behind foreground cumulus clouds.
 * 2. Over the first ~2.8s, clouds part and the plane glides forward-up until fully visible.
 * 3. Plane & clouds smoothly fade out (~1.1s), unveiling the main Frankfurt Airport site.
 */
export default function CloudPlaneIntro({ visible, onComplete }) {
  const [phase, setPhase] = useState('hidden'); // hidden -> emerging -> full -> fading -> done

  useEffect(() => {
    if (!visible) {
      setPhase('done');
      return;
    }
    setPhase('hidden');

    const t1 = setTimeout(() => setPhase('emerging'), 60);
    const t2 = setTimeout(() => setPhase('full'), 1900);
    const t3 = setTimeout(() => setPhase('fading'), 3100);
    const t4 = setTimeout(() => {
      setPhase('done');
      onComplete?.();
    }, 4250);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  }, [visible]);

  if (!visible || phase === 'done') return null;

  const isEmerging = phase === 'emerging' || phase === 'full' || phase === 'fading';
  const isFull = phase === 'full' || phase === 'fading';
  const isFading = phase === 'fading';

  return (
    <div
      className="fixed inset-0 z-[120] overflow-hidden select-none flex items-center justify-center"
      style={{
        background: 'linear-gradient(180deg, #0b3c78 0%, #2778c7 46%, #7dc0f0 84%, #eef6fc 100%)',
        opacity: isFading ? 0 : 1,
        transition: 'opacity 1100ms cubic-bezier(0.4, 0, 0.2, 1)',
        pointerEvents: isFading ? 'none' : 'auto'
      }}
      aria-label="Frankfurt Airport Sky Launch Intro"
    >
      {/* Sun atmospheric glow */}
      <div
        className="absolute -top-24 -left-24 w-[620px] h-[620px] rounded-full pointer-events-none"
        style={{
          background: 'radial-gradient(circle, rgba(255,252,235,0.45) 0%, rgba(255,255,255,0) 70%)'
        }}
      />

      {/* Top subtle FRA badge */}
      <div
        className="absolute top-6 left-6 sm:top-8 sm:left-10 z-30 flex items-center gap-3 text-white"
        style={{
          opacity: isFading ? 0 : isEmerging ? 1 : 0.7,
          transform: isEmerging ? 'translateY(0)' : 'translateY(-8px)',
          transition: 'all 900ms ease-out'
        }}
      >
        <div className="w-10 h-10 rounded-xl bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center shadow-lg">
          <Plane className="w-5 h-5 text-amber-300" />
        </div>
        <div>
          <div className="text-xs uppercase tracking-[0.22em] text-sky-100 font-semibold">Flughafen Frankfurt am Main</div>
          <div className="font-display text-lg font-bold tracking-tight">Frankfurt Airport · FRA</div>
        </div>
      </div>

      {/* Skip Intro Button */}
      <button
        onClick={() => {
          setPhase('fading');
          setTimeout(() => {
            setPhase('done');
            onComplete?.();
          }, 350);
        }}
        className="absolute top-6 right-6 sm:top-8 sm:right-10 z-40 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-slate-950/35 hover:bg-slate-950/55 text-white text-xs font-semibold backdrop-blur-md border border-white/25 transition cursor-pointer"
      >
        <span>Skip Intro</span>
        <FastForward className="w-3.5 h-3.5" />
      </button>

      {/* Main sky composition stage */}
      <div className="relative w-full max-w-6xl h-[82vh] max-h-[760px] mx-auto flex items-center justify-center">
        {/* Background cloud layer behind plane */}
        <img
          src="/assets/cloud1.png"
          alt=""
          draggable={false}
          className="absolute w-[62vw] max-w-[700px] pointer-events-none"
          style={{
            left: '3%',
            top: '6%',
            opacity: isFading ? 0 : isFull ? 0.65 : 0.92,
            transform: isFull
              ? 'translate3d(-70px, 18px, 0) scale(1.06)'
              : isEmerging
                ? 'translate3d(-25px, 8px, 0) scale(1.02)'
                : 'translate3d(10px, 0px, 0) scale(1)',
            transition: 'transform 2600ms cubic-bezier(0.22, 1, 0.36, 1), opacity 1400ms ease'
          }}
        />

        <img
          src="/assets/cloud2.png"
          alt=""
          draggable={false}
          className="absolute w-[56vw] max-w-[660px] pointer-events-none"
          style={{
            right: '6%',
            top: '18%',
            opacity: isFading ? 0 : isFull ? 0.55 : 0.88,
            transform: isFull
              ? 'translate3d(110px, 35px, 0) scale(1.04)'
              : isEmerging
                ? 'translate3d(40px, 15px, 0) scale(1)'
                : 'translate3d(-15px, 10px, 0) scale(0.98)',
            transition: 'transform 2600ms cubic-bezier(0.22, 1, 0.36, 1), opacity 1400ms ease'
          }}
        />

        {/* Hero Aircraft (climbing upward-left out of the clouds) */}
        <img
          src="/assets/plane.png"
          alt="Commercial airliner climbing through clouds"
          draggable={false}
          className="relative z-10 w-[86vw] max-w-[920px] drop-shadow-[0_28px_40px_rgba(6,28,64,0.28)] pointer-events-none"
          style={{
            opacity: isFading ? 0 : 1,
            transform: isFading
              ? 'translate3d(-55px, -34px, 0) scale(1.05)'
              : isFull
                ? 'translate3d(-26px, -16px, 0) scale(1.02)'
                : isEmerging
                  ? 'translate3d(12px, 8px, 0) scale(0.98)'
                  : 'translate3d(68px, 42px, 0) scale(0.93)',
            transition: 'transform 2500ms cubic-bezier(0.16, 1, 0.3, 1), opacity 1000ms ease'
          }}
        />

        {/* Foreground Cumulus Cloud Bank 1 — starts obscuring right/mid fuselage & tail, then parts away */}
        <img
          src="/assets/cloud2.png"
          alt=""
          draggable={false}
          className="absolute z-20 w-[72vw] max-w-[820px] pointer-events-none"
          style={{
            right: '-6%',
            bottom: '4%',
            opacity: isFading ? 0 : isFull ? 0.08 : isEmerging ? 0.72 : 1,
            transform: isFull
              ? 'translate3d(260px, 130px, 0) scale(1.16)'
              : isEmerging
                ? 'translate3d(110px, 45px, 0) scale(1.06)'
                : 'translate3d(-65px, -35px, 0) scale(1.08)',
            transition: 'transform 2400ms cubic-bezier(0.22, 1, 0.36, 1), opacity 2100ms ease-out'
          }}
        />

        {/* Foreground Cloud Bank 2 — lower-left soft mist that clears as the jet breaks free */}
        <img
          src="/assets/cloud1.png"
          alt=""
          draggable={false}
          className="absolute z-20 w-[56vw] max-w-[640px] pointer-events-none"
          style={{
            left: '-6%',
            bottom: '-4%',
            opacity: isFading ? 0 : isFull ? 0.05 : isEmerging ? 0.52 : 0.96,
            transform: isFull
              ? 'translate3d(-240px, 140px, 0) scale(1.15)'
              : isEmerging
                ? 'translate3d(-90px, 55px, 0) scale(1.05)'
                : 'translate3d(35px, -45px, 0) scale(1.06)',
            transition: 'transform 2300ms cubic-bezier(0.22, 1, 0.36, 1), opacity 1950ms ease-out'
          }}
        />

        {/* Welcome reveal headline once plane breaks free from clouds */}
        <div
          className="absolute bottom-8 sm:bottom-12 left-1/2 -translate-x-1/2 z-30 text-center w-full px-4 pointer-events-none"
          style={{
            opacity: isFading ? 0 : isFull ? 1 : 0,
            transform: isFull ? 'translateY(0px)' : 'translateY(14px)',
            transition: 'all 750ms ease-out'
          }}
        >
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-slate-950/35 backdrop-blur-md border border-white/25 text-white text-xs sm:text-sm font-medium shadow-xl">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            <span>Welcome to Frankfurt Airport · Terminal 1 &amp; New Terminal 3 Live</span>
          </div>
        </div>
      </div>
    </div>
  );
}
