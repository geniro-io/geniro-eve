# Tests for new functionality

Every change that adds or changes behavior ships with tests in the same change —
don't defer them. Add or update a co-located unit spec (`*.spec.ts`) for the new
logic; cover integration-level behavior with an `*.int.ts` test.

- Run tests via the package scripts (`pnpm test:unit`, `pnpm test:integration`),
  never the runner directly.
- Must-fail policy: a test never conditionally skips on a missing prerequisite —
  it fails with a clear error (see CLAUDE.md → Testing conventions).
