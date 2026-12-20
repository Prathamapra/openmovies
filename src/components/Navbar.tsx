import React from 'react';
import { Bookmark, Compass, Home, Search, Tv } from 'lucide-react';
import { AppPage } from '../types/movie';
import { LogoMark } from './Logo';
import { ModeToggle, ThemeToggle } from './ThemeToggle';
import { AppMode, AppTheme } from '../hooks/useTheme';

interface NavbarProps {
  activePage: AppPage;
  onNavigate: (page: AppPage) => void;
  onOpenDirectStream: () => void;
  theme: AppTheme;
  mode: AppMode;
  onToggleTheme: () => void;
  onToggleMode: () => void;
}

const NAV_ITEMS: {
  id: Exclude<AppPage, 'watch'>;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'discover', label: 'Discover', icon: Compass },
  { id: 'anime', label: 'Anime', icon: Tv },
  { id: 'search', label: 'Search', icon: Search },
  { id: 'watchlist', label: 'Watchlist', icon: Bookmark },
];

export const Navbar: React.FC<NavbarProps> = ({
  activePage,
  onNavigate,
  onOpenDirectStream,
  theme,
  mode,
  onToggleTheme,
  onToggleMode,
}) => {
  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[var(--om-border)] bg-[var(--om-bg)]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 md:gap-8 px-4 sm:px-8 py-2.5 md:py-3.5">
          {/* Zone 1: Brand mark and wordmark */}
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="inline-flex items-center gap-2.5 font-dot text-lg sm:text-xl font-bold tracking-wider text-[var(--om-text)] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--om-accent)] rounded-sm min-h-[36px]"
          >
            <LogoMark className="w-6 h-6 sm:w-7 sm:h-7 shrink-0" theme={theme} />
            <span>Open Movies</span>
          </button>

          {/* Zone 2: Desktop single-line text navigation links */}
          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-7 font-mono text-xs tracking-wide"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative py-1.5 whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--om-accent)] rounded-sm ${
                    isActive ? 'text-[var(--om-text)] font-bold' : 'text-[var(--om-text-muted)] hover:text-[var(--om-text)]'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-[1px] h-[2px] bg-[var(--om-accent)]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Style + Dark/Light switches + primary action */}
          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggle theme={theme} onToggle={onToggleTheme} compact />
            <ModeToggle mode={mode} onToggle={onToggleMode} compact />
            <button
              type="button"
              onClick={onOpenDirectStream}
              className="rounded-md bg-[var(--om-accent)] px-3 sm:px-4 py-2 font-mono text-xs font-bold text-white hover:bg-[var(--om-accent-hover)] transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--om-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--om-bg)]"
            >
              Stream ID
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Fixed Bottom Thumb Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-[var(--om-border)] bg-[var(--om-bg)]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 items-center h-14">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-0.5 h-full min-h-[44px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--om-accent)] ${
                  isActive ? 'text-[var(--om-accent)]' : 'text-[var(--om-text-muted)] active:text-[var(--om-text)]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span
                  className={`font-mono text-[10px] leading-none tracking-tight whitespace-nowrap ${
                    isActive ? 'text-[var(--om-text)] font-bold' : 'text-[var(--om-text-muted)]'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
