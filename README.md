<div align="center">

<img src="assets/logo.png" alt="Geniro Eve" width="400" />

# Geniro Eve

**An open-source foundation for building and running AI dev agents.**

</div>

---

## Overview

Geniro Eve is the groundwork for an open-source platform for building, running, and
managing AI coding/dev agents — agents that operate inside sandboxed container
runtimes, talk to LLMs through a local proxy, and persist their work in Postgres.

It is inspired by and modeled after **Eve** — see the original project at
**https://vercel.com/eve**.

> **Status: early-stage scaffold.** This repository currently contains the
> monorepo skeleton, shared tooling, the LLM/data service stack, and the
> sandbox runtime image. The application logic is still being built out — see
> [Repository layout](#repository-layout) for what exists today.

## Tech stack

- **Language/runtime**: TypeScript 6.x, Node.js 24+
- **Monorepo**: pnpm workspaces + Turbo
- **Data/services** (via Docker Compose): PostgreSQL (pgvector), Redis, LiteLLM (LLM proxy)
- **Tooling**: ESLint + Prettier, Husky + commitlint (Conventional Commits), semantic-release, Vitest

## Repository layout

```
geniro-eve/
├── apps/
│   └── dev-agent/        # Dev-agent application (scaffold: env loading, runtime image)
├── packages/
│   └── common/           # Shared utilities (env parsing) — published as @packages/common
├── .docker/postgres/     # Postgres init (creates the geniro-eve + litellm databases)
├── docker-compose.yml    # Local service stack: litellm, postgres, redis
├── litellm.yaml          # LiteLLM model registry (Anthropic + OpenRouter models)
└── assets/               # Logo and static assets
```

## Quick start

```bash
# 1. Install dependencies
pnpm install

# 2. Configure provider keys
cp .env.example .env        # then fill in ANTHROPIC_API_KEY (and OPENROUTER_API_KEY)

# 3. Start the local service stack (Postgres, Redis, LiteLLM)
pnpm deps:up

# 4. Build / lint / test the workspace
pnpm build
pnpm lint
pnpm test:unit
```

Stop the stack with `pnpm deps:down`.

## LLM models

Model routing goes through the local **LiteLLM** proxy (`http://localhost:4000`),
configured in [`litellm.yaml`](litellm.yaml). The following models are registered:

| Model name (`model_name`) | Provider  | Notes |
|---------------------------|-----------|-------|
| `claude-opus-4-8`         | Anthropic | $5 / $25 per 1M tokens (in/out) |
| `claude-sonnet-4-6`       | Anthropic | $3 / $15 per 1M tokens (in/out) |
| `claude-haiku-4-5`        | Anthropic | $1 / $5 per 1M tokens (in/out)  |
| `gpt-5.5`                 | OpenRouter | routed via `openrouter/openai/gpt-5.5` |

The Anthropic models require `ANTHROPIC_API_KEY` in `.env`; `gpt-5.5` requires
`OPENROUTER_API_KEY`. After editing `litellm.yaml`, restart the proxy
(`docker compose restart litellm`) — see [CLAUDE.md](CLAUDE.md) for the yaml→DB
reconciliation gotcha.

## License

Licensed under the [Apache License 2.0](LICENSE) with additional conditions. You
can use, modify, and redistribute the software freely, including for commercial
purposes. A commercial license is required for operating a multi-tenant SaaS.
See [LICENSE](LICENSE) for details.
