import React from 'react';

export const AVATAR_PRESETS = [
  {
    id: '/assets/avatar-captain.jpg',
    legacyId: 'preset:pilot',
    label: 'Flight Captain',
    role: 'Cockpit Crew'
  },
  {
    id: '/assets/avatar-traveler.jpg',
    legacyId: 'preset:traveler',
    label: 'Sky Traveler',
    role: 'Global Flyer'
  },
  {
    id: '/assets/avatar-lounge.jpg',
    legacyId: 'preset:lounge',
    label: 'Gold Lounge',
    role: 'Business VIP'
  },
  {
    id: '/assets/avatar-express.jpg',
    legacyId: 'preset:emerald',
    label: 'Terminal Express',
    role: 'Carry-On Pro'
  },
  {
    id: '/assets/avatar-apron.jpg',
    legacyId: 'preset:horizon',
    label: 'Night Apron',
    role: 'EDDF Ramp'
  },
  {
    id: '/assets/avatar-crew.jpg',
    legacyId: 'preset:crimson',
    label: 'Airside Crew',
    role: 'Gate Concierge'
  }
];

export default function UserAvatar({
  user,
  sizeClass = 'w-8 h-8',
  textSizeClass = 'text-xs',
  roundedClass = 'rounded-full',
  className = ''
}) {
  const rawAvatar = user?.avatarUrl || '';
  const presetMatch = AVATAR_PRESETS.find(p => p.id === rawAvatar || p.legacyId === rawAvatar);
  const resolvedImageSrc = rawAvatar.startsWith('data:image/')
    ? rawAvatar
    : rawAvatar.startsWith('/assets/')
      ? rawAvatar
      : presetMatch
        ? presetMatch.id
        : '';

  const initials = user?.name
    ? user.name
        .trim()
        .split(/\s+/)
        .map(w => w[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : '';

  if (resolvedImageSrc) {
    return (
      <div className={`${sizeClass} ${roundedClass} overflow-hidden bg-[#10253a] shrink-0 ${className}`}>
        <img
          src={resolvedImageSrc}
          alt={user?.name || 'Profile avatar'}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  if (initials) {
    return (
      <div
        className={`${sizeClass} ${roundedClass} overflow-hidden bg-gradient-to-br from-[#3b72a8] to-[#10253a] flex items-center justify-center shrink-0 ${className}`}
      >
        <span className={`${textSizeClass} font-extrabold text-white tracking-tight`}>{initials}</span>
      </div>
    );
  }

  return (
    <div className={`${sizeClass} ${roundedClass} overflow-hidden shrink-0 ${className}`}>
      <svg viewBox="0 0 36 36" className="w-full h-full" aria-hidden="true">
        <defs>
          <linearGradient id="fraAvatarBgDefault" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#4c82b8" />
            <stop offset="100%" stopColor="#10253a" />
          </linearGradient>
        </defs>
        <rect width="36" height="36" fill="url(#fraAvatarBgDefault)" />
        <circle cx="18" cy="13.5" r="5.5" fill="#f3d48a" />
        <path d="M7 33c1.8-6.4 6.2-9.5 11-9.5s9.2 3.1 11 9.5" fill="#f4f7fb" opacity="0.92" />
      </svg>
    </div>
  );
}
