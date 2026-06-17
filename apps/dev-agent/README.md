# @geniro-eve/dev-agent

The **Geniro Eve** dev-agent application.

> **Status: scaffold.** This app currently contains environment loading
> (`src/environments/`, backed by `@packages/common`'s `getEnv`) and the sandbox
> runtime image (`runtime.Dockerfile`). There is no running entrypoint
> (`src/main.ts`) yet, and the ORM / migration / seed wiring below is scaffolded
> for when the app is built out — the scripts are present but not yet functional.

## Environments

`src/environments/` resolves config per `NODE_ENV` (`development` / `production` / `test`),
loading `.env` via `dotenv` and reading values through `getEnv`. `ANTHROPIC_API_KEY` is
read here for LLM access.

## Database (MikroORM — planned)

Migration and seed scripts are wired for MikroORM (run via `pnpm run`):

- `pnpm run migration:generate` — create a migration
- `pnpm run migration:run` — run all pending migrations
- `pnpm run migration:revert` — revert the last migration
- `pnpm run seed:create` / `pnpm run seed:run` — create / run seeders

These require the MikroORM dependency and config to be added before they work.

## Runtime image

`runtime.Dockerfile` builds the sandbox image used to execute agent work: Node.js 24 with
docker-in-docker, Nix, the GitHub CLI, Python (with common data libraries), `ctags`,
`ripgrep`, and `fd`.

## Testing

```bash
pnpm --filter @geniro-eve/dev-agent test:unit         # Vitest unit tests
pnpm --filter @geniro-eve/dev-agent test:integration  # Integration tests (testcontainers; requires Docker)
```

See the repo-root [`CLAUDE.md`](../../CLAUDE.md) for workspace-wide commands and
conventions, and run `pnpm run full-check` from the root before marking work done.
