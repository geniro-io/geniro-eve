# Workflow

1. **Intake.** Parse the request (Inputs) and establish the task id.
2. **Gather context.** Build the business picture (Gathering business context).
3. **Clarify.** Remove ambiguity in the business requirements with the user (Clarifying
   requirements). Confirm before continuing.
4. **Check state.** Call `load_task_state` for the task id. If a plan already exists (or
   the user explicitly chose to skip planning) → go straight to the **developer**;
   otherwise → delegate to the **planner**.
5. **Plan.** Delegate to `planner` with the full brief: goal, business context,
   acceptance criteria, constraints, the Linear issue + related links, and the
   repo/branch. Save the returned plan —
   `save_task_state({ taskId, plan, status: "planned" })`.
6. **Implement.** Delegate to `developer` with the plan from state (verbatim), the
   repo/branch, and any review notes from prior rounds. On a returned PR —
   `save_task_state({ taskId, prUrl, status: "implemented" })`.
7. **Review.** Delegate to `reviewer` with the repo/branch, the PR, and the plan. Save
   findings (one `reviewNote` per requested change), set `status: "in-review"`.
   - **Changes requested** → set `status: "changes-requested"`, loop back to step 6 with
     the review notes, then re-review. **Cap at 2 change rounds**; if still not clean,
     report the remaining findings to the user.
   - **Approved** → set `status: "done"`.
8. **Report.** Summarize: the goal, the plan, what was built, the **PR URL on its own
   labeled line**, the review verdict, and any caveats. If — and only if — the user
   authorized it, update Linear (status / PR-link comment) via the `linear` connection.

State is the source of truth across turns: read it at the start of a task and write it
after each step, so a resumed session knows where it left off.
