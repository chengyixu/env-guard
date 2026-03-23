import { EnvFile } from './parser.js';

export interface CheckResult {
  missing: string[];
  extra: string[];
  matching: string[];
  emptyInSource: string[];
}

/**
 * Compare a source .env file against a template (.env.example).
 * Returns missing vars, extra vars, and vars with empty values.
 */
export function checkAgainstTemplate(source: EnvFile, template: EnvFile): CheckResult {
  const sourceKeys = new Set(source.vars.keys());
  const templateKeys = new Set(template.vars.keys());

  const missing: string[] = [];
  const extra: string[] = [];
  const matching: string[] = [];
  const emptyInSource: string[] = [];

  for (const key of templateKeys) {
    if (!sourceKeys.has(key)) {
      missing.push(key);
    } else {
      matching.push(key);
      const val = source.vars.get(key) ?? '';
      if (val === '' || val === '""' || val === "''") {
        emptyInSource.push(key);
      }
    }
  }

  for (const key of sourceKeys) {
    if (!templateKeys.has(key)) {
      extra.push(key);
    }
  }

  return { missing, extra, matching, emptyInSource };
}
