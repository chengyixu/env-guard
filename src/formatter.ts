import chalk from 'chalk';
import { CheckResult } from './checker.js';
import { DiffEntry } from './differ.js';
import { ValidationError } from './validator.js';
import { SecurityIssue } from './security.js';

export function formatCheckResult(result: CheckResult, sourcePath: string, templatePath: string): string {
  const lines: string[] = [];
  lines.push('');
  lines.push(chalk.bold(`  env-guard check`));
  lines.push(chalk.dim(`  Source:   ${sourcePath}`));
  lines.push(chalk.dim(`  Template: ${templatePath}`));
  lines.push('');

  if (result.missing.length > 0) {
    lines.push(chalk.red.bold(`  Missing variables (${result.missing.length}):`));
    for (const key of result.missing) {
      lines.push(chalk.red(`    - ${key}`));
    }
    lines.push('');
  }

  if (result.extra.length > 0) {
    lines.push(chalk.yellow.bold(`  Extra variables (${result.extra.length}):`));
    for (const key of result.extra) {
      lines.push(chalk.yellow(`    + ${key}`));
    }
    lines.push('');
  }

  if (result.emptyInSource.length > 0) {
    lines.push(chalk.cyan.bold(`  Empty values (${result.emptyInSource.length}):`));
    for (const key of result.emptyInSource) {
      lines.push(chalk.cyan(`    ~ ${key}`));
    }
    lines.push('');
  }

  const hasIssues = result.missing.length > 0;
  if (hasIssues) {
    lines.push(chalk.red.bold(`  FAIL`) + chalk.dim(` — ${result.missing.length} missing, ${result.extra.length} extra, ${result.emptyInSource.length} empty`));
  } else if (result.extra.length > 0 || result.emptyInSource.length > 0) {
    lines.push(chalk.yellow.bold(`  WARN`) + chalk.dim(` — ${result.extra.length} extra, ${result.emptyInSource.length} empty`));
  } else {
    lines.push(chalk.green.bold(`  PASS`) + chalk.dim(` — ${result.matching.length} variables matched`));
  }

  lines.push('');
  return lines.join('\n');
}

export function formatDiff(entries: DiffEntry[], leftPath: string, rightPath: string): string {
  const lines: string[] = [];
  lines.push('');
  lines.push(chalk.bold(`  env-guard diff`));
  lines.push(chalk.dim(`  Left:  ${leftPath}`));
  lines.push(chalk.dim(`  Right: ${rightPath}`));
  lines.push('');

  // Find longest key for alignment
  const maxKey = Math.max(...entries.map((e) => e.key.length), 10);

  let changed = 0;
  let onlyLeft = 0;
  let onlyRight = 0;

  for (const entry of entries) {
    const padded = entry.key.padEnd(maxKey);
    switch (entry.status) {
      case 'same':
        lines.push(chalk.dim(`    ${padded}  =  ${maskValue(entry.leftValue ?? '')}`));
        break;
      case 'changed':
        changed++;
        lines.push(chalk.yellow(`  ~ ${padded}  ${maskValue(entry.leftValue ?? '')}  ->  ${maskValue(entry.rightValue ?? '')}`));
        break;
      case 'only-left':
        onlyLeft++;
        lines.push(chalk.red(`  - ${padded}  =  ${maskValue(entry.leftValue ?? '')}`) + chalk.dim('  (only in left)'));
        break;
      case 'only-right':
        onlyRight++;
        lines.push(chalk.green(`  + ${padded}  =  ${maskValue(entry.rightValue ?? '')}`) + chalk.dim('  (only in right)'));
        break;
    }
  }

  lines.push('');
  lines.push(chalk.dim(`  ${entries.length} total | `) +
    chalk.yellow(`${changed} changed`) +
    chalk.dim(' | ') +
    chalk.red(`${onlyLeft} only left`) +
    chalk.dim(' | ') +
    chalk.green(`${onlyRight} only right`));
  lines.push('');
  return lines.join('\n');
}

export function formatValidationErrors(errors: ValidationError[]): string {
  const lines: string[] = [];
  lines.push('');
  lines.push(chalk.bold(`  env-guard validate`));
  lines.push('');

  const errs = errors.filter((e) => e.severity === 'error');
  const warns = errors.filter((e) => e.severity === 'warning');

  if (errs.length > 0) {
    lines.push(chalk.red.bold(`  Errors (${errs.length}):`));
    for (const e of errs) {
      lines.push(chalk.red(`    ${chalk.bold('x')} ${e.message}`));
    }
    lines.push('');
  }

  if (warns.length > 0) {
    lines.push(chalk.yellow.bold(`  Warnings (${warns.length}):`));
    for (const w of warns) {
      lines.push(chalk.yellow(`    ! ${w.message}`));
    }
    lines.push('');
  }

  if (errs.length === 0 && warns.length === 0) {
    lines.push(chalk.green.bold(`  PASS`) + chalk.dim(` — All variables valid`));
  } else if (errs.length > 0) {
    lines.push(chalk.red.bold(`  FAIL`) + chalk.dim(` — ${errs.length} errors, ${warns.length} warnings`));
  } else {
    lines.push(chalk.yellow.bold(`  WARN`) + chalk.dim(` — ${warns.length} warnings`));
  }

  lines.push('');
  return lines.join('\n');
}

export function formatSecurityScan(issues: SecurityIssue[]): string {
  const lines: string[] = [];
  lines.push('');
  lines.push(chalk.bold(`  env-guard security scan`));
  lines.push('');

  const critical = issues.filter((i) => i.severity === 'critical');
  const high = issues.filter((i) => i.severity === 'high');
  const medium = issues.filter((i) => i.severity === 'medium');
  const low = issues.filter((i) => i.severity === 'low');

  const severityColor = {
    critical: chalk.bgRed.white.bold,
    high: chalk.red.bold,
    medium: chalk.yellow,
    low: chalk.dim,
  };

  for (const issue of [...critical, ...high, ...medium, ...low]) {
    const badge = severityColor[issue.severity](` ${issue.severity.toUpperCase()} `);
    lines.push(`  ${badge}  ${issue.message}`);
  }

  if (issues.length === 0) {
    lines.push(chalk.green.bold(`  PASS`) + chalk.dim(` — No security issues found`));
  } else {
    lines.push('');
    lines.push(
      chalk.dim(`  ${issues.length} issues: `) +
        (critical.length > 0 ? chalk.bgRed.white(` ${critical.length} critical `) + ' ' : '') +
        (high.length > 0 ? chalk.red(`${high.length} high `) : '') +
        (medium.length > 0 ? chalk.yellow(`${medium.length} medium `) : '') +
        (low.length > 0 ? chalk.dim(`${low.length} low`) : '')
    );
  }

  lines.push('');
  return lines.join('\n');
}

function maskValue(value: string): string {
  if (value.length <= 4) return value;
  if (value.length <= 8) return value.substring(0, 2) + '*'.repeat(value.length - 2);
  return value.substring(0, 3) + '*'.repeat(Math.min(value.length - 6, 10)) + value.substring(value.length - 3);
}
