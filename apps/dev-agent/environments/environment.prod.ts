import { getEnv } from '@packages/common';

export const environment = () =>
  ({
    env: getEnv('NODE_ENV', 'production'),
    tag: getEnv('TF_IMAGE_TAG', 'none'),
    appName: getEnv('TF_APP_NAME', 'geniro-eve'),

    // LiteLLM proxy the Eve agent routes its model calls through (agent/agent.ts).
    litellmBaseUrl: getEnv('LITELLM_BASE_URL', 'http://localhost:14000/v1'),
    litellmApiKey: getEnv('LITELLM_API_KEY', 'master'),

    // Model the manager agent runs on (a LiteLLM `model_name` from litellm.yaml).
    managerModel: getEnv('MANAGER_MODEL', 'claude-opus-4-8'),

    // Context-window size (tokens) for the manager model. Eve can't look this up
    // for a non-Gateway (LiteLLM) model, so it's supplied verbatim for compaction.
    managerModelContextWindow: Number(
      getEnv('MANAGER_MODEL_CONTEXT_WINDOW', '1000000'),
    ),
  }) as const satisfies Record<string, string | number | boolean>;
