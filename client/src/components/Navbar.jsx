import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Map, Plane, Luggage, ShieldCheck, Building2, AlertTriangle,
  Menu, X, Home, Sun, Moon, Ticket, CarFront, Sparkles, PackageSearch
} from 'lucide-react';
import ComfortflyLogo from './ComfortflyLogo.jsx';
import UserAvatar from './UserAvatar.jsx';
import LanguageSwitcher from './LanguageSwitcher.jsx';

export default function Navbar({
  activeTab,
  onSelectTab,
  onOpenSos,
  onReplayIntro,
  user,
  savedFlightsCount = 0,
  theme = 'light',
  onToggleTheme,
  visible = true
}) {
  const { t } = useTranslation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const isDark = theme === 'dark';

  const navItems = [
    { id: 'home', label: t('nav.overview'), icon: Home },
    { id: 'map', label: t('nav.map'), icon: Map },
    { id: 'flights', label: t('nav.flights'), icon: Plane },
    { id: 'luggage', label: t('nav.luggage'), icon: Luggage },
    { id: 'lost-found', label: t('nav.lostFound'), icon: PackageSearch },
    { id: 'parking', label: t('nav.parking'), icon: CarFront },
    { id: 'tickets', label: t('nav.tickets'), icon: Ticket },
    { id: 'passport', label: t('nav.passport'), icon: ShieldCheck },
    { id: 'terminals', label: t('nav.terminals'), icon: Building2 }
  ];

  return (
    <header
      className={`fixed top-0 inset-x-0 z-50 backdrop-blur-md border-b transition-all duration-500 ease-out ${
        visible
          ? 'translate-y-0 opacity-100 pointer-events-auto'
          : '-translate-y-full opacity-0 pointer-events-none'
      } ${
        isDark
          ? 'bg-[#0c1726]/95 text-[#efede8] border-[#253b59]'
          : 'bg-[#fdfcfa]/95 text-[#162236] border-[#dedad0]'
      }`}
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <button
          onClick={() => onSelectTab('home')}
          className="text-left cursor-pointer shrink-0 transition-opacity hover:opacity-85"
        >
          <ComfortflyLogo variant={isDark ? 'light' : 'dark'} subtitle="Frankfurt · T1 & T3" />
        </button>

        {/* Minimal Single-Line Navigation */}
        <nav className="hidden lg:flex items-center gap-0.5 overflow-x-auto">
          {navItems.map(item => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectTab(item.id)}
                className={`px-3 py-2 rounded-lg text-[13px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition cursor-pointer ${
                  active
                    ? isDark
                      ? 'bg-[#244b85] text-white'
                      : 'bg-[#081f5c] text-white'
                    : isDark
                    ? 'text-slate-300 hover:text-white hover:bg-white/8'
                    : 'text-slate-600 hover:text-[#081f5c] hover:bg-[#efece5]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0 opacity-85" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Quiet Right Controls: Language + Theme + Single Compact SOS + Profile */}
        <div className="flex items-center gap-2 shrink-0">
          <LanguageSwitcher theme={theme} compact />

          <button
            onClick={onToggleTheme}
            title={isDark ? t('nav.switchToLight') : t('nav.switchToDark')}
            aria-label="Toggle theme"
            className={`w-8 h-8 rounded-lg border flex items-center justify-center transition cursor-pointer ${
              isDark
                ? 'bg-[#172a44] border-[#253b59] text-[#c9a059] hover:bg-[#1e3554]'
                : 'bg-[#efece5] border-[#dedad0] text-[#1d4078] hover:bg-[#e6e2d8]'
            }`}
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            onClick={onOpenSos}
            title={t('nav.sosTitle')}
            className="h-8 px-2.5 rounded-lg bg-[#b93838] hover:bg-[#9c2b2b] text-white font-semibold text-xs inline-flex items-center gap-1 whitespace-nowrap transition cursor-pointer"
          >
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>{t('nav.sos')}</span>
          </button>

          <button
            onClick={() => onSelectTab('cabinet')}
            title={user ? t('nav.accountTitle', { name: user.name }) : t('nav.signIn')}
            className={`flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-full border transition cursor-pointer whitespace-nowrap ${
              activeTab === 'cabinet'
                ? isDark
                  ? 'bg-[#244b85] border-[#5584c4] text-white'
                  : 'bg-[#081f5c] border-[#081f5c] text-white'
                : isDark
                ? 'bg-[#172a44] hover:bg-[#1e3554] border-[#253b59] text-white'
                : 'bg-[#efece5] hover:bg-[#e6e2d8] border-[#dedad0] text-[#162236]'
            }`}
          >
            <UserAvatar
              user={user}
              sizeClass="w-7 h-7"
              textSizeClass="text-[11px]"
              roundedClass="rounded-full"
            />
            <span className="hidden sm:inline text-xs font-semibold">
              {user ? user.name.split(' ')[0] : t('nav.account')}
            </span>
            {savedFlightsCount > 0 && (
              <span className="hidden sm:inline-flex px-1.5 py-0.5 rounded-full bg-[#c9994a] text-[#0c1726] text-[10px] font-bold leading-none">
                {savedFlightsCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setMobileOpen(v => !v)}
            className={`lg:hidden p-1.5 rounded-lg transition cursor-pointer ${
              isDark ? 'bg-white/10 text-white' : 'bg-[#efece5] text-[#162236]'
            }`}
            aria-label={t('nav.toggleMenu')}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Tablet/Narrow Viewport Horizontal Nav */}
      <div
        className={`lg:hidden border-t ${
          isDark ? 'border-[#253b59] bg-[#0f1d30]' : 'border-[#dedad0] bg-[#efece5]'
        }`}
      >
        <div className="max-w-[1440px] mx-auto px-3 py-1.5 flex items-center gap-1 overflow-x-auto">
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
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap inline-flex items-center gap-1.5 transition cursor-pointer ${
                  active
                    ? isDark
                      ? 'bg-[#244b85] text-white'
                      : 'bg-[#081f5c] text-white'
                    : isDark
                    ? 'text-slate-300 hover:bg-white/10'
                    : 'text-slate-700 hover:bg-white/70'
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
        <div
          className={`lg:hidden border-t px-4 py-2.5 ${
            isDark ? 'bg-[#0f1d30] border-[#253b59]' : 'bg-[#efece5] border-[#dedad0]'
          }`}
        >
          <button
            onClick={() => {
              onReplayIntro();
              setMobileOpen(false);
            }}
            className={`w-full px-3 py-2 rounded-lg text-left text-xs inline-flex items-center gap-2 ${
              isDark ? 'bg-white/8 text-slate-200' : 'bg-white text-[#162236]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            {t('nav.replayIntro')}
          </button>
        </div>
      )}
    </header>
  );
}
