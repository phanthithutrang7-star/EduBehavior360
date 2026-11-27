import React from 'react';

export const BannerSchoolIllustration: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 180 108"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Soft clouds */}
    <ellipse cx="42" cy="24" rx="18" ry="7" fill="#FFFFFF" fillOpacity="0.85" />
    <ellipse cx="54" cy="21" rx="12" ry="6" fill="#FFFFFF" fillOpacity="0.9" />
    <ellipse cx="144" cy="28" rx="16" ry="6" fill="#FFFFFF" fillOpacity="0.75" />

    {/* Left trees */}
    <rect x="19" y="76" width="5" height="22" rx="2" fill="#92400E" />
    <circle cx="21.5" cy="64" r="15" fill="#4ADE80" />
    <circle cx="14" cy="70" r="10" fill="#22C55E" />
    <circle cx="30" cy="71" r="11" fill="#16A34A" />

    {/* Right bushes */}
    <circle cx="152" cy="86" r="12" fill="#4ADE80" />
    <circle cx="163" cy="91" r="9" fill="#22C55E" />
    <circle cx="140" cy="92" r="8" fill="#16A34A" />

    {/* Main school building wings */}
    <rect x="44" y="54" width="92" height="44" rx="4" fill="#FEF3C7" />
    <rect x="42" y="50" width="96" height="7" rx="3" fill="#F97316" />

    {/* Side windows */}
    {[52, 66, 104, 118].map((x) => (
      <g key={x}>
        <rect x={x} y="64" width="9" height="11" rx="2" fill="#60A5FA" />
        <rect x={x + 1.5} y="65.5" width="3" height="8" rx="1" fill="#BFDBFE" fillOpacity="0.7" />
        <rect x={x} y="80" width="9" height="11" rx="2" fill="#60A5FA" />
      </g>
    ))}

    {/* Center tower & pediment */}
    <rect x="74" y="34" width="32" height="64" fill="#FFFBEB" />
    <path d="M68 38L90 19L112 38H68Z" fill="#EA580C" />
    <path d="M73 38L90 23.5L107 38H73Z" fill="#FB923C" />

    {/* School flag */}
    <rect x="89.2" y="8" width="1.6" height="12" fill="#64748B" />
    <path d="M90.8 9L101 12.2L90.8 15.4V9Z" fill="#EF4444" />

    {/* Clock */}
    <circle cx="90" cy="48" r="6.5" fill="#FFFFFF" stroke="#3B82F6" strokeWidth="2" />
    <path d="M90 44.5V48L92.5 49.5" stroke="#172B4D" strokeWidth="1.5" strokeLinecap="round" />

    {/* Entrance sign & arched doors */}
    <rect x="80" y="60" width="20" height="6" rx="2" fill="#DBEAFE" />
    <path d="M81 98V77C81 72 85 69 90 69C95 69 99 72 99 77V98H81Z" fill="#2563EB" />
    <rect x="89.4" y="69" width="1.2" height="29" fill="#93C5FD" />
    <circle cx="87" cy="85" r="1.2" fill="#FDE047" />
    <circle cx="93" cy="85" r="1.2" fill="#FDE047" />

    {/* Ground hill */}
    <path d="M0 98C30 92 60 95 90 95C120 95 150 92 180 98V108H0V98Z" fill="#86EFAC" />
    <path d="M74 98H106L114 108H66L74 98Z" fill="#E2E8F0" />
  </svg>
);

