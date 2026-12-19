import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { AppMode, AppTheme } from '../hooks/useTheme';

interface ThemeToggleProps {
  theme: AppTheme;
  onToggle: () => void;
  compact?: boolean;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({
  theme,
  onToggle,
  compact = false,
}) => {
  const isNothing = theme === 'nothing';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isNothing}
      aria-label={isNothing ? 'Switch to Classic style' : 'Switch to Nothing style'}
      title={isNothing ? 'Nothing style active — click for Classic' : 'Classic style active — click for Nothing'}
      onClick={onToggle}
      className={`inline-flex items-center gap-2 rounded-md border border-[var(--om-border)] bg-[var(--om-surface)] text-xs transition-colors duration-150 hover:border-[var(--om-border-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--om-accent)] whitespace-nowrap shrink-0 ${
        compact ? 'px-2 py-1.5 min-h-[34px]' : 'px-3 py-1.5 min-h-[36px]'
      }`}
    >
      <span
        className={`font-mono text-[11px] text-[var(--om-text-muted)] ${
          compact ? 'hidden sm:inline' : ''
        }`}
      >
        {isNothing ? 'Nothing' : 'Classic'}
      </span>
      <span
        aria-hidden="true"
        className={`relative inline-flex h-4 w-7 items-center rounded-full border transition-colors duration-150 ${
          isNothing
            ? 'border-[var(--om-accent)] bg-[var(--om-accent)]/20'
            : 'border-[var(--om-border-strong)] bg-[var(--om-surface-alt)]'
        }`}
      >
        <span
          className={`inline-block h-2.5 w-2.5 rounded-full transition-transform duration-150 ${
            isNothing
              ? 'translate-x-[14px] bg-[var(--om-accent)]'
              : 'translate-x-[2px] bg-[var(--om-text-muted)]'
          }`}
        />
      </span>
    </button>
  );
};

interface ModeToggleProps {
  mode: AppMode;
  onToggle: () => void;
  compact?: boolean;
}

export const ModeToggle: React.FC<ModeToggleProps> = ({
  mode,
  onToggle,
  compact = false,
}) => {
  const isDark = mode === 'dark';

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={isDark ? 'Switch to Light mode' : 'Switch to Dark mode'}
      title={isDark ? 'Dark mode — click for Light' : 'Light mode — click for Dark'}
      className={`inline-flex items-center justify-center gap-1.5 rounded-md border border-[var(--om-border)] bg-[var(--om-surface)] text-[var(--om-text-secondary)] hover:border-[var(--om-border-strong)] hover:text-[var(--om-text)] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--om-accent)] whitespace-nowrap shrink-0 ${
        compact ? 'min-h-[34px] min-w-[34px] px-2 py-1.5' : 'min-h-[36px] px-3 py-1.5 text-xs font-mono'
      }`}
    >
      {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
      {!compact && <span>{isDark ? 'Light' : 'Dark'}</span>}
    </button>
  );
};
