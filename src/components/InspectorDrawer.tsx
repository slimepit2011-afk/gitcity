import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Loader2, MapPin, WrapText, X } from 'lucide-react';
import { getLanguageColor } from '../data/languages';
import { getArchetypeDisplayName, getMaterialDisplayName } from '../layout/cityLayout';
import { highlightCodeLine } from '../utils/syntaxHighlight';
import type { CityScanResult, CommitInfo, PlacedBuilding } from '../types/city';

interface InspectorDrawerProps {
  city: CityScanResult;
  building: PlacedBuilding | null;
  onClose: () => void;
  onFlyToDistrict: (districtName: string) => void;
}

interface LoadedFileDetail {
  content: string;
  totalLines: number;
  truncated: boolean;
  commits: CommitInfo[];
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const InspectorDrawer: React.FC<InspectorDrawerProps> = ({
  city,
  building,
  onClose,
  onFlyToDistrict,
}) => {
  const [detail, setDetail] = useState<LoadedFileDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<'code' | 'commits'>('code');
  const [softWrap, setSoftWrap] = useState(true);

  useEffect(() => {
    if (!building) {
      setDetail(null);
      setError(null);
      return;
    }

    const { file } = building;
    if (!city.files.some((f) => f.id === file.id)) {
      setDetail(null);
      setLoading(false);
      return;
    }
    setError(null);

    if (city.isDemo) {
      setLoading(false);
      setDetail({
        content: file.snippet ?? `// ${file.path}`,
        totalLines: file.loc,
        truncated: false,
        commits: file.commits ?? [],
      });
      return;
    }

    let cancelled = false;
    setLoading(true);
    setDetail(null);

    const params = new URLSearchParams({
      repo: city.repoName,
      file: file.path,
    });

    fetch(`/api/file?${params.toString()}`)
      .then(async (res) => {
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || `HTTP ${res.status}`);
        }
        return res.json();
      })
      .then((data) => {
        if (!cancelled) {
          setDetail({
            content: data.content ?? '',
            totalLines: data.totalLines ?? file.loc,
            truncated: Boolean(data.truncated),
            commits: Array.isArray(data.commits) ? data.commits : [],
          });
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load file');
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [building, city.files, city.isDemo, city.repoName]);

  const highlightedLines = useMemo(() => {
    if (!detail?.content) return [];
    return detail.content.split('\n').map((line) => highlightCodeLine(line));
  }, [detail?.content]);

  if (!building) return null;

  const { file } = building;
  const langColor = getLanguageColor(file.language);
  const heatPct = Math.round(file.recentActivity * 100);
  const archetypeLabel = getArchetypeDisplayName(building.archetype);
  const materialLabel = getMaterialDisplayName(building.materialKind);

  const handleCopyPath = async () => {
    try {
      await navigator.clipboard.writeText(file.path);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <aside className="vision-glass-drawer animate-drawer-in fixed top-5 right-5 bottom-5 z-30 flex w-[400px] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-[26px]">
      {/* Architectural Dossier Header */}
      <div className="border-b border-[var(--glass-divider)] px-5 pt-5 pb-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[10.5px] font-medium uppercase tracking-[0.08em] opacity-55">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: langColor }}
              />
              <span className="truncate">
                {materialLabel} · {archetypeLabel}
              </span>
            </div>
            <h2 className="font-editorial mt-1 truncate text-[28px] leading-[1.08] tracking-[-0.01em]">
              {file.name}
            </h2>
            <p className="mt-1 truncate font-mono text-[11px] opacity-50" title={file.path}>
              {file.path}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="tactile-btn rounded-full p-1.5 opacity-55 hover:bg-[var(--glass-hover)] hover:opacity-100 cursor-pointer"
            aria-label="Close inspector"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => onFlyToDistrict(file.district)}
            className="tactile-btn flex items-center gap-1.5 rounded-full bg-[var(--glass-hover)] px-2.5 py-1 text-[11px] font-medium ring-1 ring-[var(--glass-divider)] hover:bg-[var(--glass-active)] cursor-pointer"
          >
            <MapPin className="h-3 w-3 opacity-60" />
            {file.district}
          </button>
          <button
            type="button"
            onClick={handleCopyPath}
            className="tactile-btn flex items-center gap-1.5 rounded-full bg-[var(--glass-hover)] px-2.5 py-1 text-[11px] font-medium ring-1 ring-[var(--glass-divider)] hover:bg-[var(--glass-active)] cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-emerald-500" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3 w-3 opacity-60" />
                Copy Path
              </>
            )}
          </button>
        </div>
      </div>

