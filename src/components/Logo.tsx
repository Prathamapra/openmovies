import React from 'react';
import { AppTheme } from '../hooks/useTheme';

interface LogoMarkProps {
  className?: string;
  theme?: AppTheme;
}

export const LogoMark: React.FC<LogoMarkProps> = ({
  className = 'w-7 h-7',
  theme,
}) => {
  const isClassic = theme === 'classic';

  if (isClassic) {
    return (
      <svg
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={className}
      >
        <rect width="36" height="36" rx="9" fill="#141418" />
        <rect x="0.75" y="0.75" width="34.5" height="34.5" rx="8.25" stroke="#27272A" strokeWidth="1.5" />
        <path
          d="M17.2 8.5C11.95 8.5 7.7 12.75 7.7 18C7.7 23.25 11.95 27.5 17.2 27.5C20.25 27.5 22.97 26.06 24.71 23.82"
          stroke="#F4F4F5"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <path
          d="M16.2 13.1C16.2 12.48 16.88 12.1 17.4 12.43L25.65 17.33C26.15 17.63 26.15 18.37 25.65 18.67L17.4 23.57C16.88 23.9 16.2 23.52 16.2 22.9V13.1Z"
          fill="#E11D48"
        />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <rect width="36" height="36" rx="6" fill="var(--om-surface, #000000)" />
      <rect x="0.75" y="0.75" width="34.5" height="34.5" rx="5.25" stroke="var(--om-border-strong, #333333)" strokeWidth="1.25" />
      <circle cx="18" cy="18" r="10.25" stroke="var(--om-text, #FFFFFF)" strokeWidth="2.2" strokeDasharray="2.2 3.1" strokeLinecap="round" />
      <path
        d="M15.6 13.5C15.6 12.95 16.2 12.61 16.67 12.9L24.1 17.4C24.55 17.67 24.55 18.33 24.1 18.6L16.67 23.1C16.2 23.39 15.6 23.05 15.6 22.5V13.5Z"
        fill="var(--om-accent, #D71921)"
      />
    </svg>
  );
};
