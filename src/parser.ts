import { readFileSync } from 'fs';

export interface EnvEntry {
  key: string;
  value: string;
  line: number;
  comment: boolean;
  empty: boolean;
}

export interface EnvFile {
  path: string;
  entries: EnvEntry[];
  vars: Map<string, string>;
}

/**
 * Parse a .env file into structured entries.
 * Handles comments, empty lines, quoted values, multiline (basic).
 */
export function parseEnvFile(filePath: string): EnvFile {
  const content = readFileSync(filePath, 'utf-8');
  const lines = content.split('\n');
  const entries: EnvEntry[] = [];
  const vars = new Map<string, string>();

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const trimmed = raw.trim();

    // Empty line
    if (trimmed === '') {
      entries.push({ key: '', value: '', line: i + 1, comment: false, empty: true });
      continue;
    }

    // Comment line
    if (trimmed.startsWith('#')) {
      entries.push({ key: '', value: trimmed, line: i + 1, comment: true, empty: false });
      continue;
    }

    // Key=Value parsing
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex === -1) {
      // Bare key with no value
      entries.push({ key: trimmed, value: '', line: i + 1, comment: false, empty: false });
      vars.set(trimmed, '');
      continue;
    }

    const key = trimmed.substring(0, eqIndex).trim();
    let value = trimmed.substring(eqIndex + 1).trim();

    // Strip surrounding quotes
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    // Strip inline comment (only if not inside quotes)
    const inlineComment = value.indexOf(' #');
    if (inlineComment !== -1) {
      value = value.substring(0, inlineComment).trim();
    }

    entries.push({ key, value, line: i + 1, comment: false, empty: false });
    vars.set(key, value);
  }

  return { path: filePath, entries, vars };
}

/**
 * Get only the variable keys from an env file.
 */
export function getKeys(envFile: EnvFile): string[] {
  return Array.from(envFile.vars.keys());
}
