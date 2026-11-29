import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Globe } from 'lucide-react';
import { SUPPORTED_LANGUAGES } from '../i18n/index.js';

export default function LanguageSwitcher({ theme = 'light', compact = false }) {
  const { i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const isDark = theme === 'dark';
  const current = SUPPORTED_LANGUAGES.find(l => l.code === i18n.language) || SUPPORTED_LANGUAGES[0];

  useEffect(() => {
    function onClick(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(v => !v)}
        title="Change language"
        aria-label="Change language"
        className={`h-8 ${compact ? 'w-8 justify-center' : 'px-2.5'} rounded-lg border flex items-center gap-1.5 text-xs font-semibold transition cursor-pointer ${
          isDark
            ? 'bg-[#172a44] border-[#253b59] text-[#c9a059] hover:bg-[#1e3554]'
            : 'bg-[#efece5] border-[#dedad0] text-[#1d4078] hover:bg-[#e6e2d8]'
        }`}
      >
        <Globe className="w-4 h-4 shrink-0" />
        {!compact && <span className="uppercase">{current.code}</span>}
      </button>

      {open && (
        <div
          className={`absolute right-0 top-[calc(100%+6px)] z-50 w-44 rounded-xl border shadow-lg overflow-hidden ${
            isDark ? 'bg-[#101e34] border-[#253b59]' : 'bg-white border-[#dedad0]'
          }`}
        >
          {SUPPORTED_LANGUAGES.map(l => (
            <button
              key={l.code}
              onClick={() => {
                i18n.changeLanguage(l.code);
                setOpen(false);
              }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm text-left transition cursor-pointer ${
                l.code === current.code
                  ? isDark
                    ? 'bg-[#244b85] text-white'
                    : 'bg-[#efece5] text-[#081f5c] font-semibold'
                  : isDark
                  ? 'text-slate-200 hover:bg-white/8'
                  : 'text-slate-700 hover:bg-[#f6f4ef]'
              }`}
            >
              <span className="text-base leading-none">{l.flag}</span>
              <span>{l.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
