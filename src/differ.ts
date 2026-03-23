import { EnvFile } from './parser.js';

export type DiffStatus = 'same' | 'changed' | 'only-left' | 'only-right';

export interface DiffEntry {
  key: string;
  status: DiffStatus;
  leftValue?: string;
  rightValue?: string;
}

/**
 * Diff two env files and produce a list of differences.
 */
export function diffEnvFiles(left: EnvFile, right: EnvFile): DiffEntry[] {
  const allKeys = new Set<string>();
  for (const k of left.vars.keys()) allKeys.add(k);
  for (const k of right.vars.keys()) allKeys.add(k);

  const entries: DiffEntry[] = [];
  const sorted = Array.from(allKeys).sort();

  for (const key of sorted) {
    const inLeft = left.vars.has(key);
    const inRight = right.vars.has(key);
    const leftVal = left.vars.get(key);
    const rightVal = right.vars.get(key);

    if (inLeft && inRight) {
      if (leftVal === rightVal) {
        entries.push({ key, status: 'same', leftValue: leftVal, rightValue: rightVal });
      } else {
        entries.push({ key, status: 'changed', leftValue: leftVal, rightValue: rightVal });
      }
    } else if (inLeft && !inRight) {
      entries.push({ key, status: 'only-left', leftValue: leftVal });
    } else {
      entries.push({ key, status: 'only-right', rightValue: rightVal });
    }
  }

  return entries;
}
