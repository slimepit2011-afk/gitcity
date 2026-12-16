import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createDemoCity, type DemoCityMeta } from './data/demoCity';
import { buildCityLayout } from './layout/cityLayout';
import { CityScene, type HoverEvent } from './engine/CityScene';
import { GITHUB_REPO_URL, TopBar } from './components/TopBar';
import { CommandPalette } from './components/CommandPalette';
import { HoverTooltip } from './components/HoverTooltip';
import { InspectorDrawer } from './components/InspectorDrawer';
import { BottomDock } from './components/BottomDock';
import type {
  CameraPreset,
  CityScanResult,
  CityTheme,
  PlacedBuilding,
  PlacedDistrict,
  RepoEntry,
} from './types/city';

export const App: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<CityScene | null>(null);

  const [city, setCity] = useState<CityScanResult>(() => createDemoCity());
  const [repos, setRepos] = useState<RepoEntry[]>([]);
  const [loadingRepo, setLoadingRepo] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [theme, setTheme] = useState<CityTheme>('golden');
  const [chromeHidden, setChromeHidden] = useState(false);
  const [activePreset, setActivePreset] = useState<CameraPreset>('harbor');
  const [searchOpen, setSearchOpen] = useState(false);
  const [fps, setFps] = useState(60);

  // Choreographed preloader tracking real texture readiness
  const [loadProgress, setLoadProgress] = useState(0);
  const [preloaderDone, setPreloaderDone] = useState(false);

  const [hoverState, setHoverState] = useState<HoverEvent>({
    building: null,
    screenX: 0,
    screenY: 0,
  });
  const [selectedBuilding, setSelectedBuilding] = useState<PlacedBuilding | null>(null);

  const [activeLanguage, setActiveLanguage] = useState<string | null>(null);
  const [hotOnly, setHotOnly] = useState(false);

  const layout = useMemo(() => buildCityLayout(city), [city]);

  useEffect(() => {
    // Only probe the local read-only scanner in local dev mode — never on public web deploys
    if (!import.meta.env.DEV) return;
    fetch('/api/repos')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.repos)) {
          setRepos(data.repos);
        }
      })
      .catch(() => {
        // Offline / static fallback
      });
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const scene = new CityScene(el, {
      onHover: (ev) => setHoverState(ev),
      onSelect: (building) => setSelectedBuilding(building),
      onFpsUpdate: (nextFps) => setFps(nextFps),
      onLoadProgress: (p) => setLoadProgress(p),
    });

    sceneRef.current = scene;
    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
  }, []);

  // Guarantee preloader wipes away smoothly once assets load (or max 1.2s fallback)
  useEffect(() => {
    if (loadProgress >= 1) {
      const t = setTimeout(() => setPreloaderDone(true), 220);
      return () => clearTimeout(t);
    }
    const fallback = setTimeout(() => setPreloaderDone(true), 1400);
    return () => clearTimeout(fallback);
  }, [loadProgress]);

  useEffect(() => {
    sceneRef.current?.setTheme(theme);
  }, [theme]);

  useEffect(() => {
    sceneRef.current?.setCityLayout(layout);
    setSelectedBuilding(null);
    setHoverState({ building: null, screenX: 0, screenY: 0 });
    setActiveLanguage(null);
    setHotOnly(false);
    setActivePreset('harbor');
  }, [layout]);

  useEffect(() => {
    sceneRef.current?.setFilters(activeLanguage, hotOnly ? 0.65 : 0);
  }, [activeLanguage, hotOnly]);

  // Global keyboard shortcuts (⌘K search, 1-5 presets, H focus mode, T theme, R reset, Esc close)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
        return;
      }
      const target = e.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);
      if (typing || searchOpen) return;

      const k = e.key.toLowerCase();
      if (e.key === 'Escape' && selectedBuilding) {
        setSelectedBuilding(null);
        sceneRef.current?.selectBuildingById(null, false);
      } else if (k === 'h' && !e.metaKey && !e.ctrlKey) {
        setChromeHidden((v) => !v);
      } else if (k === 't' && !e.metaKey && !e.ctrlKey) {
        setTheme((prev) =>
          prev === 'golden' ? 'dusk' : prev === 'dusk' ? 'day' : 'golden'
        );
      } else if (k === '1') {
        setActivePreset('overview');
        sceneRef.current?.setPreset('overview', true);
      } else if (k === '2') {
        setActivePreset('harbor');
        sceneRef.current?.setPreset('harbor', true);
      } else if (k === '3') {
        setActivePreset('aerial');
        sceneRef.current?.setPreset('aerial', true);
      } else if (k === '4') {
        setActivePreset('street');
        sceneRef.current?.setPreset('street', true);
      } else if (k === '5') {
        setActivePreset('top');
        sceneRef.current?.setPreset('top', true);
      } else if (k === 'r' && !e.metaKey && !e.ctrlKey) {
        setActivePreset('overview');
        sceneRef.current?.setPreset('overview', true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchOpen, selectedBuilding]);

  const handleSelectDemo = useCallback((demoId: DemoCityMeta['id']) => {
    setErrorBanner(null);
    setSelectedBuilding(null);
    setCity(createDemoCity(demoId));
  }, []);

  const handleSelectRepo = useCallback(async (repoName: string) => {
    setLoadingRepo(true);
    setErrorBanner(null);
    setSelectedBuilding(null);
    try {
      const res = await fetch(`/api/scan?repo=${encodeURIComponent(repoName)}`);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || `Failed to scan ${repoName}`);
      }
      const data: CityScanResult = await res.json();
      if (data.totalFiles === 0) {
        setErrorBanner(`No scannable source files found in "${repoName}".`);
      } else {
        setCity(data);
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to scan repository');
    } finally {
      setLoadingRepo(false);
    }
  }, []);

  const handlePresetChange = useCallback((preset: CameraPreset) => {
    setActivePreset(preset);
    sceneRef.current?.setPreset(preset, true);
  }, []);

  const handleFlyToBuilding = useCallback((building: PlacedBuilding) => {
    setSelectedBuilding(building);
    sceneRef.current?.selectBuildingById(building.file.id, true);
  }, []);

  const handleFlyToDistrict = useCallback((district: PlacedDistrict) => {
    sceneRef.current?.flyToDistrict(district);
  }, []);

  const handleHoverDistrict = useCallback((districtName: string | null) => {
    sceneRef.current?.highlightDistrict(districtName);
  }, []);

  const handleFlyToDistrictByName = useCallback(
    (districtName: string) => {
      const target = layout.districts.find((d) => d.name === districtName);
      if (target) {
        sceneRef.current?.flyToDistrict(target);
      }
    },
    [layout.districts]
  );

  const handleCloseInspector = useCallback(() => {
    setSelectedBuilding(null);
    sceneRef.current?.selectBuildingById(null, false);
  }, []);

  return (
    <div
      data-theme={theme}
      data-fps={fps}
      className="relative h-screen w-screen overflow-hidden"
    >
      <h1 className="sr-only">GitCity — Architectural 3D Codebase Harbor</h1>

      {/* 100% Full-Bleed Architectural 3D Harbor Canvas */}
      <div
        ref={containerRef}
        className="h-full w-full cursor-grab active:cursor-grabbing touch-none"
      />

      {/* Choreographed Atmospheric Preloader Curtain */}
      <div
        aria-hidden={preloaderDone}
        className={`pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0b101b] transition-transform duration-700 ${
          preloaderDone ? '-translate-y-full' : 'translate-y-0'
        }`}
        style={{ transitionTimingFunction: 'cubic-bezier(0.86, 0, 0.07, 1)' }}
      >
        <div className="font-editorial text-5xl tracking-[-0.01em] text-white/95">
          GitCity
        </div>
        <div className="mt-3 font-mono text-xs tabular-nums tracking-widest text-white/45">
          {String(Math.round(loadProgress * 100)).padStart(2, '0')}%
        </div>
      </div>

      {/* Top-Left Repo/Search Pill & Top-Right Golden/Dusk/Day + Focus Pill */}
      <TopBar
        city={city}
        repos={repos}
        loading={loadingRepo}
        theme={theme}
        chromeHidden={chromeHidden}
        drawerOpen={selectedBuilding !== null}
        onSelectDemo={handleSelectDemo}
        onSelectRepo={handleSelectRepo}
        onOpenSearch={() => setSearchOpen(true)}
        onSelectTheme={setTheme}
        onToggleChrome={() => setChromeHidden((v) => !v)}
      />

      {/* Quiet Error Toast */}
      {errorBanner && !chromeHidden && (
        <div className="vision-glass-popover fixed top-5 left-1/2 z-40 -translate-x-1/2 rounded-full px-4 py-2 text-xs flex items-center gap-3">
          <span>{errorBanner}</span>
          <button
            type="button"
            onClick={() => setErrorBanner(null)}
            className="opacity-55 hover:opacity-100 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Quiet Cursor Hover Tag */}
      {!searchOpen && !chromeHidden && (
        <HoverTooltip
          building={hoverState.building}
          x={hoverState.screenX}
          y={hoverState.screenY}
        />
      )}

      {/* Right Slide-Over Architectural Dossier Drawer */}
      {!chromeHidden && (
        <InspectorDrawer
          city={city}
          building={selectedBuilding}
          onClose={handleCloseInspector}
          onFlyToDistrict={handleFlyToDistrictByName}
        />
      )}

      {/* Bottom-Center Quiet Camera & Filter Pill */}
      {!chromeHidden && (
        <BottomDock
          activePreset={activePreset}
          languages={city.languages}
          districts={layout.districts}
          isGitRepo={city.isGitRepo}
          activeLanguage={activeLanguage}
          hotOnly={hotOnly}
          drawerOpen={selectedBuilding !== null}
          onPresetChange={handlePresetChange}
          onSelectLanguage={setActiveLanguage}
          onFlyToDistrict={handleFlyToDistrict}
          onHoverDistrict={handleHoverDistrict}
          onToggleHotOnly={() => setHotOnly((v) => !v)}
        />
      )}

      {/* Bottom-Right Open Source GitHub Attribution Pill (hides when drawer is open) */}
      {!chromeHidden && !selectedBuilding && (
        <a
          href={GITHUB_REPO_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="vision-glass tactile-btn fixed right-5 z-30 hidden lg:flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[11.5px] font-medium opacity-85 hover:opacity-100"
          style={{ bottom: 'max(20px, env(safe-area-inset-bottom))' }}
        >
          <span>Open Source</span>
          <span className="opacity-45">·</span>
          <span>Star on GitHub ↗</span>
        </a>
      )}

      {/* ⌘K Spotlight Command Palette */}
      <CommandPalette
        open={searchOpen}
        layout={layout}
        onClose={() => setSearchOpen(false)}
        onFlyToBuilding={handleFlyToBuilding}
        onFlyToDistrict={handleFlyToDistrict}
      />
    </div>
  );
};

export default App;
