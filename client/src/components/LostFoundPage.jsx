import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PackageSearch, Search, MapPin, PhoneCall, CheckCircle2, ArrowRight } from 'lucide-react';

const FOUND_ITEMS_CATALOG = [
  { id: 'LF-8421', item: 'Black Rimowa Cabin Suitcase', category: 'Luggage & Bags', terminal: '1', foundAt: 'Concourse A · Gate A17 Seating', date: 'Today, 09:40', pickup: 'Terminal 1 Lost Property (Hall B, Lvl 1)' },
  { id: 'LF-8419', item: 'Silver Laptop (14" MacBook Pro)', category: 'Electronics', terminal: '1', foundAt: 'Security Lane Z · Tray Return', date: 'Today, 08:15', pickup: 'Terminal 1 Lost Property (Hall B, Lvl 1)' },
  { id: 'LF-8412', item: 'Navy EU Passport & Boarding Wallet', category: 'Documents & ID', terminal: '3', foundAt: 'Terminal 3 Pier J · EasyPASS', date: 'Yesterday, 19:20', pickup: 'Terminal 3 Info & Lost Property (Lvl 1)' },
  { id: 'LF-8405', item: 'Car Key Fob (BMW) with Red Tag', category: 'Keys & Accessories', terminal: '1', foundAt: 'Parking Garage P2 · Level 2', date: 'Yesterday, 16:05', pickup: 'Terminal 1 Lost Property (Hall B, Lvl 1)' },
  { id: 'LF-8398', item: 'Wireless Over-Ear Headphones', category: 'Electronics', terminal: '3', foundAt: 'SkyLine Station Terminal 3', date: '2 days ago', pickup: 'Terminal 3 Info & Lost Property (Lvl 1)' },
  { id: 'LF-8391', item: 'Camel Wool Coat (Size M)', category: 'Clothing', terminal: '1', foundAt: 'Regional Train Station U1 Platform', date: '2 days ago', pickup: 'Terminal 1 Lost Property (Hall B, Lvl 1)' }
];

const OFFICE_DESKS = [
  {
    name: 'Terminal 1 Lost & Found Office (Fundbüro)',
    location: 'Terminal 1 · Arrivals Level 1 · Hall B/C Walkway',
    hours: 'Daily 08:00 – 18:00 CET',
    phone: '+49 69 690-66359',
    poi: { name: 'Lost & Found Office Terminal 1', lat: 50.05045, lng: 8.5721, level: '1', terminal: '1', catName: 'Lost Property' }
  },
  {
    name: 'Terminal 3 Lost Property & Service Point',
    location: 'Terminal 3 · Arrivals Level 1 · Central Hall',
    hours: 'Daily 07:00 – 21:00 CET',
    phone: '+49 69 690-66359',
    poi: { name: 'Terminal 3 Lost Property Desk', lat: 50.0294, lng: 8.5811, level: '1', terminal: '3', catName: 'Lost Property' }
  },
  {
    name: 'Baggage Tracing Desks (Delayed / Airline Bags)',
    location: 'Inside Baggage Claim Hall · Terminal 1 (Belts 1–38) & Terminal 3 (Belts 71–78)',
    hours: '24/7 while flights arrive',
    phone: '+49 69 690-0',
    poi: { name: 'Baggage Tracing Terminal 1', lat: 50.0499, lng: 8.5712, level: '1', terminal: '1', catName: 'Baggage tracing' }
  }
];

