import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, mkdirSync, rmSync } from 'fs';
import { join } from 'path';

const FIXTURES = '/tmp/env-guard-test-fixtures';

function writeFixture(name, content) {
  const p = join(FIXTURES, name);
  writeFileSync(p, content);
  return p;
}

describe('parser', () => {
  before(() => mkdirSync(FIXTURES, { recursive: true }));
  after(() => rmSync(FIXTURES, { recursive: true, force: true }));

  test('parses basic env file', async () => {
    const { parseEnvFile } = await import('../dist/parser.js');
    const p = writeFixture('basic.env', 'FOO=bar\nBAZ=123\n');
    const result = parseEnvFile(p);
    assert.equal(result.vars.get('FOO'), 'bar');
    assert.equal(result.vars.get('BAZ'), '123');
    assert.equal(result.vars.size, 2);
  });

  test('handles comments and empty lines', async () => {
    const { parseEnvFile } = await import('../dist/parser.js');
    const p = writeFixture('comments.env', '# This is a comment\n\nKEY=value\n');
    const result = parseEnvFile(p);
    assert.equal(result.vars.size, 1);
    assert.equal(result.vars.get('KEY'), 'value');
  });

  test('strips quotes', async () => {
    const { parseEnvFile } = await import('../dist/parser.js');
    const p = writeFixture('quotes.env', 'A="hello"\nB=\'world\'\n');
    const result = parseEnvFile(p);
    assert.equal(result.vars.get('A'), 'hello');
    assert.equal(result.vars.get('B'), 'world');
  });

  test('handles empty values', async () => {
    const { parseEnvFile } = await import('../dist/parser.js');
    const p = writeFixture('empty.env', 'EMPTY=\nALSO_EMPTY=\n');
    const result = parseEnvFile(p);
    assert.equal(result.vars.get('EMPTY'), '');
    assert.equal(result.vars.size, 2);
  });
});

describe('checker', () => {
  before(() => mkdirSync(FIXTURES, { recursive: true }));
  after(() => rmSync(FIXTURES, { recursive: true, force: true }));

  test('detects missing variables', async () => {
    const { parseEnvFile } = await import('../dist/parser.js');
    const { checkAgainstTemplate } = await import('../dist/checker.js');
    const src = writeFixture('src.env', 'A=1\nB=2\n');
    const tpl = writeFixture('tpl.env', 'A=\nB=\nC=\n');
    const result = checkAgainstTemplate(parseEnvFile(src), parseEnvFile(tpl));
    assert.deepEqual(result.missing, ['C']);
  });

  test('detects extra variables', async () => {
    const { parseEnvFile } = await import('../dist/parser.js');
    const { checkAgainstTemplate } = await import('../dist/checker.js');
    const src = writeFixture('src2.env', 'A=1\nB=2\nEXTRA=yes\n');
    const tpl = writeFixture('tpl2.env', 'A=\nB=\n');
    const result = checkAgainstTemplate(parseEnvFile(src), parseEnvFile(tpl));
    assert.deepEqual(result.extra, ['EXTRA']);
  });

  test('detects empty values', async () => {
    const { parseEnvFile } = await import('../dist/parser.js');
    const { checkAgainstTemplate } = await import('../dist/checker.js');
    const src = writeFixture('src3.env', 'A=\nB=hello\n');
    const tpl = writeFixture('tpl3.env', 'A=example\nB=example\n');
    const result = checkAgainstTemplate(parseEnvFile(src), parseEnvFile(tpl));
    assert.deepEqual(result.emptyInSource, ['A']);
  });
});

describe('differ', () => {
  before(() => mkdirSync(FIXTURES, { recursive: true }));
  after(() => rmSync(FIXTURES, { recursive: true, force: true }));

  test('detects same, changed, only-left, only-right', async () => {
    const { parseEnvFile } = await import('../dist/parser.js');
    const { diffEnvFiles } = await import('../dist/differ.js');
    const left = writeFixture('left.env', 'SAME=val\nCHANGED=old\nLEFT_ONLY=x\n');
    const right = writeFixture('right.env', 'SAME=val\nCHANGED=new\nRIGHT_ONLY=y\n');
    const entries = diffEnvFiles(parseEnvFile(left), parseEnvFile(right));

    const map = new Map(entries.map(e => [e.key, e]));
    assert.equal(map.get('SAME')?.status, 'same');
    assert.equal(map.get('CHANGED')?.status, 'changed');
    assert.equal(map.get('LEFT_ONLY')?.status, 'only-left');
    assert.equal(map.get('RIGHT_ONLY')?.status, 'only-right');
  });
});

