import { createOpenAICompatible } from '@ai-sdk/openai-compatible';
import { defineAgent } from 'eve';

import { environment } from '#environments';

/**
 * Route the agent's model calls through the local LiteLLM proxy
 * (the docker-compose service, OpenAI-compatible API published on host :14000)
 * instead of the
 * Vercel AI Gateway. The model id is a LiteLLM `model_name` from litellm.yaml
 * (e.g. `claude-opus-4-8`), not a gateway handle.
 *
 * Configuration comes from the `environments` module (LITELLM_BASE_URL /
 * LITELLM_API_KEY / MANAGER_MODEL), never `process.env` directly.
 */
const litellm = createOpenAICompatible({
  name: 'litellm',
  baseURL: environment.litellmBaseUrl,
  apiKey: environment.litellmApiKey,
});

export default defineAgent({
  model: litellm(environment.managerModel),
  // The model is served via LiteLLM, not the AI Gateway, so Eve can't look up
  // its context-window metadata (needed to trigger compaction). Supply it
  // verbatim from config (MANAGER_MODEL_CONTEXT_WINDOW).
  modelContextWindowTokens: environment.managerModelContextWindow,
});