export default function LostFoundPage({ onLocateOnMap, mobile = false }) {
  const { t } = useTranslation();
  const [view, setView] = useState('search'); // 'search' | 'report' | 'offices'
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');

  const [reportForm, setReportForm] = useState({
    itemTitle: '',
    category: 'Luggage & Bags',
    terminal: '1',
    locationNote: '',
    lostDate: new Date().toISOString().slice(0, 10),
    contactEmail: '',
    description: ''
  });
  const [submittedRef, setSubmittedRef] = useState('');

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FOUND_ITEMS_CATALOG.filter(item => {
      if (category !== 'All' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.item.toLowerCase().includes(q) ||
        item.foundAt.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q)
      );
    });
  }, [query, category]);

  const handleSubmitReport = e => {
    e.preventDefault();
    const refId = `FRA-LF-${String(Math.floor(10000 + Math.random() * 89999))}`;
    setSubmittedRef(refId);
  };

  const inputCls =
    'w-full px-3.5 py-2.5 rounded-lg bg-white border border-slate-200 focus:border-[#081f5c] text-sm text-slate-900 outline-none transition';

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
            <PackageSearch className="w-3.5 h-3.5 text-[#a87c38]" />
            <span>{t('lostFound.eyebrow')}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            {t('nav.lostFound')}
          </h1>
          <p className="text-sm text-slate-600">
            {t('lostFound.subheading')}
          </p>
        </div>

        <nav className="cf-tabbar">
          {[
            { id: 'search', label: t('lostFound.tabSearch') },
            { id: 'report', label: t('lostFound.tabReport') },
            { id: 'offices', label: t('lostFound.tabOffices') }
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

      {/* TAB 1: SEARCH FOUND ITEMS */}
      {view === 'search' && (
        <div key="search" className="cf-subtab-enter space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder={t('lostFound.searchPlaceholder')}
                className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-white border border-slate-200 focus:border-[#081f5c] text-sm outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
              {['All', 'Luggage & Bags', 'Electronics', 'Documents & ID', 'Keys & Accessories'].map(cat => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`pb-0.5 cursor-pointer transition ${
                    category === cat
                      ? 'text-[#081f5c] font-bold border-b-2 border-[#081f5c]'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-200">
            {filteredItems.map(item => (
              <div key={item.id} className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="font-mono-code text-xs font-bold text-[#081f5c]">{item.id}</span>
                    <span className="font-display font-bold text-sm text-slate-900">{item.item}</span>
                    <span className="text-[11px] text-slate-400">· {item.date}</span>
                  </div>
                  <div className="text-xs text-slate-600">
                    {t('lostFound.foundAt')} <strong>{item.foundAt}</strong> ({t('cabinet.terminalLabel')} {item.terminal})
                  </div>
                  <div className="text-[11px] text-slate-500">{t('lostFound.pickup')} {item.pickup}</div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setReportForm(prev => ({
                      ...prev,
                      itemTitle: t('lostFound.claimInquiry', { id: item.id, item: item.item }),
                      terminal: item.terminal
                    }));
                    setView('report');
                  }}
                  className="text-xs font-semibold text-[#081f5c] hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0 self-start sm:self-center"
                >
                  {t('lostFound.claimItem')} <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}

            {filteredItems.length === 0 && (
              <div className="p-8 text-center space-y-2">
                <p className="text-sm text-slate-600">{t('lostFound.noMatch')}</p>
                <button
                  type="button"
                  onClick={() => setView('report')}
                  className="text-xs font-semibold text-[#081f5c] hover:underline cursor-pointer"
                >
                  {t('lostFound.submitReportArrow')}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: REPORT LOST ITEM */}
      {view === 'report' && (
        <div key="report" className="cf-subtab-enter max-w-2xl">
          {!submittedRef ? (
            <form onSubmit={handleSubmitReport} className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-4">
              <div className="border-b border-slate-100 pb-3">
                <h2 className="font-display font-bold text-lg text-slate-900">{t('lostFound.formTitle')}</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {t('lostFound.formDesc')}
                </p>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1.5">{t('lostFound.whatDidYouLose')}</label>
                <input
                  type="text"
                  required
                  value={reportForm.itemTitle}
                  onChange={e => setReportForm(p => ({ ...p, itemTitle: e.target.value }))}
                  placeholder={t('lostFound.itemPlaceholder')}
                  className={inputCls}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1.5">{t('lostFound.category')}</label>
                  <select
                    value={reportForm.category}
                    onChange={e => setReportForm(p => ({ ...p, category: e.target.value }))}
                    className={inputCls}
                  >
                    <option>Luggage &amp; Bags</option>
                    <option>Electronics</option>
                    <option>Documents &amp; ID</option>
                    <option>Keys &amp; Accessories</option>
                    <option>Clothing</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1.5">{t('cabinet.terminalLabel')}</label>
                  <select
                    value={reportForm.terminal}
                    onChange={e => setReportForm(p => ({ ...p, terminal: e.target.value }))}
                    className={inputCls}
                  >
                    <option value="1">{t('cabinet.terminal1').split(' (')[0]}</option>
                    <option value="3">{t('cabinet.terminal3').split(' (')[0]}</option>
                    <option value="SkyLine">{t('lostFound.skylineTrain')}</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1.5">{t('lostFound.dateLost')}</label>
                  <input
                    type="date"
                    value={reportForm.lostDate}
                    onChange={e => setReportForm(p => ({ ...p, lostDate: e.target.value }))}
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1.5">{t('lostFound.whereInTerminal')}</label>
                  <input
                    type="text"
                    value={reportForm.locationNote}
                    onChange={e => setReportForm(p => ({ ...p, locationNote: e.target.value }))}
                    placeholder={t('lostFound.locationPlaceholder')}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1.5">{t('lostFound.contactEmail')}</label>
                  <input
                    type="email"
                    required
                    value={reportForm.contactEmail}
                    onChange={e => setReportForm(p => ({ ...p, contactEmail: e.target.value }))}
                    placeholder="you@example.com"
                    className={inputCls}
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1.5">{t('lostFound.distinguishingDetails')}</label>
                <textarea
                  rows={3}
                  value={reportForm.description}
                  onChange={e => setReportForm(p => ({ ...p, description: e.target.value }))}
                  placeholder={t('lostFound.descPlaceholder')}
                  className={inputCls}
                />
              </div>

              <button
                type="submit"
                className="px-6 py-2.5 rounded-lg bg-[#081f5c] hover:bg-[#14327a] text-white text-sm font-semibold cursor-pointer transition"
              >
                {t('lostFound.formTitle')}
              </button>
            </form>
          ) : (
            <div className="bg-white rounded-2xl border border-emerald-200 p-6 space-y-3">
              <div className="flex items-center gap-2 text-emerald-700 font-bold text-sm">
                <CheckCircle2 className="w-5 h-5" />
                <span>{t('lostFound.reportRegistered', { ref: submittedRef })}</span>
              </div>
              <p className="text-sm text-slate-600">
                {t('lostFound.loggedReport')} <strong>{reportForm.itemTitle}</strong> ({t('cabinet.terminalLabel')} {reportForm.terminal}). {t('lostFound.updatesSentTo')} <strong>{reportForm.contactEmail}</strong>.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSubmittedRef('');
                  setReportForm(p => ({ ...p, itemTitle: '', locationNote: '', description: '' }));
                }}
                className="text-xs font-semibold text-[#081f5c] hover:underline cursor-pointer"
              >
                {t('lostFound.submitAnother')}
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: OFFICES & OPENING HOURS */}
      {view === 'offices' && (
        <div key="offices" className="cf-subtab-enter bg-white rounded-2xl border border-slate-200 divide-y divide-slate-200">
          {OFFICE_DESKS.map(desk => (
            <div key={desk.name} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h3 className="font-display font-bold text-base text-slate-900">{desk.name}</h3>
                <p className="text-xs text-slate-600">{desk.location}</p>
                <div className="text-xs text-slate-500 flex flex-wrap items-center gap-3">
                  <span>{t('lostFound.hours')} <strong>{desk.hours}</strong></span>
                  <span>·</span>
                  <a href={`tel:${desk.phone.replace(/\s+/g, '')}`} className="inline-flex items-center gap-1 text-[#081f5c] font-semibold hover:underline">
                    <PhoneCall className="w-3 h-3" /> {desk.phone}
                  </a>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onLocateOnMap?.(desk.poi)}
                className="text-xs font-semibold text-[#081f5c] hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0 self-start sm:self-center"
              >
                <MapPin className="w-3.5 h-3.5" />
                {t('lostFound.showOnMap')}
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
