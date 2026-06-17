import { getEnv } from '@packages/common';

import { environment as dev } from './environment.dev.js';
import { environment as prod } from './environment.prod.js';
import { environment as test } from './environment.test.js';

/**
 * Typed access to environment configuration for the Eve agent. This is the
 * single place env vars are read — application code imports `environment` from
 * here (e.g. `import { environment } from '#lib/environments'`) instead of
 * touching `process.env` directly. The `eve` CLI loads `.env`/`.env.local` from
 * the app root before anything runs, so the values are populated here.
 */
const ENV_MAP = {
  test: test(),
  development: dev(),
  production: prod(),
};

const nodeEnv = getEnv('NODE_ENV', 'production');

export const environment =
  ENV_MAP[nodeEnv as keyof typeof ENV_MAP] ?? ENV_MAP.production;

let fingerprintOverride: string | undefined;

/**
 * Override the instance fingerprint. Tests call this from `createTestModule()`
 * with a unique value per app instance so Redis-shared namespaces (BullMQ
 * queue names, pub/sub channels, distributed locks) don't bleed across test
 * files or sequential test apps in the same worker. Pass `undefined` to clear.
 */
export const setInstanceFingerprint = (value: string | undefined): void => {
  fingerprintOverride = value;
};

/**
 * Identity of the running app instance. In dev/prod this is just the
 * deployment env name (one process per env). In tests it's overridden per
 * `createTestModule()` call so each ephemeral app owns its own slice of any
 * Redis-shared namespace.
 */
export const getInstanceFingerprint = (): string =>
  fingerprintOverride ?? environment.env;