describe('validator', () => {
  before(() => mkdirSync(FIXTURES, { recursive: true }));
  after(() => rmSync(FIXTURES, { recursive: true, force: true }));

  test('validates required fields', async () => {
    const { parseEnvFile } = await import('../dist/parser.js');
    const { validateAgainstSchema } = await import('../dist/validator.js');
    const p = writeFixture('v.env', 'A=hello\n');
    const schema = { A: { type: 'string', required: true }, B: { type: 'string', required: true } };
    const errors = validateAgainstSchema(parseEnvFile(p), schema);
    assert.ok(errors.some(e => e.key === 'B' && e.severity === 'error'));
  });

  test('validates URL type', async () => {
    const { parseEnvFile } = await import('../dist/parser.js');
    const { validateAgainstSchema } = await import('../dist/validator.js');
    const p = writeFixture('v2.env', 'URL=not-a-url\n');
    const schema = { URL: { type: 'url', required: true } };
    const errors = validateAgainstSchema(parseEnvFile(p), schema);
    assert.ok(errors.some(e => e.key === 'URL' && e.severity === 'error'));
  });

  test('validates port type', async () => {
    const { parseEnvFile } = await import('../dist/parser.js');
    const { validateAgainstSchema } = await import('../dist/validator.js');
    const p = writeFixture('v3.env', 'PORT=99999\n');
    const schema = { PORT: { type: 'port', required: true } };
    const errors = validateAgainstSchema(parseEnvFile(p), schema);
    assert.ok(errors.some(e => e.key === 'PORT'));
  });

  test('validates enum', async () => {
    const { parseEnvFile } = await import('../dist/parser.js');
    const { validateAgainstSchema } = await import('../dist/validator.js');
    const p = writeFixture('v4.env', 'ENV=invalid\n');
    const schema = { ENV: { type: 'enum', enum: ['dev', 'prod'], required: true } };
    const errors = validateAgainstSchema(parseEnvFile(p), schema);
    assert.ok(errors.some(e => e.key === 'ENV'));
  });

  test('passes valid data', async () => {
    const { parseEnvFile } = await import('../dist/parser.js');
    const { validateAgainstSchema } = await import('../dist/validator.js');
    const p = writeFixture('v5.env', 'URL=https://example.com\nPORT=3000\nDEBUG=true\n');
    const schema = {
      URL: { type: 'url', required: true },
      PORT: { type: 'port', required: true },
      DEBUG: { type: 'boolean', required: false },
    };
    const errors = validateAgainstSchema(parseEnvFile(p), schema);
    const realErrors = errors.filter(e => e.severity === 'error');
    assert.equal(realErrors.length, 0);
  });
});

describe('security', () => {
  before(() => mkdirSync(FIXTURES, { recursive: true }));
  after(() => rmSync(FIXTURES, { recursive: true, force: true }));

  test('detects weak passwords', async () => {
    const { parseEnvFile } = await import('../dist/parser.js');
    const { scanSecurity } = await import('../dist/security.js');
    const p = writeFixture('sec.env', 'DB_PASSWORD=password123\n');
    const issues = scanSecurity(parseEnvFile(p));
    assert.ok(issues.some(i => i.severity === 'critical'));
  });

  test('detects empty secrets', async () => {
    const { parseEnvFile } = await import('../dist/parser.js');
    const { scanSecurity } = await import('../dist/security.js');
    const p = writeFixture('sec2.env', 'API_SECRET=\n');
    const issues = scanSecurity(parseEnvFile(p));
    assert.ok(issues.some(i => i.key === 'API_SECRET'));
  });

  test('detects localhost in prod URLs', async () => {
    const { parseEnvFile } = await import('../dist/parser.js');
    const { scanSecurity } = await import('../dist/security.js');
    const p = writeFixture('sec3.env', 'DATABASE_URL=http://localhost:5432/db\n');
    const issues = scanSecurity(parseEnvFile(p));
    assert.ok(issues.some(i => i.key === 'DATABASE_URL'));
  });

  test('passes clean env', async () => {
    const { parseEnvFile } = await import('../dist/parser.js');
    const { scanSecurity } = await import('../dist/security.js');
    const p = writeFixture('sec4.env', 'APP_NAME=myapp\nPORT=3000\n');
    const issues = scanSecurity(parseEnvFile(p));
    assert.equal(issues.length, 0);
  });
});
