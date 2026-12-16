import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  ChevronDown,
  Eye,
  EyeOff,
  Folder,
  FolderGit2,
  Loader2,
  Moon,
  Search,
  Sparkles,
  Sun,
  Sunrise,
} from 'lucide-react';
import { DEMO_CITIES, type DemoCityMeta } from '../data/demoCity';
import type { CityScanResult, CityTheme, RepoEntry } from '../types/city';

export const GITHUB_REPO_URL = 'https://github.com/slimepit2011-afk/gitcity';

const GitHubMark: React.FC<{ className?: string }> = ({ className = 'h-3.5 w-3.5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
    <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
  </svg>
);

interface TopBarProps {
  city: CityScanResult;
  repos: RepoEntry[];
  loading: boolean;
  theme: CityTheme;
  chromeHidden: boolean;
  drawerOpen: boolean;
  onSelectDemo: (demoId: DemoCityMeta['id']) => void;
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

  const displayName = city.repoName;

  return (
    <>
      {/* Top-Left: Compact Repo + Search Pill + Prominent GitHub CTA Pill */}
      {!chromeHidden && (
        <div
          className="fixed z-30 flex items-center gap-2"
          style={{
            top: 'max(20px, env(safe-area-inset-top))',
            left: 'max(20px, env(safe-area-inset-left))',
          }}
        >
          <div className="relative" ref={dropdownRef}>
            <div className="vision-glass flex items-center rounded-full p-1 whitespace-nowrap">
              <button
                type="button"
                onClick={() => setDropdownOpen((o) => !o)}
                className="tactile-btn flex items-center gap-2 rounded-full px-3 py-1.5 text-[13px] font-medium hover:bg-[var(--glass-hover)] cursor-pointer"
                aria-label="Switch repository"
              >
                {loading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin opacity-60" />
                ) : city.isDemo ? (
                  <Sparkles className="h-3.5 w-3.5 opacity-65" />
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
              <div className="vision-glass-popover animate-palette-in absolute left-0 mt-2.5 w-80 overflow-hidden rounded-2xl p-2">
                <div className="px-2.5 py-1 text-[10px] font-medium uppercase tracking-wider opacity-45">
                  Demo Metropolises
                </div>

                <div className="space-y-0.5 mb-1.5">
                  {DEMO_CITIES.map((demo) => {
                    const isCurrent = city.isDemo && city.repoName === demo.id;
                    return (
                      <button
                        key={demo.id}
                        type="button"
                        onClick={() => {
                          onSelectDemo(demo.id);
                          setDropdownOpen(false);
                        }}
                        className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs transition cursor-pointer ${
                          isCurrent
                            ? 'bg-[var(--glass-active)] font-medium'
                            : 'opacity-80 hover:bg-[var(--glass-hover)] hover:opacity-100'
                        }`}
                      >
                        <span className="truncate">{demo.name}</span>
                        <span className="ml-2 shrink-0 text-[10px] opacity-50">
                          {demo.tagline}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {repos.length > 0 && (
                  <>
                    <div className="my-1.5 h-px bg-[var(--glass-divider)]" />
                    <div className="mb-1.5 flex items-center gap-2 rounded-xl bg-[var(--glass-hover)] px-2.5 py-1.5 ring-1 ring-[var(--glass-divider)]">
                      <Search className="h-3.5 w-3.5 opacity-45" />
                      <input
                        type="text"
                        value={repoFilter}
                        onChange={(e) => setRepoFilter(e.target.value)}
                        placeholder="Filter local repositories…"
                        className="w-full bg-transparent text-xs outline-none placeholder:opacity-45"
                      />
                    </div>
                    <div className="px-2.5 py-1 text-[10px] font-medium uppercase tracking-wider opacity-45">
                      Local Projects ({filteredRepos.length})
                    </div>
                    <div className="glass-scroll scroll-fade-bottom max-h-48 overflow-y-auto space-y-0.5 pr-0.5 pb-4">
                      {filteredRepos.map((repo) => {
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
                      })}
                    </div>
                  </>
                )}

                <div className="mt-1.5 border-t border-[var(--glass-divider)] pt-2">
                  <a
                    href={GITHUB_REPO_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between rounded-xl bg-[var(--glass-hover)] px-3 py-2 text-[11.5px] font-medium transition hover:bg-[var(--glass-active)]"
                  >
                    <span className="flex items-center gap-2">
                      <GitHubMark className="h-3.5 w-3.5" />
                      <span>Run on your own repos</span>
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 opacity-65" />
                  </a>
                </div>
              </div>
            )}
          </div>

          {/* Prominent GitHub CTA Pill */}
          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Star GitCity on GitHub"
            className="vision-glass tactile-btn flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[12.5px] font-medium whitespace-nowrap hover:brightness-110"
          >
            <GitHubMark className="h-3.5 w-3.5" />
            <span>GitHub</span>
            <ArrowUpRight className="h-3.5 w-3.5 opacity-65" />
          </a>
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
