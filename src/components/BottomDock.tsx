import React, { useEffect, useRef, useState } from 'react';
import { ChevronUp, Layers, MapPin } from 'lucide-react';
import type { CameraPreset, LanguageStat, PlacedDistrict } from '../types/city';

interface BottomDockProps {
  activePreset: CameraPreset;
  languages: LanguageStat[];
  districts: PlacedDistrict[];
  isGitRepo: boolean;
  activeLanguage: string | null;
  hotOnly: boolean;
  drawerOpen: boolean;
  onPresetChange: (preset: CameraPreset) => void;
  onSelectLanguage: (lang: string | null) => void;
  onFlyToDistrict: (district: PlacedDistrict) => void;
  onHoverDistrict: (districtName: string | null) => void;
  onToggleHotOnly: () => void;
}

const PRESETS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'harbor', label: 'Harbor' },
  { id: 'aerial', label: 'Aerial' },
  { id: 'street', label: 'Street' },
  { id: 'top', label: 'Top' },
];

export const BottomDock: React.FC<BottomDockProps> = ({
  activePreset,
  languages,
  districts,
  isGitRepo,
  activeLanguage,
  hotOnly,
  drawerOpen,
  onPresetChange,
  onSelectLanguage,
  onFlyToDistrict,
  onHoverDistrict,
  onToggleHotOnly,
}) => {
  const [langOpen, setLangOpen] = useState(false);
  const [districtsOpen, setDistrictsOpen] = useState(false);
  const langRef = useRef<HTMLDivElement>(null);
  const districtsRef = useRef<HTMLDivElement>(null);

  const activeLangMeta = languages.find((l) => l.language === activeLanguage);

  useEffect(() => {
    const onOutsideClick = (e: MouseEvent) => {
      if (langRef.current && !langRef.current.contains(e.target as Node)) {
        setLangOpen(false);
      }
      if (districtsRef.current && !districtsRef.current.contains(e.target as Node)) {
        setDistrictsOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLangOpen(false);
        setDistrictsOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutsideClick);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutsideClick);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  return (
    <div
      className={`pointer-events-none fixed z-30 -translate-x-1/2 transition-[left] duration-300 ease-out ${
        drawerOpen ? 'left-1/2 lg:left-[calc(50%-210px)]' : 'left-1/2'
      }`}
      style={{ bottom: 'max(20px, env(safe-area-inset-bottom))' }}
    >
      <div className="pointer-events-auto vision-glass flex items-center gap-1 rounded-full p-1 whitespace-nowrap">
        <div className="flex items-center gap-0.5">
          {PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onPresetChange(preset.id)}
              className={`tactile-btn rounded-full px-2.5 py-1 text-[11.5px] font-medium cursor-pointer ${
                activePreset === preset.id
                  ? 'vision-pill-active'
                  : 'opacity-65 hover:bg-[var(--glass-hover)] hover:opacity-100'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="mx-1 h-3.5 w-px bg-[var(--glass-divider)]" />

        <div className="relative" ref={langRef}>
          <button
            type="button"
            onClick={() => {
              setLangOpen((v) => !v);
              setDistrictsOpen(false);
            }}
            className={`tactile-btn flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-medium cursor-pointer ${
              activeLanguage || langOpen
                ? 'vision-pill-active'
                : 'opacity-70 hover:bg-[var(--glass-hover)] hover:opacity-100'
            }`}
          >
            {activeLangMeta ? (
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: activeLangMeta.color }}
              />
            ) : (
              <Layers className="h-3 w-3 opacity-60" />
            )}
            <span>{activeLangMeta ? activeLangMeta.language : 'Languages'}</span>
            <ChevronUp
              className={`h-3 w-3 opacity-50 transition-transform ${
                langOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {langOpen && (
            <div className="vision-glass-popover animate-palette-in absolute bottom-full left-1/2 mb-2.5 w-56 -translate-x-1/2 rounded-2xl p-1.5">
              <button
                type="button"
                onClick={() => {
                  onSelectLanguage(null);
                  setLangOpen(false);
                }}
                className={`mb-0.5 flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-xs transition cursor-pointer ${
                  activeLanguage === null
                    ? 'bg-[var(--glass-active)] font-medium'
                    : 'opacity-75 hover:bg-[var(--glass-hover)] hover:opacity-100'
                }`}
              >
                <span>All Languages</span>
                <span className="tabular-nums text-[10px] opacity-55">
                  {languages.reduce((s, l) => s + l.fileCount, 0)}
                </span>
              </button>

              <div className="glass-scroll scroll-fade-bottom max-h-56 overflow-y-auto space-y-0.5 pr-0.5 pb-4">
                {languages.map((lang) => {
                  const selected = activeLanguage === lang.language;
                  return (
                    <button
                      key={lang.language}
                      type="button"
                      onClick={() => {
                        onSelectLanguage(selected ? null : lang.language);
                        setLangOpen(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-xs transition cursor-pointer ${
                        selected
                          ? 'bg-[var(--glass-active)] font-medium'
                          : 'opacity-80 hover:bg-[var(--glass-hover)] hover:opacity-100'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: lang.color }}
                        />
                        <span>{lang.language}</span>
                      </span>
                      <span className="tabular-nums text-[10px] opacity-55">
                        {lang.fileCount}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="relative" ref={districtsRef}>
          <button
            type="button"
            onClick={() => {
              setDistrictsOpen((v) => !v);
              setLangOpen(false);
            }}
            className={`tactile-btn flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-medium cursor-pointer ${
              districtsOpen
                ? 'vision-pill-active'
                : 'opacity-70 hover:bg-[var(--glass-hover)] hover:opacity-100'
            }`}
          >
            <MapPin className="h-3 w-3 opacity-60" />
            <span>Districts</span>
          </button>

          {districtsOpen && (
            <div className="vision-glass-popover animate-palette-in absolute bottom-full left-1/2 mb-2.5 w-60 -translate-x-1/2 rounded-2xl p-1.5">
              <div
                className="glass-scroll scroll-fade-bottom max-h-60 overflow-y-auto space-y-0.5 pr-0.5 pb-4"
                onMouseLeave={() => onHoverDistrict(null)}
              >
                {districts.map((d) => (
                  <button
                    key={d.name}
                    type="button"
                    onMouseEnter={() => onHoverDistrict(d.name)}
                    onClick={() => {
                      onHoverDistrict(null);
                      onFlyToDistrict(d);
                      setDistrictsOpen(false);
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-left text-xs opacity-80 transition hover:bg-[var(--glass-hover)] hover:opacity-100 cursor-pointer"
                  >
                    <span className="flex items-center gap-2 truncate">
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: d.accentHex }}
                      />
                      <span className="truncate">{d.name}</span>
                    </span>
                    <span className="ml-2 shrink-0 tabular-nums text-[10px] opacity-50">
                      {d.fileCount}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleHotOnly}
          className={`tactile-btn rounded-full px-2.5 py-1 text-[11.5px] font-medium cursor-pointer ${
            hotOnly
              ? 'vision-pill-active'
              : 'opacity-65 hover:bg-[var(--glass-hover)] hover:opacity-100'
          }`}
          title={isGitRepo ? 'Filter to recently active files' : 'Filter to recently modified files'}
        >
          {isGitRepo ? 'Active' : 'Recent'}
        </button>
      </div>
    </div>
  );
};
