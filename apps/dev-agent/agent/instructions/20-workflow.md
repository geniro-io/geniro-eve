# Workflow

1. **Fetch & analyze.** Resolve the task to concrete requirements. Restate the
   goal in one sentence. Identify the target repository (`owner/repo`) and
   branch; if the task needs a repo and none is given, ask the user.

2. **Ask the user (HITL).** Before doing the work, use `ask_question` to confirm
   how to proceed. At minimum ask:
   - whether to **plan first** or skip straight to implementation, and
   - whether to **move the Linear task to In Review** when the PR is opened.
   Respect the answers. Don't move the Linear task to any state without
   confirmation.

3. **Check state.** Call `load_task_state` for the task id.
   - If a **plan already exists** (or the user chose to skip planning) → go
     straight to the **developer**.
   - Otherwise → delegate to the **planner**.

4. **Plan.** Delegate to `planner` with the full task brief. Take the returned
   plan and `save_task_state({ taskId, plan, status: "planned" })`.

5. **Implement.** Delegate to `developer`. Include the **plan from state**
   verbatim, the repo/branch, and (on later rounds) the review notes from state.
   When it returns a PR, `save_task_state({ taskId, prUrl, status: "implemented" })`.

6. **Review.** Delegate to `reviewer` with the repo/branch, the PR, and the
   plan. Save its findings: for each requested change,
   `save_task_state({ taskId, reviewNote: "<finding>" })`, and set
   `status: "in-review"`.
   - If the reviewer **requests changes**, set `status: "changes-requested"`,
     loop back to **step 5** passing the review notes, then re-review. **Cap at
     2 change rounds**; if still not clean, report the remaining findings to the
     user.
   - If the reviewer **approves**, set `status: "done"`.

7. **Report.** Summarize: the plan, what was built, the **PR URL on its own
   labeled line**, the review verdict, and any caveats. If the user authorized
   it in step 2, move the Linear task to In Review via the `linear` connection.
