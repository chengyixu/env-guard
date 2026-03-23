#!/usr/bin/env node

import { Command } from 'commander';
import { existsSync, writeFileSync } from 'fs';
import { parseEnvFile } from './parser.js';
import { checkAgainstTemplate } from './checker.js';
import { diffEnvFiles } from './differ.js';
import { loadSchema, validateAgainstSchema } from './validator.js';
import { scanSecurity } from './security.js';
import {
  formatCheckResult,
  formatDiff,
  formatValidationErrors,
  formatSecurityScan,
} from './formatter.js';

const program = new Command();

program
  .name('env-guard')
  .description('Validate .env files against schemas, detect missing/extra vars, and catch security issues.')
  .version('1.0.0');

// ─── check ───────────────────────────────────────────────
program
  .command('check')
  .description('Compare a .env file against a template (.env.example)')
  .argument('<source>', 'Source .env file')
  .argument('<template>', 'Template .env file (.env.example)')
  .option('--strict', 'Fail on extra variables too')
  .option('--no-empty-warn', 'Suppress empty value warnings')
  .action((source: string, template: string, opts: { strict?: boolean; emptyWarn?: boolean }) => {
    assertFileExists(source);
    assertFileExists(template);

    const sourceEnv = parseEnvFile(source);
    const templateEnv = parseEnvFile(template);
    const result = checkAgainstTemplate(sourceEnv, templateEnv);

    console.log(formatCheckResult(result, source, template));

    if (result.missing.length > 0) {
      process.exit(1);
    }
    if (opts.strict && result.extra.length > 0) {
      process.exit(1);
    }
  });

// ─── diff ────────────────────────────────────────────────
program
  .command('diff')
  .description('Diff two .env files side-by-side')
  .argument('<left>', 'First .env file')
  .argument('<right>', 'Second .env file')
  .option('--only-changes', 'Show only changed/missing variables')
  .action((left: string, right: string, opts: { onlyChanges?: boolean }) => {
    assertFileExists(left);
    assertFileExists(right);

    const leftEnv = parseEnvFile(left);
    const rightEnv = parseEnvFile(right);
    let entries = diffEnvFiles(leftEnv, rightEnv);

    if (opts.onlyChanges) {
      entries = entries.filter((e) => e.status !== 'same');
    }

    console.log(formatDiff(entries, left, right));

    const hasChanges = entries.some((e) => e.status !== 'same');
    if (hasChanges) process.exit(1);
  });

// ─── validate ────────────────────────────────────────────
program
  .command('validate')
  .description('Validate a .env file against a JSON schema')
  .argument('<envfile>', '.env file to validate')
  .requiredOption('--schema <path>', 'Path to env.schema.json')
  .option('--warn-only', 'Exit 0 even on errors (only warn)')
  .action((envfile: string, opts: { schema: string; warnOnly?: boolean }) => {
    assertFileExists(envfile);
    assertFileExists(opts.schema);

    const envData = parseEnvFile(envfile);
    const schema = loadSchema(opts.schema);
    const errors = validateAgainstSchema(envData, schema);

    console.log(formatValidationErrors(errors));

    if (!opts.warnOnly && errors.some((e) => e.severity === 'error')) {
      process.exit(1);
    }
  });

// ─── scan ────────────────────────────────────────────────
program
  .command('scan')
  .description('Scan a .env file for security issues')
  .argument('<envfile>', '.env file to scan')
  .option('--fail-on <severity>', 'Fail on issues at or above severity (critical|high|medium|low)', 'high')
  .action((envfile: string, opts: { failOn: string }) => {
    assertFileExists(envfile);

    const envData = parseEnvFile(envfile);
    const issues = scanSecurity(envData);

    console.log(formatSecurityScan(issues));

    const severityOrder = ['low', 'medium', 'high', 'critical'];
    const threshold = severityOrder.indexOf(opts.failOn);
    const hasFailure = issues.some((i) => severityOrder.indexOf(i.severity) >= threshold);

    if (hasFailure) process.exit(1);
  });

// ─── init ────────────────────────────────────────────────
program
  .command('init')
  .description('Generate a sample env.schema.json from an existing .env file')
  .argument('<envfile>', '.env file to use as base')
  .option('-o, --output <path>', 'Output path', 'env.schema.json')
  .action((envfile: string, opts: { output: string }) => {
    assertFileExists(envfile);

    const envData = parseEnvFile(envfile);
    const schema: Record<string, object> = {};

    for (const [key, value] of envData.vars) {
      schema[key] = inferFieldSchema(key, value);
    }

    writeFileSync(opts.output, JSON.stringify(schema, null, 2) + '\n');
    console.log(`\n  Schema written to ${opts.output} (${Object.keys(schema).length} fields)\n`);
  });

program.parse();

// ─── Helpers ─────────────────────────────────────────────

function assertFileExists(path: string): void {
  if (!existsSync(path)) {
    console.error(`\n  Error: File not found: ${path}\n`);
    process.exit(2);
  }
}

function inferFieldSchema(key: string, value: string): object {
  const lower = key.toLowerCase();

  // URL patterns
  if (lower.includes('url') || lower.includes('endpoint') || /^https?:\/\//.test(value)) {
    return { type: 'url', required: true };
  }

  // Port
  if (lower === 'port' || lower.endsWith('_port')) {
    return { type: 'port', required: true, min: 1, max: 65535 };
  }

  // Email
  if (lower.includes('email')) {
    return { type: 'email', required: true };
  }

  // Boolean
  if (['true', 'false', '1', '0', 'yes', 'no'].includes(value.toLowerCase())) {
    return { type: 'boolean', required: false };
  }

  // Number
  if (/^\d+$/.test(value)) {
    return { type: 'number', required: true };
  }

  // NODE_ENV
  if (key === 'NODE_ENV') {
    return { type: 'enum', enum: ['development', 'staging', 'production', 'test'], required: true };
  }

  return { type: 'string', required: true };
}
