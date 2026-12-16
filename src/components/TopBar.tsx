import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Eye,
  EyeOff,
  Folder,
  FolderGit2,
  Loader2,
  Moon,
  Search,
  Sun,
  Sunrise,
} from 'lucide-react';
import type { CityScanResult, CityTheme, RepoEntry } from '../types/city';

interface TopBarProps {
  city: CityScanResult;
  repos: RepoEntry[];
  loading: boolean;
  theme: CityTheme;
  chromeHidden: boolean;
  drawerOpen: boolean;
  onSelectDemo: () => void;
  onSelectRepo: (repoName: string) => void;
  onOpenSearch: () => void;
  onSelectTheme: (theme: CityTheme) => void;
  onToggleChrome: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  city,
  repos,
  loading,
  theme,
  chromeHidden,
  drawerOpen,
  onSelectDemo,
  onSelectRepo,
  onOpenSearch,
  onSelectTheme,
  onToggleChrome,
}) => {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [repoFilter, setRepoFilter] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDropdownOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, []);

  const filteredRepos = repos.filter((r) =>
    r.name.toLowerCase().includes(repoFilter.trim().toLowerCase())
  );

  const displayName = city.isDemo ? 'hyperion-core' : city.repoName;

  return (
    <>
      {/* Top-Left: Compact Repo + Search Pill */}
      {!chromeHidden && (
        <div
          className="fixed z-30"
          style={{
            top: 'max(20px, env(safe-area-inset-top))',
            left: 'max(20px, env(safe-area-inset-left))',
          }}
          ref={dropdownRef}
        >
          <div className="vision-glass flex items-center rounded-full p-1 whitespace-nowrap">
            <button
              type="button"
              onClick={() => setDropdownOpen((o) => !o)}
              className="tactile-btn flex items-center gap-2 rounded-full px-3 py-1.5 text-[13px] font-medium hover:bg-[var(--glass-hover)] cursor-pointer"
              aria-label="Switch repository"
            >
              {loading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin opacity-60" />
              ) : city.isGitRepo ? (
                <FolderGit2 className="h-3.5 w-3.5 opacity-60" />
              ) : (
                <Folder className="h-3.5 w-3.5 opacity-60" />
              )}
              <span className="max-w-[165px] truncate tracking-[-0.01em]">{displayName}</span>
              <ChevronDown
                className={`h-3 w-3 opacity-50 transition-transform duration-150 ${
                  dropdownOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            <div className="mx-0.5 h-4 w-px bg-[var(--glass-divider)]" />

            <button
              type="button"
              onClick={() => {
                setDropdownOpen(false);
                onOpenSearch();
              }}
              className="tactile-btn flex items-center gap-2 rounded-full px-3 py-1.5 text-[12.5px] opacity-75 hover:bg-[var(--glass-hover)] hover:opacity-100 cursor-pointer"
            >
              <Search className="h-3.5 w-3.5 opacity-70" />
              <span>Search</span>
              <kbd className="ml-0.5 rounded-md bg-[var(--glass-hover)] px-1.5 py-0.5 font-mono text-[10px] opacity-80 ring-1 ring-[var(--glass-divider)]">
                ⌘K
              </kbd>
            </button>
          </div>

          {dropdownOpen && (
            <div className="vision-glass-popover animate-palette-in absolute left-0 mt-2.5 w-76 overflow-hidden rounded-2xl p-2">
              <div className="mb-1.5 flex items-center gap-2 rounded-xl bg-[var(--glass-hover)] px-2.5 py-1.5 ring-1 ring-[var(--glass-divider)]">
                <Search className="h-3.5 w-3.5 opacity-45" />
                <input
                  type="text"
                  value={repoFilter}
                  onChange={(e) => setRepoFilter(e.target.value)}
                  placeholder="Filter local repositories…"
                  className="w-full bg-transparent text-xs outline-none placeholder:opacity-45"
                  autoFocus
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  onSelectDemo();
                  setDropdownOpen(false);
                }}
                className={`mb-1 flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs transition cursor-pointer ${
                  city.isDemo ? 'bg-[var(--glass-active)] font-medium' : 'opacity-80 hover:bg-[var(--glass-hover)] hover:opacity-100'
                }`}
              >
                <span className="truncate">hyperion-core</span>
                <span className="text-[10px] opacity-50">Demo</span>
              </button>

              <div className="px-2.5 py-1.5 text-[10px] font-medium uppercase tracking-wider opacity-45">
                Projects ({filteredRepos.length})
              </div>

              <div className="glass-scroll scroll-fade-bottom max-h-64 overflow-y-auto space-y-0.5 pr-0.5 pb-4">
                {filteredRepos.length === 0 ? (
                  <div className="px-2.5 py-4 text-center text-xs opacity-45">
                    No matching folders
                  </div>
                ) : (
                  filteredRepos.map((repo) => {
                    const isCurrent = !city.isDemo && city.repoName === repo.name;
                    return (
                      <button
                        key={repo.name}
                        type="button"
                        onClick={() => {
                          onSelectRepo(repo.name);
                          setDropdownOpen(false);
                        }}
                        className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-left text-xs transition cursor-pointer ${
                          isCurrent
                            ? 'bg-[var(--glass-active)] font-medium'
                            : 'opacity-80 hover:bg-[var(--glass-hover)] hover:opacity-100'
                        }`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          {repo.isGitRepo ? (
                            <FolderGit2 className="h-3.5 w-3.5 shrink-0 opacity-60" />
                          ) : (
                            <Folder className="h-3.5 w-3.5 shrink-0 opacity-40" />
                          )}
                          <span className="truncate">{repo.name}</span>
                        </span>
                        {repo.isGitRepo && (
                          <span className="ml-2 shrink-0 text-[10px] opacity-45">git</span>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Top-Right: Quiet Tactile Golden / Dusk / Day & Focus Pill */}
      <div
        className={`fixed z-30 transition-[right] duration-300 ease-out ${
          drawerOpen && !chromeHidden ? 'right-[436px]' : 'right-5'
        }`}
        style={{ top: 'max(20px, env(safe-area-inset-top))' }}
      >
        <div className="vision-glass flex items-center gap-0.5 rounded-full p-1">
          {!chromeHidden && (
            <>
              <button
                type="button"
                onClick={() => onSelectTheme('golden')}
                title="Golden Hour"
                className={`tactile-btn flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[11.5px] font-medium cursor-pointer ${
                  theme === 'golden'
                    ? 'vision-pill-active'
                    : 'opacity-65 hover:bg-[var(--glass-hover)] hover:opacity-100'
                }`}
              >
                <Sunrise className="h-3.5 w-3.5 text-amber-300" />
                <span>Golden</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectTheme('dusk')}
                title="Blue-Hour Dusk"
                className={`tactile-btn flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[11.5px] font-medium cursor-pointer ${
                  theme === 'dusk'
                    ? 'vision-pill-active'
                    : 'opacity-65 hover:bg-[var(--glass-hover)] hover:opacity-100'
                }`}
              >
                <Moon className="h-3.5 w-3.5 text-sky-200" />
                <span>Dusk</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectTheme('day')}
                title="Coastal Daylight"
                className={`tactile-btn flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[11.5px] font-medium cursor-pointer ${
                  theme === 'day'
                    ? 'vision-pill-active'
                    : 'opacity-65 hover:bg-[var(--glass-hover)] hover:opacity-100'
                }`}
              >
                <Sun className="h-3.5 w-3.5 text-amber-500" />
                <span>Day</span>
              </button>
              <div className="mx-0.5 h-3.5 w-px bg-[var(--glass-divider)]" />
            </>
          )}

          <button
            type="button"
            aria-label={chromeHidden ? 'Show interface' : 'Hide interface'}
            aria-pressed={chromeHidden}
            onClick={onToggleChrome}
            title={chromeHidden ? 'Show UI (H)' : 'Focus mode — hide UI (H)'}
            className="tactile-btn rounded-full p-1.5 opacity-70 hover:bg-[var(--glass-hover)] hover:opacity-100 cursor-pointer"
          >
            {chromeHidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>
    </>
  );
};
