# env-guard

Validate `.env` files against schemas, detect missing/extra variables between environments, and catch security issues before they hit production.

## Install

```bash
npm install -g env-guard
```

## Usage

### Check against template

Compare your `.env` against `.env.example` to find missing or extra variables:

```bash
env-guard check .env .env.example
```

Options:
- `--strict` — fail if extra variables are present (not in template)

### Diff two env files

Side-by-side colorized diff of two environment files:

```bash
env-guard diff .env.staging .env.production
```

Options:
- `--only-changes` — hide identical variables

### Validate against schema

Validate variable types, required fields, and patterns using a JSON schema:

```bash
env-guard validate .env --schema env.schema.json
```

Options:
- `--warn-only` — exit 0 even on errors

### Security scan

Detect weak passwords, placeholder values, localhost URLs, and other security issues:

```bash
env-guard scan .env
```

Options:
- `--fail-on <severity>` — fail threshold: `critical`, `high` (default), `medium`, or `low`

### Generate schema

Auto-generate a schema from an existing `.env` file:

```bash
env-guard init .env -o env.schema.json
```

## Schema Format

`env.schema.json`:

```json
{
  "DATABASE_URL": {
    "type": "url",
    "required": true
  },
  "PORT": {
    "type": "port",
    "required": true,
    "min": 1000,
    "max": 9999
  },
  "NODE_ENV": {
    "type": "enum",
    "enum": ["development", "staging", "production"],
    "required": true
  },
  "DEBUG": {
    "type": "boolean",
    "required": false
  },
  "ADMIN_EMAIL": {
    "type": "email",
    "required": true
  },
  "API_KEY": {
    "type": "string",
    "required": true,
    "pattern": "^sk_[a-zA-Z0-9]{32}$"
  }
}
```

### Supported types

| Type | Validates |
|------|-----------|
| `string` | Any non-empty string |
| `number` | Numeric values (supports `min`/`max`) |
| `boolean` | `true/false/1/0/yes/no/on/off` |
| `url` | `http://` or `https://` URLs |
| `email` | Basic email format |
| `port` | Integer 1-65535 |
| `enum` | Value must be in `enum` array |

## CI Integration

All commands exit with code `1` on failure, making them perfect for CI pipelines:

```yaml
# GitHub Actions
- name: Validate env
  run: |
    npx env-guard check .env .env.example
    npx env-guard validate .env --schema env.schema.json
    npx env-guard scan .env --fail-on medium
```

## License

MIT


<!-- minervacap-pre-hiklik-promotion -->
> **Discover Klik:** https://pre.hiklik.ai/
<!-- /minervacap-pre-hiklik-promotion -->
