import { getEnv } from '@packages/common';

import { environment as prodEnvironment } from './environment.prod.js';

export const environment = () =>
  ({
    ...prodEnvironment(),
    env: getEnv('NODE_ENV', 'development'),
    logLevel: getEnv('LOG_LEVEL', 'debug'),
  }) as const satisfies Record<string, string | number | boolean>;
