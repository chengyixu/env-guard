import { readFileSync } from 'fs';
import { EnvFile } from './parser.js';

export type VarType = 'string' | 'number' | 'boolean' | 'url' | 'email' | 'port' | 'enum';

export interface SchemaField {
  type?: VarType;
  required?: boolean;
  enum?: string[];
  pattern?: string;
  description?: string;
  min?: number;
  max?: number;
}

export interface EnvSchema {
  [key: string]: SchemaField;
}

export interface ValidationError {
  key: string;
  message: string;
  severity: 'error' | 'warning';
}

const URL_REGEX = /^https?:\/\/.+/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BOOLEAN_VALUES = new Set(['true', 'false', '1', '0', 'yes', 'no', 'on', 'off']);

/**
 * Load a JSON schema file for env validation.
 */
export function loadSchema(schemaPath: string): EnvSchema {
  const raw = readFileSync(schemaPath, 'utf-8');
  return JSON.parse(raw) as EnvSchema;
}

/**
 * Validate an env file against a JSON schema.
 */
export function validateAgainstSchema(envFile: EnvFile, schema: EnvSchema): ValidationError[] {
  const errors: ValidationError[] = [];

  // Check each schema field
  for (const [key, field] of Object.entries(schema)) {
    const value = envFile.vars.get(key);

    // Required check
    if (field.required !== false && (value === undefined || value === '')) {
      errors.push({
        key,
        message: `Missing required variable "${key}"`,
        severity: 'error',
      });
      continue;
    }

    if (value === undefined || value === '') continue;

    // Type checks
    if (field.type) {
      const typeError = validateType(key, value, field);
      if (typeError) errors.push(typeError);
    }

    // Enum check
    if (field.enum && !field.enum.includes(value)) {
      errors.push({
        key,
        message: `"${key}" must be one of: ${field.enum.join(', ')} (got "${value}")`,
        severity: 'error',
      });
    }

    // Pattern check
    if (field.pattern) {
      const re = new RegExp(field.pattern);
      if (!re.test(value)) {
        errors.push({
          key,
          message: `"${key}" does not match pattern /${field.pattern}/`,
          severity: 'error',
        });
      }
    }

    // Min/max for numbers
    if (field.type === 'number' || field.type === 'port') {
      const num = Number(value);
      if (!isNaN(num)) {
        if (field.min !== undefined && num < field.min) {
          errors.push({
            key,
            message: `"${key}" value ${num} is below minimum ${field.min}`,
            severity: 'error',
          });
        }
        if (field.max !== undefined && num > field.max) {
          errors.push({
            key,
            message: `"${key}" value ${num} exceeds maximum ${field.max}`,
            severity: 'error',
          });
        }
      }
    }
  }

  // Warn about extra vars not in schema
  for (const key of envFile.vars.keys()) {
    if (!(key in schema)) {
      errors.push({
        key,
        message: `"${key}" is not defined in schema`,
        severity: 'warning',
      });
    }
  }

  return errors;
}

function validateType(key: string, value: string, field: SchemaField): ValidationError | null {
  switch (field.type) {
    case 'number':
      if (isNaN(Number(value))) {
        return { key, message: `"${key}" must be a number (got "${value}")`, severity: 'error' };
      }
      break;
    case 'boolean':
      if (!BOOLEAN_VALUES.has(value.toLowerCase())) {
        return {
          key,
          message: `"${key}" must be a boolean (got "${value}")`,
          severity: 'error',
        };
      }
      break;
    case 'url':
      if (!URL_REGEX.test(value)) {
        return { key, message: `"${key}" must be a valid URL (got "${value}")`, severity: 'error' };
      }
      break;
    case 'email':
      if (!EMAIL_REGEX.test(value)) {
        return {
          key,
          message: `"${key}" must be a valid email (got "${value}")`,
          severity: 'error',
        };
      }
      break;
    case 'port': {
      const n = Number(value);
      if (isNaN(n) || n < 1 || n > 65535 || !Number.isInteger(n)) {
        return {
          key,
          message: `"${key}" must be a valid port 1-65535 (got "${value}")`,
          severity: 'error',
        };
      }
      break;
    }
    case 'enum':
      // handled separately
      break;
    case 'string':
    default:
      break;
  }
  return null;
}
