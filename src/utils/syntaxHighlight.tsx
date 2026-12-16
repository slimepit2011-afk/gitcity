import React from 'react';

const KEYWORDS = new Set([
  'import', 'export', 'from', 'default', 'const', 'let', 'var', 'function', 'return',
  'if', 'else', 'for', 'while', 'switch', 'case', 'break', 'continue', 'new', 'class',
  'extends', 'implements', 'interface', 'type', 'enum', 'async', 'await', 'try', 'catch',
  'finally', 'throw', 'typeof', 'keyof', 'readonly', 'private', 'public', 'protected',
  'static', 'void', 'null', 'undefined', 'true', 'false', 'as', 'in', 'of',
  'def', 'elif', 'pass', 'with', 'lambda', 'yield', 'None', 'True', 'False', 'self',
  'pub', 'fn', 'struct', 'impl', 'use', 'mod', 'match', 'mut', 'ref', 'crate', 'where',
  'package', 'func', 'go', 'defer', 'chan', 'select', 'range',
  'SELECT', 'FROM', 'WHERE', 'CREATE', 'TABLE', 'INDEX', 'INSERT', 'UPDATE', 'JOIN', 'ON',
  'uniform', 'varying', 'precision', 'highp', 'float', 'vec2', 'vec3', 'vec4',
]);

const TOKEN_RE =
  /(\/\/.*$|#.*$|`(?:\\.|[^`\\])*`|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/g;

export function highlightCodeLine(line: string): React.ReactNode {
  if (!line) return ' ';

  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  TOKEN_RE.lastIndex = 0;

  let key = 0;
  while ((match = TOKEN_RE.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push(line.slice(lastIndex, match.index));
    }
    const token = match[0];
    let className = '';

    // Refined editorial twilight syntax palette (distinct yet calm)
    if (token.startsWith('//') || token.startsWith('#')) {
      className = 'text-slate-500 italic';
    } else if (
      token.startsWith('"') ||
      token.startsWith("'") ||
      token.startsWith('`')
    ) {
      className = 'text-[#9fd0a8]';
    } else if (/^\d/.test(token)) {
      className = 'text-[#e5c07b]';
    } else if (KEYWORDS.has(token)) {
      className = 'text-[#8ec0e4] font-medium';
    } else if (/^[A-Z][A-Za-z0-9_]*$/.test(token)) {
      className = 'text-[#e2cbb0]';
    }

    if (className) {
      parts.push(
        <span key={key++} className={className}>
          {token}
        </span>
      );
    } else {
      parts.push(token);
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < line.length) {
    parts.push(line.slice(lastIndex));
  }

  return parts.length > 0 ? parts : ' ';
}
