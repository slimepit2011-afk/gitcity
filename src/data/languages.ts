export interface LanguageMeta {
  name: string;
  color: string; // Refined architectural / mineral accent palette (zero neon spam)
  badgeBg: string;
}

export const LANGUAGE_MAP: Record<string, LanguageMeta> = {
  TypeScript: { name: 'TypeScript', color: '#7ea6cc', badgeBg: 'rgba(126, 166, 204, 0.14)' },
  TSX: { name: 'TSX', color: '#6ba8a9', badgeBg: 'rgba(107, 168, 169, 0.14)' },
  JavaScript: { name: 'JavaScript', color: '#d4b872', badgeBg: 'rgba(212, 184, 114, 0.14)' },
  JSX: { name: 'JSX', color: '#c9a66b', badgeBg: 'rgba(201, 166, 107, 0.14)' },
  Python: { name: 'Python', color: '#7fb08d', badgeBg: 'rgba(127, 176, 141, 0.14)' },
  Rust: { name: 'Rust', color: '#c88a65', badgeBg: 'rgba(200, 138, 101, 0.14)' },
  Go: { name: 'Go', color: '#6d9eb3', badgeBg: 'rgba(109, 158, 179, 0.14)' },
  CSS: { name: 'CSS', color: '#9c92b8', badgeBg: 'rgba(156, 146, 184, 0.14)' },
  HTML: { name: 'HTML', color: '#c27c74', badgeBg: 'rgba(194, 124, 116, 0.14)' },
  JSON: { name: 'JSON', color: '#8f98a6', badgeBg: 'rgba(143, 152, 166, 0.14)' },
  Markdown: { name: 'Markdown', color: '#a19bb0', badgeBg: 'rgba(161, 155, 176, 0.14)' },
  Shell: { name: 'Shell', color: '#83a889', badgeBg: 'rgba(131, 168, 137, 0.14)' },
  SQL: { name: 'SQL', color: '#b58d97', badgeBg: 'rgba(181, 141, 151, 0.14)' },
  Swift: { name: 'Swift', color: '#cc8370', badgeBg: 'rgba(204, 131, 112, 0.14)' },
  C: { name: 'C/C++', color: '#8a96b8', badgeBg: 'rgba(138, 150, 184, 0.14)' },
  Shader: { name: 'Shader', color: '#b098a8', badgeBg: 'rgba(176, 152, 168, 0.14)' },
  YAML: { name: 'YAML', color: '#9aa3b0', badgeBg: 'rgba(154, 163, 176, 0.14)' },
  Other: { name: 'Other', color: '#788292', badgeBg: 'rgba(120, 130, 146, 0.14)' },
};

export function getLanguageColor(language: string): string {
  return LANGUAGE_MAP[language]?.color ?? LANGUAGE_MAP.Other.color;
}

export function detectLanguage(ext: string): string {
  const e = ext.toLowerCase();
  switch (e) {
    case '.ts':
    case '.mts':
    case '.cts':
      return 'TypeScript';
    case '.tsx':
      return 'TSX';
    case '.js':
    case '.mjs':
    case '.cjs':
      return 'JavaScript';
    case '.jsx':
      return 'JSX';
    case '.py':
      return 'Python';
    case '.rs':
      return 'Rust';
    case '.go':
      return 'Go';
    case '.css':
    case '.scss':
    case '.less':
      return 'CSS';
    case '.html':
    case '.htm':
    case '.vue':
    case '.svelte':
      return 'HTML';
    case '.json':
    case '.jsonc':
      return 'JSON';
    case '.md':
    case '.mdx':
      return 'Markdown';
    case '.sh':
    case '.bash':
    case '.zsh':
      return 'Shell';
    case '.sql':
      return 'SQL';
    case '.swift':
      return 'Swift';
    case '.c':
    case '.h':
    case '.cpp':
    case '.hpp':
    case '.cc':
      return 'C';
    case '.glsl':
    case '.vert':
    case '.frag':
    case '.wgsl':
      return 'Shader';
    case '.yml':
    case '.yaml':
    case '.toml':
      return 'YAML';
    default:
      return 'Other';
  }
}
