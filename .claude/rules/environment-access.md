# Environment access

Never read `process.env` directly in agent or application code. Resolve all
configuration through the `environments` module:

```ts
import { environment } from '#environments';

const url = environment.litellmBaseUrl;
```

`environments` (in `environments/` at the dev-agent app root, imported as
`#environments`) is the single place env vars are read —
it wraps `@packages/common`'s `getEnv`. When you need a new value, add a typed
field to `environment.prod.ts` (overridable per env in `environment.dev.ts` /
`environment.test.ts`) instead of calling `process.env` at the use site.

Exception: build/test tooling config (vitest, tsconfig, etc.) and the
`environments` module itself read `process.env` — that's their job.
