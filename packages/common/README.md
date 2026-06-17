# @packages/common

Shared utilities for the **Geniro Eve** monorepo. Imported across the workspace via the
`@packages/*` path alias (mapped to `packages/*/src` in `tsconfig.json`).

```ts
import { getEnv } from '@packages/common';
```

## Exports

### `getEnv`

Reads an environment variable with an optional default and automatic boolean coercion.

```ts
getEnv(name: string): string;
getEnv(name: string, fallback: string): string;
getEnv(name: string, fallback: boolean): boolean;
```

- Returns `process.env[name]` if set, otherwise the provided `fallback`.
- Coerces common truthy/falsy strings to a `boolean`: `true`/`1`/`yes`/`on` → `true`;
  `false`/`0`/`no`/`off` → `false` (case-insensitive, trimmed).
- Otherwise returns the raw string value.

```ts
import { getEnv } from '@packages/common';

const env = {
  nodeEnv: getEnv('NODE_ENV', 'production'),
  prettyLogs: getEnv('PRETTY_LOGS', false), // -> boolean
  logLevel: getEnv('LOG_LEVEL', 'debug'),
};
```

## Scripts

```bash
pnpm --filter @packages/common build      # tsup build to dist/
pnpm --filter @packages/common test:unit  # Vitest unit tests
pnpm --filter @packages/common lint:fix   # Lint + auto-fix
```

See the repo-root [`CLAUDE.md`](../../CLAUDE.md) for workspace-wide commands and conventions.
