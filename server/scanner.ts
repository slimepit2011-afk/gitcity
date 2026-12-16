import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { detectLanguage, getLanguageColor } from '../src/data/languages.ts';
import type {
  CityScanResult,
  CommitInfo,
  DistrictSummary,
  FileNode,
  LanguageStat,
  RepoEntry,
} from '../src/types/city';

const execFileAsync = promisify(execFile);

const PROJECTS_ROOT = '/Users/jeremy/Projects';
const MAX_FILES = 2000;
const MAX_FILE_BYTES = 512 * 1024;
const MAX_PREVIEW_LINES = 350;

const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  '.hg',
  '.svn',
  'dist',
  'build',
  'out',
  '.next',
  '.nuxt',
  '.svelte-kit',
  '.turbo',
  '.cache',
  '.parcel-cache',
  '.vite',
  'coverage',
  'target',
  'vendor',
  '.venv',
  'venv',
  '__pycache__',
  '.mypy_cache',
  '.pytest_cache',
  '.idea',
  '.vscode',
  '.DS_Store',
  'Pods',
  '.gradle',
]);

const BINARY_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.avif', '.ico', '.bmp', '.tiff', '.psd',
  '.pdf', '.zip', '.tar', '.gz', '.bz2', '.7z', '.rar', '.xz',
  '.mp4', '.mov', '.avi', '.mkv', '.webm', '.mp3', '.wav', '.ogg', '.flac', '.m4a',
  '.woff', '.woff2', '.ttf', '.otf', '.eot',
  '.exe', '.dll', '.so', '.dylib', '.bin', '.dmg', '.pkg', '.app',
  '.wasm', '.pyc', '.pyo', '.class', '.jar', '.o', '.a',
  '.sqlite', '.sqlite3', '.db', '.parquet', '.arrow', '.pkl', '.pt', '.pth', '.onnx', '.safetensors',
  '.DS_Store',
]);

const IGNORED_FILES = new Set([
  'package-lock.json',
  'yarn.lock',
  'pnpm-lock.yaml',
  'bun.lockb',
  'Cargo.lock',
  'poetry.lock',
  '.DS_Store',
]);

function isSensitiveFile(filePath: string): boolean {
  const base = path.basename(filePath).toLowerCase();
  if (base === '.env' || base.startsWith('.env.')) return true;
  if (base.endsWith('.pem') || base.endsWith('.key') || base.endsWith('.p12')) return true;
  if (base.includes('id_rsa') || base.includes('id_ed25519')) return true;
  return false;
}

async function resolveSafeRepo(repoParam: string): Promise<string | null> {
  if (!repoParam || typeof repoParam !== 'string') return null;
  const cleaned = repoParam.trim();
  const candidate = path.isAbsolute(cleaned)
    ? cleaned
    : path.join(PROJECTS_ROOT, cleaned);

  try {
    const rootReal = await fs.realpath(PROJECTS_ROOT);
    const targetReal = await fs.realpath(candidate);
    if (targetReal === rootReal || !targetReal.startsWith(rootReal + path.sep)) {
      return null;
    }
    const stat = await fs.stat(targetReal);
    if (!stat.isDirectory()) return null;
    return targetReal;
  } catch {
    return null;
  }
}