      {/* Crisp Tabular Metrics Strip */}
      <div className="grid grid-cols-4 border-b border-[var(--glass-divider)] px-5 py-3">
        <div>
          <div className="text-[10px] font-medium opacity-45">Lines</div>
          <div className="mt-0.5 tabular-nums text-[13.5px] font-semibold">
            {file.loc.toLocaleString()}
          </div>
        </div>
        <div>
          <div className="text-[10px] font-medium opacity-45">Size</div>
          <div className="mt-0.5 tabular-nums text-[13.5px] font-semibold">
            {formatBytes(file.bytes)}
          </div>
        </div>
        <div>
          <div className="text-[10px] font-medium opacity-45">Commits</div>
          <div className="mt-0.5 tabular-nums text-[13.5px] font-semibold">
            {file.commitCount}
          </div>
        </div>
        <div>
          <div className="text-[10px] font-medium opacity-45">
            {city.isGitRepo ? 'Activity' : 'Recency'}
          </div>
          <div className="mt-0.5 tabular-nums text-[13.5px] font-semibold text-amber-500 dark:text-[#e6cca0]">
            {heatPct}%
          </div>
        </div>
      </div>

      {/* Segmented Control */}
      <div className="flex items-center justify-between border-b border-[var(--glass-divider)] px-5 py-2.5">
        <div className="flex items-center gap-1 rounded-full bg-[var(--glass-hover)] p-0.5 ring-1 ring-[var(--glass-divider)]">
          <button
            type="button"
            onClick={() => setActiveTab('code')}
            className={`tactile-btn rounded-full px-3 py-1 text-[11.5px] font-medium cursor-pointer ${
              activeTab === 'code' ? 'vision-pill-active' : 'opacity-65 hover:opacity-100'
            }`}
          >
            Source
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('commits')}
            className={`tactile-btn flex items-center gap-1.5 rounded-full px-3 py-1 text-[11.5px] font-medium cursor-pointer ${
              activeTab === 'commits' ? 'vision-pill-active' : 'opacity-65 hover:opacity-100'
            }`}
          >
            <span>Commits</span>
            {detail && detail.commits.length > 0 && (
              <span className="tabular-nums text-[10px] opacity-65">
                {detail.commits.length}
              </span>
            )}
          </button>
        </div>

        {activeTab === 'code' && (
          <button
            type="button"
            onClick={() => setSoftWrap((w) => !w)}
            title={softWrap ? 'Disable soft wrap' : 'Enable soft wrap'}
            className={`tactile-btn rounded-full p-1.5 cursor-pointer ${
              softWrap
                ? 'bg-[var(--glass-active)]'
                : 'opacity-55 hover:bg-[var(--glass-hover)] hover:opacity-100'
            }`}
          >
            <WrapText className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Content Area */}
      <div className="glass-scroll flex-1 overflow-auto p-4 select-text">
        {loading ? (
          <div className="flex h-40 items-center justify-center gap-2 text-xs opacity-50">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Loading file…
          </div>
        ) : error ? (
          <div className="rounded-2xl bg-[var(--glass-hover)] p-3.5 text-xs text-rose-400 ring-1 ring-rose-400/20">
            {error}
          </div>
        ) : activeTab === 'code' ? (
          <div
            className="rounded-2xl p-3.5 ring-1 ring-white/[0.08] text-slate-200"
            style={{ backgroundColor: 'var(--code-surface)' }}
          >
            <pre className="glass-scroll font-mono text-[11px] leading-[1.65] overflow-x-auto">
              {highlightedLines.map((nodes, idx) => (
                <div key={idx} className="flex hover:bg-white/[0.03]">
                  <span className="mr-3.5 inline-block w-7 shrink-0 select-none text-right tabular-nums text-white/30">
                    {idx + 1}
                  </span>
                  <span className={softWrap ? 'whitespace-pre-wrap break-words' : 'whitespace-pre'}>
                    {nodes}
                  </span>
                </div>
              ))}
            </pre>
            {(detail?.truncated ||
              (city.isDemo && detail && detail.totalLines > highlightedLines.length)) && (
              <div className="mt-3 border-t border-white/[0.08] pt-2 text-[10.5px] text-white/45 tabular-nums">
                {city.isDemo
                  ? `Demo excerpt · ${highlightedLines.length} of ${detail.totalLines.toLocaleString()} lines`
                  : `Showing first ${highlightedLines.length} of ${detail.totalLines.toLocaleString()} lines`}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            {!detail || detail.commits.length === 0 ? (
              <div className="rounded-2xl bg-[var(--glass-hover)] p-6 text-center text-xs opacity-50 ring-1 ring-[var(--glass-divider)]">
                No git commit history for this file.
              </div>
            ) : (
              detail.commits.map((c) => (
                <div
                  key={`${c.hash}-${c.date}`}
                  className="rounded-2xl bg-[var(--glass-hover)] p-3 ring-1 ring-[var(--glass-divider)] transition hover:bg-[var(--glass-active)]"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-mono text-[10.5px] opacity-60">{c.hash}</span>
                    <span className="tabular-nums opacity-50">{c.relativeTime}</span>
                  </div>
                  <div className="mt-1 text-[12.5px] font-medium leading-snug">{c.message}</div>
                  <div className="mt-1 text-[10.5px] opacity-50">{c.author}</div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
