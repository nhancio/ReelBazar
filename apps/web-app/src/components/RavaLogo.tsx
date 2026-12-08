import React from 'react';

interface RavaLogoProps {
  inverted?: boolean;
  size?: 'sm' | 'md';
  showWordmark?: boolean;
}

export default function RavaLogo({
  inverted = false,
  size = 'md',
  showWordmark = true,
}: RavaLogoProps) {
  const box = size === 'sm' ? 'h-[22px] w-[22px]' : 'h-[26px] w-[26px]';
  const text = size === 'sm' ? 'text-[17px]' : 'text-[18px]';
  const bgFill = inverted ? '#FFFFFF' : '#111111';
  const letterFill = inverted ? '#111111' : '#FFFFFF';
  const wordColor = inverted ? 'text-white' : 'text-[#171717]';

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg className={`${box} shrink-0`} viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <rect width="32" height="32" rx="8" fill={bgFill} />
        <path
          d="M10 23V9h7.2c2.7 0 4.6 1.6 4.6 4.1 0 2-1.2 3.4-3.1 3.9L22.5 23h-3.1l-3.4-5.5H12.7V23H10zm2.7-7.8h4.2c1.3 0 2.1-.7 2.1-1.9 0-1.2-.8-1.9-2.1-1.9h-4.2v3.8z"
          fill={letterFill}
        />
        <circle cx="24.5" cy="8.5" r="2.5" fill="#17BA85" />
      </svg>
      {showWordmark && (
        <span className={`${text} font-semibold leading-none tracking-[-0.03em] ${wordColor}`}>
          Rava
        </span>
      )}
    </span>
  );
}