function formatRelativeTime(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  if (Number.isNaN(diffMs) || diffMs < 0) return 'just now';
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return `${Math.max(1, mins)}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  return `${Math.floor(months / 12)}y ago`;
}

interface GitActivityMap {
  isGitRepo: boolean;
  counts: Map<string, number>;
  latestMs: Map<string, number>;
}

async function getGitActivity(repoPath: string): Promise<GitActivityMap> {
  const counts = new Map<string, number>();
  const latestMs = new Map<string, number>();

  try {
    await fs.access(path.join(repoPath, '.git'));
  } catch {
    return { isGitRepo: false, counts, latestMs };
  }

  try {
    const { stdout } = await execFileAsync(
      'git',
      ['log', '-n', '250', '--name-only', '--format=COMMIT|%aI'],
      {
        cwd: repoPath,
        timeout: 3500,
        maxBuffer: 4 * 1024 * 1024,
      }
    );

    let currentMs = 0;
    const lines = stdout.split('\n');
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      if (line.startsWith('COMMIT|')) {
        const parsed = Date.parse(line.slice(7));
        currentMs = Number.isNaN(parsed) ? 0 : parsed;
      } else {
        counts.set(line, (counts.get(line) ?? 0) + 1);
        const prev = latestMs.get(line) ?? 0;
        if (currentMs > prev) latestMs.set(line, currentMs);
      }
    }
    return { isGitRepo: true, counts, latestMs };
  } catch {
    return { isGitRepo: true, counts, latestMs };
  }
}

async function getFileCommits(repoPath: string, relPath: string): Promise<CommitInfo[]> {
  try {
    const { stdout } = await execFileAsync(
      'git',
      ['log', '-n', '8', '--format=%h|%an|%aI|%s', '--', relPath],
      {
        cwd: repoPath,
        timeout: 2500,
        maxBuffer: 512 * 1024,
      }
    );

    return stdout
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .map((line) => {
        const parts = line.split('|');
        const hash = parts[0] ?? '';
        const author = parts[1] ?? 'Unknown';
        const date = parts[2] ?? new Date().toISOString();
        const message = parts.slice(3).join('|') || 'Update';
        return {
          hash,
          author,
          date,
          relativeTime: formatRelativeTime(date),
          message,
        };
      });
  } catch {
    return [];
  }
}

function computeDistrictKey(relPath: string): string {
  const parts = relPath.split('/').filter(Boolean);
  if (parts.length <= 1) return 'root';
  if (parts.length >= 3 && (parts[0] === 'src' || parts[0] === 'app' || parts[0] === 'packages' || parts[0] === 'lib')) {
    return `${parts[0]}/${parts[1]}`;
  }
  return parts[0];
}

async function scanRepository(repoPath: string): Promise<CityScanResult> {
  const repoName = path.basename(repoPath);
  const gitActivity = await getGitActivity(repoPath);

  const files: FileNode[] = [];
  let truncated = false;

  async function walk(currentDir: string, depth: number): Promise<void> {
    if (depth > 10 || files.length >= MAX_FILES) {
      if (files.length >= MAX_FILES) truncated = true;
      return;
    }

    let entries;
    try {
      entries = await fs.readdir(currentDir, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      if (files.length >= MAX_FILES) {
        truncated = true;
        return;
      }
      if (entry.isSymbolicLink()) continue;

      const name = entry.name;
      if (entry.isDirectory()) {
        if (IGNORED_DIRS.has(name) || name.startsWith('.')) continue;
        await walk(path.join(currentDir, name), depth + 1);
      } else if (entry.isFile()) {
        if (IGNORED_FILES.has(name)) continue;
        const ext = path.extname(name).toLowerCase();
        if (BINARY_EXTENSIONS.has(ext)) continue;

        const fullPath = path.join(currentDir, name);
        const relPath = path.relative(repoPath, fullPath).split(path.sep).join('/');
        if (isSensitiveFile(relPath)) continue;

        try {
          const stat = await fs.stat(fullPath);
          if (stat.size > MAX_FILE_BYTES) continue;

          let loc = 1;
          if (stat.size > 0) {
            const content = await fs.readFile(fullPath, 'utf8');
            // Skip files with null bytes (binary disguised without extension)
            if (content.includes('\u0000')) continue;
            loc = content.split('\n').length;
          }

          const language = detectLanguage(ext);
          const district = computeDistrictKey(relPath);
          const commitCount = gitActivity.counts.get(relPath) ?? 0;
          const gitLatest = gitActivity.latestMs.get(relPath) ?? 0;
          const lastModifiedMs = Math.max(gitLatest, stat.mtimeMs);

          // Compute normalized recency heat (0..1)
          const ageDays = Math.max(0, (Date.now() - lastModifiedMs) / (1000 * 60 * 60 * 24));
          const recencyScore = Math.exp(-ageDays / 21); // decays smoothly over ~3 weeks
          const freqBoost = Math.min(0.4, commitCount * 0.05);
          const recentActivity = Math.min(1, Number((recencyScore * 0.75 + freqBoost).toFixed(3)));

          files.push({
            id: relPath,
            name,
            path: relPath,
            district,
            extension: ext || '(none)',
            language,
            loc: Math.max(1, loc),
            bytes: stat.size,
            lastModifiedMs,
            commitCount,
            recentActivity,
          });
        } catch {
          // Ignore unreadable files
        }
      }
    }
  }

  await walk(repoPath, 0);

  // Aggregate districts & languages
  const districtMap = new Map<
    string,
    { fileCount: number; totalLoc: number; langCounts: Map<string, number>; activitySum: number }
  >();
  const langMap = new Map<string, { fileCount: number; totalLoc: number }>();

  let totalLoc = 0;
  for (const f of files) {
    totalLoc += f.loc;

    const d = districtMap.get(f.district) ?? {
      fileCount: 0,
      totalLoc: 0,
      langCounts: new Map<string, number>(),
      activitySum: 0,
    };
    d.fileCount += 1;
    d.totalLoc += f.loc;
    d.activitySum += f.recentActivity;
    d.langCounts.set(f.language, (d.langCounts.get(f.language) ?? 0) + f.loc);
    districtMap.set(f.district, d);

    const l = langMap.get(f.language) ?? { fileCount: 0, totalLoc: 0 };
    l.fileCount += 1;
    l.totalLoc += f.loc;
    langMap.set(f.language, l);
  }

  const districts: DistrictSummary[] = Array.from(districtMap.entries())
    .map(([name, info]) => {
      let dominantLanguage = 'Other';
      let maxLangLoc = -1;
      for (const [lang, loc] of info.langCounts.entries()) {
        if (loc > maxLangLoc) {
          maxLangLoc = loc;
          dominantLanguage = lang;
        }
      }
      return {
        name,
        fileCount: info.fileCount,
        totalLoc: info.totalLoc,
        dominantLanguage,
        avgActivity: Number((info.activitySum / Math.max(1, info.fileCount)).toFixed(3)),
      };
    })
    .sort((a, b) => b.totalLoc - a.totalLoc);

  const languages: LanguageStat[] = Array.from(langMap.entries())
    .map(([language, stat]) => ({
      language,
      color: getLanguageColor(language),
      fileCount: stat.fileCount,
      totalLoc: stat.totalLoc,
    }))
    .sort((a, b) => b.totalLoc - a.totalLoc);

  return {
    repoName,
    repoPath,
    isDemo: false,
    isGitRepo: gitActivity.isGitRepo,
    scannedAt: new Date().toISOString(),
    truncated,
    totalFiles: files.length,
    totalLoc,
    totalDistricts: districts.length,
    files,
    districts,
    languages,
  };
}

async function listRepos(): Promise<RepoEntry[]> {
  try {
    const entries = await fs.readdir(PROJECTS_ROOT, { withFileTypes: true });
    const repos: RepoEntry[] = [];

    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
      const fullPath = path.join(PROJECTS_ROOT, entry.name);
      try {
        const stat = await fs.stat(fullPath);
        let isGitRepo = false;
        try {
          await fs.access(path.join(fullPath, '.git'));
          isGitRepo = true;
        } catch {
          isGitRepo = false;
        }
        repos.push({
          name: entry.name,
          path: fullPath,
          isGitRepo,
          modifiedAt: stat.mtime.toISOString(),
        });
      } catch {
        // skip
      }
    }

    return repos.sort(
      (a, b) => new Date(b.modifiedAt).getTime() - new Date(a.modifiedAt).getTime()
    );
  } catch {
    return [];
  }
}

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

export function createScannerMiddleware() {
  return async (
    req: IncomingMessage,
    res: ServerResponse,
    next: () => void
  ): Promise<void> => {
    const urlStr = req.url ?? '';
    if (!urlStr.startsWith('/api/')) {
      next();
      return;
    }

    try {
      const parsed = new URL(urlStr, 'http://127.0.0.1');

      if (parsed.pathname === '/api/repos' && req.method === 'GET') {
        const repos = await listRepos();
        sendJson(res, 200, { root: PROJECTS_ROOT, repos });
        return;
      }

      if (parsed.pathname === '/api/scan' && req.method === 'GET') {
        const repoParam = parsed.searchParams.get('repo') ?? '';
        const repoPath = await resolveSafeRepo(repoParam);
        if (!repoPath) {
          sendJson(res, 400, {
            error: 'Invalid repository path. Must be a folder inside /Users/jeremy/Projects.',
          });
          return;
        }
        const result = await scanRepository(repoPath);
        sendJson(res, 200, result);
        return;
      }

      if (parsed.pathname === '/api/file' && req.method === 'GET') {
        const repoParam = parsed.searchParams.get('repo') ?? '';
        const fileParam = parsed.searchParams.get('file') ?? '';
        const repoPath = await resolveSafeRepo(repoParam);
        if (!repoPath || !fileParam) {
          sendJson(res, 400, { error: 'Missing or invalid repo/file parameters.' });
          return;
        }

        const candidateFile = path.resolve(repoPath, fileParam);
        let realFile: string;
        try {
          realFile = await fs.realpath(candidateFile);
        } catch {
          sendJson(res, 404, { error: 'File not found.' });
          return;
        }

        if (!realFile.startsWith(repoPath + path.sep) || isSensitiveFile(realFile)) {
          sendJson(res, 403, { error: 'Access denied for this file.' });
          return;
        }

        const stat = await fs.stat(realFile);
        if (!stat.isFile() || stat.size > MAX_FILE_BYTES) {
          sendJson(res, 413, { error: 'File is too large to preview.' });
          return;
        }

        const raw = await fs.readFile(realFile, 'utf8');
        const allLines = raw.split('\n');
        const truncated = allLines.length > MAX_PREVIEW_LINES;
        const content = allLines.slice(0, MAX_PREVIEW_LINES).join('\n');
        const relPath = path.relative(repoPath, realFile).split(path.sep).join('/');
        const commits = await getFileCommits(repoPath, relPath);

        sendJson(res, 200, {
          path: relPath,
          totalLines: allLines.length,
          truncated,
          content,
          commits,
        });
        return;
      }

      sendJson(res, 404, { error: 'Unknown API endpoint.' });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Internal scanner error';
      sendJson(res, 500, { error: message });
    }
  };
}