export const SidebarSchoolIllustration: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 264 168"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="sbSky" x1="132" y1="0" x2="132" y2="168" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#173873" stopOpacity="0" />
        <stop offset="45%" stopColor="#2E6AD0" stopOpacity="0.45" />
        <stop offset="100%" stopColor="#60A5FA" stopOpacity="0.92" />
      </linearGradient>
    </defs>
    <rect width="264" height="168" fill="url(#sbSky)" />

    {/* Soft clouds */}
    <ellipse cx="64" cy="44" rx="28" ry="10" fill="#FFFFFF" fillOpacity="0.35" />
    <ellipse cx="82" cy="40" rx="18" ry="8" fill="#FFFFFF" fillOpacity="0.45" />
    <ellipse cx="212" cy="52" rx="26" ry="9" fill="#FFFFFF" fillOpacity="0.3" />
    <ellipse cx="196" cy="48" rx="16" ry="7" fill="#FFFFFF" fillOpacity="0.4" />

    {/* Rolling green hills */}
    <path d="M0 144C42 128 92 134 140 142C186 150 226 132 264 140V168H0V144Z" fill="#4ADE80" />
    <path d="M0 154C56 144 114 152 168 156C212 159 242 150 264 154V168H0V154Z" fill="#22C55E" />

    {/* Left lush tree */}
    <rect x="29" y="122" width="8" height="32" rx="3" fill="#78350F" />
    <circle cx="33" cy="102" r="22" fill="#4ADE80" />
    <circle cx="20" cy="112" r="15" fill="#22C55E" />
    <circle cx="46" cy="112" r="16" fill="#16A34A" />

    {/* Right tree */}
    <rect x="226" y="126" width="7" height="28" rx="3" fill="#78350F" />
    <circle cx="230" cy="108" r="19" fill="#4ADE80" />
    <circle cx="218" cy="116" r="13" fill="#16A34A" />
    <circle cx="242" cy="116" r="14" fill="#22C55E" />

    {/* School Building */}
    <rect x="74" y="96" width="128" height="58" rx="5" fill="#FEF3C7" />
    <rect x="70" y="90" width="136" height="9" rx="4" fill="#F97316" />

    {/* Wing Windows */}
    {[84, 102, 160, 178].map((x) => (
      <g key={x}>
        <rect x={x} y="108" width="12" height="15" rx="2.5" fill="#60A5FA" />
        <rect x={x + 2} y="110" width="4" height="11" rx="1" fill="#DBEAFE" fillOpacity="0.7" />
        <rect x={x} y="130" width="12" height="15" rx="2.5" fill="#60A5FA" />
      </g>
    ))}

    {/* Center Pediment */}
    <rect x="116" y="72" width="44" height="82" fill="#FFFBEB" />
    <path d="M108 77L138 52L168 77H108Z" fill="#EA580C" />
    <path d="M114 77L138 57.5L162 77H114Z" fill="#FB923C" />

    {/* Flag */}
    <rect x="137" y="38" width="2" height="15" fill="#CBD5E1" />
    <path d="M139 39L153 43L139 47V39Z" fill="#EF4444" />

    {/* Clock & Sign */}
    <circle cx="138" cy="88" r="8" fill="#FFFFFF" stroke="#3B82F6" strokeWidth="2.2" />
    <path d="M138 83.5V88L141 90" stroke="#172B4D" strokeWidth="1.6" strokeLinecap="round" />
    <rect x="122" y="102" width="32" height="8" rx="3" fill="#DBEAFE" />

    {/* Main Doors & Pathway */}
    <path d="M125 154V125C125 118.5 130.5 114 138 114C145.5 114 151 118.5 151 125V154H125Z" fill="#2563EB" />
    <rect x="137.3" y="114" width="1.4" height="40" fill="#93C5FD" />
    <path d="M122 154H154L168 168H108L122 154Z" fill="#E2E8F0" />
  </svg>
);

export const EduBehaviorLogoMark: React.FC<{ size?: 'sm' | 'md' }> = ({ size = 'md' }) => {
  const cls = size === 'sm' ? 'w-8 h-8' : 'w-10 h-10';
  return (
    <div className={`${cls} flex items-center justify-center shrink-0`}>
      <svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
        {/* Sunburst rays */}
        <path
          d="M20 4V9M11.5 7.5L14.5 11M28.5 7.5L25.5 11M6.5 15L11 16.5M33.5 15L29 16.5"
          stroke="#60A5FA"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <circle cx="20" cy="14.5" r="4.5" fill="#FBBF24" />
        {/* Open Book left page */}
        <path
          d="M5 18.5C9.5 18.5 15 20 19.5 23.2V34.5C15 31.5 9.5 30 5 30V18.5Z"
          fill="#3B82F6"
        />
        {/* Open Book right page */}
        <path
          d="M35 18.5C30.5 18.5 25 20 20.5 23.2V34.5C25 31.5 30.5 30 35 30V18.5Z"
          fill="#F59E0B"
        />
        {/* Inner highlights */}
        <path
          d="M8.5 22.5C11.8 22.8 14.8 23.8 17 25.3"
          stroke="#DBEAFE"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M31.5 22.5C28.2 22.8 25.2 23.8 23 25.3"
          stroke="#FEF3C7"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
};
