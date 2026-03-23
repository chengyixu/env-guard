export { parseEnvFile, getKeys } from './parser.js';
export type { EnvEntry, EnvFile } from './parser.js';

export { checkAgainstTemplate } from './checker.js';
export type { CheckResult } from './checker.js';

export { diffEnvFiles } from './differ.js';
export type { DiffEntry, DiffStatus } from './differ.js';

export { loadSchema, validateAgainstSchema } from './validator.js';
export type { EnvSchema, SchemaField, ValidationError, VarType } from './validator.js';

export { scanSecurity } from './security.js';
export type { SecurityIssue } from './security.js';
