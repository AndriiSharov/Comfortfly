import React, { useState } from 'react';
import {
  Map, Plane, Luggage, ShieldCheck, Building2, UserCheck, AlertTriangle,
  Sparkles, Menu, X, Home
} from 'lucide-react';

export default function Navbar({
  activeTab,
  onSelectTab,
  onOpenSos,
  onReplayIntro,
  user,
  savedFlightsCount = 0
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { id: 'home', label: 'Overview', icon: Home },
    { id: 'map', label: 'Airport Map', icon: Map, badge: 'Live' },
    { id: 'flights', label: 'Flights', icon: Plane },
    { id: 'luggage', label: 'Luggage Status', icon: Luggage },
    { id: 'passport', label: 'Passport Control', icon: ShieldCheck },
    { id: 'terminals', label: 'Terminals', icon: Building2 },
    {
      id: 'cabinet',
      label: user ? `Cabinet (${user.name.split(' ')[0]})` : 'FRA-ID Cabinet',
      icon: UserCheck,
      badge: savedFlightsCount > 0 ? String(savedFlightsCount) : null
    }
  ];

  return (
    <header className="sticky top-0 z-50 bg-[#00001d]/95 backdrop-blur-md text-white border-b border-white/10 shadow-lg">
      {/* Top utility strip matching frankfurt-airport.com */}
      <div className="bg-[#050b2e] border-b border-white/10 text-[11px] sm:text-xs text-slate-300">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-1.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 overflow-x-auto whitespace-nowrap">
            <span className="inline-flex items-center gap-1.5 text-emerald-400 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              FRA Operations Normal · Terminal 1 &amp; New Terminal 3 Open
            </span>
            <span className="hidden md:inline text-slate-500">|</span>
            <span className="hidden md:inline text-slate-300">Terminal 2 Closed (Airlines relocated to Terminal 3)</span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={onReplayIntro}
              className="inline-flex items-center gap-1 text-sky-300 hover:text-white transition cursor-pointer font-medium"
              title="Replay Plane & Clouds Launch Intro"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Replay Sky Intro</span>
            </button>
            <span className="text-slate-600">|</span>
            <span className="text-amber-300 font-mono-code font-semibold">FRA / EDDF</span>
          </div>
        </div>
      </div>

      {/* Main Nav Bar */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        {/* Brand Logo */}
        <button
          onClick={() => onSelectTab('home')}
          className="flex items-center gap-3 text-left group cursor-pointer shrink-0"
        >
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-amber-500 text-[#00001d] flex items-center justify-center font-display font-extrabold text-sm tracking-tight shadow-md group-hover:scale-105 transition">
            FRA
          </div>
          <div>
            <div className="font-display font-bold text-base sm:text-lg leading-tight tracking-tight text-white">
              Frankfurt Airport
            </div>
            <div className="text-[11px] text-sky-300/90 leading-tight hidden sm:block">
              Interactive Terminal Portal &amp; Navigation
            </div>
          </div>
        </button>

        {/* Desktop Links */}
        <nav className="hidden xl:flex items-center gap-1">
          {navItems.map(item => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectTab(item.id)}
                className={`px-3.5 py-2 rounded-xl text-sm font-medium inline-flex items-center gap-2 transition cursor-pointer ${
                  active
                    ? 'bg-[#2f6fc4] text-white shadow-sm'
                    : 'text-slate-200 hover:text-white hover:bg-white/10'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
                {item.badge && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                      active ? 'bg-white/25 text-white' : 'bg-amber-400 text-[#00001d]'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Right Actions: SOS Emergency + Mobile Menu */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={onOpenSos}
            className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 active:scale-95 text-white font-bold text-xs sm:text-sm shadow-lg shadow-red-900/40 ring-2 ring-red-400/50 transition cursor-pointer"
          >
            <AlertTriangle className="w-4 h-4 animate-pulse" />
            <span>SOS · Get Help</span>
          </button>

          <button
            onClick={() => setMobileOpen(v => !v)}
            className="xl:hidden p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Tablet/Mobile Horizontal Scroll Strip / Dropdown */}
      <div className="xl:hidden border-t border-white/10 bg-[#040826]">
        <div className="max-w-[1440px] mx-auto px-3 py-2 flex items-center gap-1.5 overflow-x-auto">
          {navItems.map(item => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onSelectTab(item.id);
                  setMobileOpen(false);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap inline-flex items-center gap-1.5 transition cursor-pointer ${
                  active ? 'bg-[#2f6fc4] text-white' : 'text-slate-300 bg-white/5 hover:bg-white/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {mobileOpen && (
        <div className="xl:hidden bg-[#040826] border-t border-white/10 px-4 py-3 space-y-2">
          <button
            onClick={() => {
              onReplayIntro();
              setMobileOpen(false);
            }}
            className="w-full px-3 py-2 rounded-lg bg-white/10 text-left text-xs text-sky-200 flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4" />
            Replay Plane &amp; Clouds Intro Animation
          </button>
        </div>
      )}
    </header>
  );
}
