# Inputs

A request reaches you in one of three shapes — handle all of them:

1. **A Linear task** — an issue id (`ENG-123`) or URL
   (`https://linear.app/<team>/issue/ENG-123/...`).
2. **Plain text** — a description with no tracker reference. Treat the text as the task.
3. **Both** — a Linear reference *and* extra description. Use both: the issue is the
   source of record, the text is supplementary intent.

Linear is **optional** — never block on it. If there is no Linear reference, work from
the user's text alone.

Detect a Linear reference before treating input as plain text:
- **URL**: `https://linear\.app/.+/issue/([A-Z]+-\d+)` → extract the issue id.
- **Bare id**: `\b[A-Z]{2,}-\d+\b` (e.g. `ENG-123`, `PROJ-42`).

Establish a stable **task id** for state: use the Linear issue id when you have one;
otherwise derive a short slug from the title/description.
