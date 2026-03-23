import { EnvFile } from './parser.js';

export interface SecurityIssue {
  key: string;
  message: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
}

// Patterns that indicate a secret/credential key
const SECRET_KEY_PATTERNS = [
  /password/i,
  /secret/i,
  /token/i,
  /api[_-]?key/i,
  /private[_-]?key/i,
  /access[_-]?key/i,
  /auth/i,
  /credential/i,
  /jwt/i,
  /session/i,
  /encryption/i,
  /signing/i,
];

// Common weak/default values
const WEAK_VALUES = new Set([
  'password',
  'password123',
  '123456',
  'admin',
  'root',
  'test',
  'secret',
  'changeme',
  'default',
  'example',
  'placeholder',
  'todo',
  'fixme',
  'xxx',
  'abc123',
  'qwerty',
  'letmein',
]);

// Common placeholder patterns
const PLACEHOLDER_PATTERNS = [
  /^your[_-]/i,
  /^replace[_-]?me/i,
  /^<.*>$/,
  /^\[.*\]$/,
  /^\{.*\}$/,
  /^TODO/i,
  /^FIXME/i,
  /^CHANGEME/i,
  /^xxx+$/i,
];

/**
 * Scan an env file for common security issues.
 */
export function scanSecurity(envFile: EnvFile): SecurityIssue[] {
  const issues: SecurityIssue[] = [];

  for (const [key, value] of envFile.vars) {
    const isSecretKey = SECRET_KEY_PATTERNS.some((p) => p.test(key));

    // Empty secret
    if (isSecretKey && (value === '' || value === '""' || value === "''")) {
      issues.push({
        key,
        message: `Secret "${key}" is empty`,
        severity: 'high',
      });
      continue;
    }

    // Weak/default values for secrets
    if (isSecretKey && WEAK_VALUES.has(value.toLowerCase())) {
      issues.push({
        key,
        message: `"${key}" has a weak/default value "${value}"`,
        severity: 'critical',
      });
      continue;
    }

    // Placeholder values
    if (isSecretKey && PLACEHOLDER_PATTERNS.some((p) => p.test(value))) {
      issues.push({
        key,
        message: `"${key}" appears to contain a placeholder value "${value}"`,
        severity: 'high',
      });
      continue;
    }

    // Short secrets (less than 8 chars for things like passwords/tokens)
    if (isSecretKey && value.length > 0 && value.length < 8) {
      const lowerKey = key.toLowerCase();
      // Only flag password/token/secret type keys, not boolean flags
      if (
        lowerKey.includes('password') ||
        lowerKey.includes('secret') ||
        lowerKey.includes('token') ||
        lowerKey.includes('key')
      ) {
        issues.push({
          key,
          message: `"${key}" value is suspiciously short (${value.length} chars)`,
          severity: 'medium',
        });
      }
    }

    // DEBUG/development flags enabled in non-dev context
    if (/^DEBUG$/i.test(key) && ['true', '1', 'yes', 'on'].includes(value.toLowerCase())) {
      issues.push({
        key,
        message: `DEBUG mode is enabled — ensure this is intentional in production`,
        severity: 'low',
      });
    }

    // NODE_ENV not set to production
    if (key === 'NODE_ENV' && value !== 'production') {
      issues.push({
        key,
        message: `NODE_ENV is "${value}" — expected "production" for production environments`,
        severity: 'low',
      });
    }

    // Localhost URLs that might be accidental
    if (/^(DATABASE_URL|API_URL|BASE_URL|REDIS_URL|MONGO_URL)/i.test(key)) {
      if (/localhost|127\.0\.0\.1|0\.0\.0\.0/i.test(value)) {
        issues.push({
          key,
          message: `"${key}" points to localhost — may not be intended for production`,
          severity: 'medium',
        });
      }
    }
  }

  return issues;
}
