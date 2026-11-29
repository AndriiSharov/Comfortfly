import React from 'react';

export default function ComfortflyLogo({
  variant = 'light',
  subtitle = 'Frankfurt Airport · FRA',
  showSubtitle = true,
  compact = false
}) {
  const isLightOnDark = variant === 'light';
  const fill = isLightOnDark ? '#efede8' : '#081f5c';
  const cutoutFill = isLightOnDark ? '#081f5c' : '#f6f4ef';
  const textClass = isLightOnDark ? 'text-[#efede8]' : 'text-[#081f5c]';
  const subClass = isLightOnDark ? 'text-white/65' : 'text-slate-500';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        viewBox="0 0 36 34"
        className={compact ? 'w-7 h-6 shrink-0' : 'w-8 h-7 shrink-0'}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <path
          d="M4 29.5L29.5 3.5C30.1 2.9 31.1 3.3 30.9 4.2L27.5 22H29.4C30.0 22 30.3 22.7 29.8 23.2L23.5 29.8C23.1 30.2 22.6 30.4 22.0 30.4H4.6C3.9 30.4 3.5 29.9 4 29.5Z"
          fill={fill}
        />
        <rect x="14" y="21.5" width="7.5" height="2.4" rx="0.5" fill={cutoutFill} />
      </svg>

      <div className="leading-none whitespace-nowrap">
        <div
          className={`font-display font-semibold tracking-tight ${
            compact ? 'text-base' : 'text-lg'
          } ${textClass}`}
        >
          Comfortfly
        </div>
        {showSubtitle && (
          <div className={`text-[10px] font-medium mt-0.5 hidden sm:block ${subClass}`}>
            {subtitle}
          </div>
        )}
      </div>
    </div>
  );
}
