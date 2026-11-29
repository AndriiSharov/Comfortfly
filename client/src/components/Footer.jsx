import React from 'react';
import { useTranslation } from 'react-i18next';
import { Smartphone, Map, Building2 } from 'lucide-react';
import ComfortflyLogo from './ComfortflyLogo.jsx';

export default function Footer({ onSelectTab, mobile = false }) {
  const { t } = useTranslation();
  const isNativeApk =
    typeof window !== 'undefined' &&
    (window.Capacitor?.isNativePlatform?.() || import.meta.env.VITE_STANDALONE_APK === '1');

  const jump = tab => {
    onSelectTab?.(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const quickLinks = [
    { id: 'flights', label: t('nav.flights') },
    { id: 'map', label: t('nav.map') },
    { id: 'luggage', label: t('nav.luggage') },
    { id: 'lost-found', label: t('nav.lostFound') },
    { id: 'passport', label: t('nav.passport') },
    { id: 'parking', label: t('nav.parking') },
    { id: 'tickets', label: t('nav.tickets') },
    { id: 'terminals', label: t('nav.terminals') },
    { id: 'cabinet', label: t('nav.account') }
  ];

  return (
    <footer
      className={`bg-[#071d58] text-white border-t border-white/10 ${
        mobile ? 'pt-10 pb-28 px-4' : 'pt-12 pb-10 px-6'
      }`}
    >
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Band 1: Brand & Direct Contact Info */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
          <div className="md:col-span-4">
            <ComfortflyLogo variant="light" subtitle="Frankfurt Airport" />
          </div>

          <div className="md:col-span-8 flex flex-col sm:flex-row sm:items-start gap-5">
            <div className="shrink-0">
              <div className="text-xs font-semibold text-white/80">{t('footer.contactUs')}</div>
              <div className="font-display text-3xl sm:text-4xl font-light tracking-tight mt-0.5 text-white">
                3950
              </div>
            </div>
            <p className="text-[11px] sm:text-xs text-white/75 leading-relaxed max-w-md pt-0.5">
              {t('footer.contactDesc')} <span className="text-white font-medium">+49 69 690-0</span> {t('footer.contactDescSuffix')}
            </p>
          </div>
        </div>

        {/* Hairline Divider */}
        <div className="border-t border-white/15" />

        {/* Band 2: App Download + Single Consolidated Link List */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
          <div className="md:col-span-4 space-y-2.5">
            <div className="text-xs font-semibold text-white/85">{t('footer.appTitle')}</div>
            <div className="flex flex-wrap gap-2.5">
              {!isNativeApk && (
                <a
                  href="/download/Comfortfly-FRA.apk"
                  download="Comfortfly-FRA.apk"
                  className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-md border border-white/55 hover:border-white hover:bg-white/10 transition text-left"
                >
                  <Smartphone className="w-4 h-4 shrink-0" />
                  <span className="leading-tight">
                    <span className="block text-[9px] uppercase tracking-wider text-white/75">{t('footer.downloadFor')}</span>
                    <span className="block text-xs font-semibold text-white">{t('footer.androidApk')}</span>
                  </span>
                </a>
              )}
              <button
                type="button"
                onClick={() => jump('map')}
                className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-md border border-white/55 hover:border-white hover:bg-white/10 transition text-left cursor-pointer"
              >
                <Map className="w-4 h-4 shrink-0" />
                <span className="leading-tight">
                  <span className="block text-[9px] uppercase tracking-wider text-white/75">{t('footer.interactive')}</span>
                  <span className="block text-xs font-semibold text-white">{t('footer.indoorMap')}</span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => jump('terminals')}
                className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-md border border-white/55 hover:border-white hover:bg-white/10 transition text-left cursor-pointer"
              >
                <Building2 className="w-4 h-4 shrink-0" />
                <span className="leading-tight">
                  <span className="block text-[9px] uppercase tracking-wider text-white/75">{t('footer.explore')}</span>
                  <span className="block text-xs font-semibold text-white">{t('footer.terminalsT1T3')}</span>
                </span>
              </button>
            </div>
          </div>

          <div className="md:col-span-8 grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-2.5 text-xs font-semibold text-white/90">
            {quickLinks.map(link => (
              <button
                key={link.id}
                type="button"
                onClick={() => jump(link.id)}
                className="text-left hover:text-white/70 transition cursor-pointer"
              >
                {link.label}
              </button>
            ))}
          </div>
        </div>

        {/* Hairline Divider */}
        <div className="border-t border-white/15" />

        {/* Band 3: Simple Brand Strip (no duplicate navigation) */}
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-2 text-[11px] text-white/60">
          <button type="button" onClick={() => jump('home')} className="font-bold uppercase tracking-widest hover:text-white cursor-pointer">
            Comfortfly FRA
          </button>
          <span>{t('footer.tagline')}</span>
        </div>
      </div>
    </footer>
  );
}
