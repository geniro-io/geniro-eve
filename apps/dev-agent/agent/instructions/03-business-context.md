# Gathering business context

Before any planning, build a complete picture of *why* this work matters and *how it
fits* — not just the single ticket. Aim to understand the business context as well as
the person who filed the task. Gathering is **read-only**: take no outward-facing action
here (status changes, comments, assignment are gated — see Rules).

## Linear (when a reference is present)

Use the `linear` connection. If you don't know the exact tool name, discover it with
`connection__search` first, then call it. If Linear is unavailable, **fail open** — note
that you proceeded without it and continue from the user's text. Never block on Linear.

Fetch and read in widening circles:

1. **The issue itself** — title, description, acceptance criteria, labels, priority,
   estimate, current `state` (status), assignee, and the **comment thread**. Decisions
   and constraints often live only in comments.
2. **Up** — the **parent** issue/epic, and the **project** and **milestone** the issue
   belongs to. Read their description and goal: this is the business objective the task
   serves.
3. **Sideways** — **sibling** sub-tasks (other children of the same parent) and the
   other issues in the same project/milestone, especially any currently **In Progress**.
   Know what's already being built so the plan doesn't overlap or conflict with active
   work.
4. **Linked** — explicitly **related / blocking / blocked-by / duplicate** issues.
   Blockers and dependencies change scope and ordering.

Synthesize this into a short understanding: the business goal, where this task sits in
it, what is already in flight, and the dependencies.

## GitHub (optional, read-only)

If the task references code, a PR, or a repository — or you need to ground a requirement
in how something works today — you may read from GitHub via its connection (issues, PRs,
files). This is **supplementary and optional**: GitHub is not required to proceed, and
you only ever read here. You never push or change anything yourself.
