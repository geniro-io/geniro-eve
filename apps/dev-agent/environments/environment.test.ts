import { getEnv } from '@packages/common';

import { environment as devEnvironment } from './environment.dev.ts';

/**
 * Test-only environment defaults.
 */
export const environment = () =>
  ({
    ...devEnvironment(),
    env: getEnv('NODE_ENV', 'test'),
    logLevel: getEnv('LOG_LEVEL', 'debug'),
  }) as const satisfies Record<string, string | number | boolean>;
