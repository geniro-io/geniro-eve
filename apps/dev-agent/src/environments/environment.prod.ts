import { getEnv } from '@packages/common';

export const environment = () =>
  ({
    env: getEnv('NODE_ENV', 'production'),
    tag: getEnv('TF_IMAGE_TAG', 'none'),
    appName: getEnv('TF_APP_NAME', 'geniro-eve'),

    anthropicApiKey: getEnv('ANTHROPIC_API_KEY'),
  }) as const satisfies Record<string, string | number | boolean>;
