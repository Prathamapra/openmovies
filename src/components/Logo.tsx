import React from 'react';

interface LogoMarkProps {
  className?: string;
}

export const LogoMark: React.FC<LogoMarkProps> = ({ className = 'w-7 h-7' }) => {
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
};
