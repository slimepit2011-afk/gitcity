import React, { useEffect, useMemo, useState } from 'react';
import { FileCode2, MapPin, Search, X } from 'lucide-react';
import { getLanguageColor } from '../data/languages';
import type { CityLayout, PlacedBuilding, PlacedDistrict } from '../types/city';

interface CommandPaletteProps {
  open: boolean;
  layout: CityLayout;
  onClose: () => void;
  onFlyToBuilding: (building: PlacedBuilding) => void;
  onFlyToDistrict: (district: PlacedDistrict) => void;
}

type SearchResultItem =
  | { kind: 'district'; district: PlacedDistrict; score: number }
  | { kind: 'building'; building: PlacedBuilding; score: number };

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  layout,
  onClose,
  onFlyToBuilding,
  onFlyToDistrict,
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
    }
  }, [open]);

  const results = useMemo<SearchResultItem[]>(() => {
    const q = query.trim().toLowerCase();
    const items: SearchResultItem[] = [];

    for (const d of layout.districts) {
      const name = d.name.toLowerCase();
      if (!q || name.includes(q)) {
        const score = !q ? d.totalLoc / 1000 : name.startsWith(q) ? 100 : 60;
        items.push({ kind: 'district', district: d, score });
      }
    }

    for (const b of layout.buildings) {
      const name = b.file.name.toLowerCase();
      const full = b.file.path.toLowerCase();
      const lang = b.file.language.toLowerCase();
      if (!q || name.includes(q) || full.includes(q) || lang.includes(q)) {
        let score = b.file.loc / 200 + b.file.recentActivity * 5;
        if (q) {
          if (name === q) score += 200;
          else if (name.startsWith(q)) score += 120;
          else if (name.includes(q)) score += 80;
          else score += 35;
        }
        items.push({ kind: 'building', building: b, score });
      }
    }

    items.sort((a, b) => b.score - a.score);
    return items.slice(0, 22);
  }, [layout, query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((i) => (results.length > 0 ? (i + 1) % results.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((i) =>
          results.length > 0 ? (i - 1 + results.length) % results.length : 0
        );
      } else if (e.key === 'Enter' && results[selectedIndex]) {
        e.preventDefault();
        const item = results[selectedIndex];
        if (item.kind === 'building') {
          onFlyToBuilding(item.building);
        } else {
          onFlyToDistrict(item.district);
        }
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, results, selectedIndex, onClose, onFlyToBuilding, onFlyToDistrict]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/35 pt-[14vh] backdrop-blur-[3px]"
      onMouseDown={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search files and districts"
        className="vision-glass-popover animate-palette-in w-full max-w-lg overflow-hidden rounded-[24px]"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-[var(--glass-divider)] px-4 py-3.5">
          <Search className="h-4 w-4 opacity-50" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to file or district…"
            className="w-full bg-transparent text-[14px] outline-none placeholder:opacity-45"
            autoFocus
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1 opacity-50 transition hover:bg-[var(--glass-hover)] hover:opacity-100 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="glass-scroll scroll-fade-bottom max-h-[360px] overflow-y-auto px-2 py-2 pb-5">
          {results.length === 0 ? (
            <div className="py-10 text-center text-xs opacity-50">
              No matching files or districts
            </div>
          ) : (
            results.map((item, idx) => {
              const active = idx === selectedIndex;
              if (item.kind === 'district') {
                const d = item.district;
                return (
                  <button
                    key={`d-${d.name}`}
                    type="button"
                    onMouseEnter={() => setSelectedIndex(idx)}
                    onClick={() => {
                      onFlyToDistrict(d);
                      onClose();
                    }}
                    className={`flex w-full items-center justify-between rounded-2xl px-3 py-2 text-left transition cursor-pointer ${
                      active ? 'bg-[var(--glass-active)]' : 'hover:bg-[var(--glass-hover)]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <MapPin className="h-3.5 w-3.5 shrink-0 opacity-50" />
                      <div className="min-w-0">
                        <div className="truncate text-[13px] font-medium">{d.name}</div>
                        <div className="text-[11px] opacity-50">
                          District · {d.fileCount} {d.fileCount === 1 ? 'file' : 'files'}
                        </div>
                      </div>
                    </div>
                    <div className="ml-3 shrink-0 tabular-nums text-[11px] opacity-60">
                      {d.totalLoc.toLocaleString()} LOC
                    </div>
                  </button>
                );
              }

              const b = item.building;
              const langColor = getLanguageColor(b.file.language);
              return (
                <button
                  key={`b-${b.file.id}`}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => {
                    onFlyToBuilding(b);
                    onClose();
                  }}
                  className={`flex w-full items-center justify-between rounded-2xl px-3 py-2 text-left transition cursor-pointer ${
                    active ? 'bg-[var(--glass-active)]' : 'hover:bg-[var(--glass-hover)]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileCode2
                      className="h-3.5 w-3.5 shrink-0"
                      style={{ color: langColor }}
                    />
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-medium">{b.file.name}</div>
                      <div className="truncate font-mono text-[10.5px] opacity-50">
                        {b.file.path}
                      </div>
                    </div>
                  </div>
                  <div className="ml-3 flex shrink-0 items-center gap-2.5">
                    <span className="text-[10.5px] opacity-55">{b.file.language}</span>
                    <span className="tabular-nums text-[11px] opacity-70">
                      {b.file.loc.toLocaleString()}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[var(--glass-divider)] px-4 py-2 text-[10.5px] opacity-50">
          <span>↑↓ Navigate · ↵ Fly</span>
          <span>ESC Close</span>
        </div>
      </div>
    </div>
  );
};
