# WEJDAN FIT — Goal Heartbeat Contract

- Project: existing WEJDAN FIT V7 repository; only `feature/masari-safe-merge-v1` is the development branch.
- Heartbeat type: Codex local thread automation; `wejdan-fit-v7-goal-queue-continuation` is ACTIVE with daily recurrence and targets this thread.
- On every wake, reread this directory, `docs/PROGRAM_CHECKPOINT_V7.json`, the live branch HEAD, and relevant test/evidence files before acting.
- Do not increment `scheduledRunsConsumed` for manual/heartbeat work. Do not enable, edit, or recreate the old hourly schedule.
- As of 2026-11-28, two ACTIVE WEJDAN FIT heartbeats remain: general hourly (failed-runs-only notifications) and V7 queue daily (default notifications, updated at the owner's request so routine progress is visible). Cadence was preserved and no duplicate was created. Native Goal status is separately `usageLimited` and must not be reported as resumed.
- Complete a current goal only when its written acceptance evidence is met. Record evidence and outcome in `GOAL_HISTORY.json`, then evaluate the next eligible queue item against the latest project plan and dependencies.
- Codex's native Goal interface supports one active goal for this thread and exposes no automatic goal-chain creation action. Therefore heartbeat may maintain the durable queue and continue eligible project work, but must not claim it created a successor native Goal. When the current Goal completes, create the next native Goal only if the tool permits and the next objective is already authorized; otherwise maintain current work through heartbeat and state the limitation.
- A blocked item does not make the project goal complete. Record the exact prerequisite and pursue independent ready work; never lower acceptance standards.
- Safety boundaries: synthetic fixtures only; no real health data, merge, deployment, publication, or third-party integration without explicit owner authorization. RC stays NO-GO until real device, human safety/content review, and owner approval pass.

## Dynamic evaluation cycle — 2026-11-27

- On each Heartbeat wake, read current/queue/history/evaluation, checkpoint, current branch HEAD and relevant blobs before writing.
- Evaluate written acceptance without relaxing it. Keep the goal active if any required claim, source, date, access/license limit, or validation is missing.
- Only after actual completion, archive the evidence and choose the first dependency-ready queued objective from the latest project plan. Create a native successor only after the active goal is closed and only if the Goal API accepts it; otherwise keep the durable queue current and continue authorized ready work through Heartbeat.
- Update checkpoint, current goal, queue, evaluation, history, and project Work-Log after each substantive cycle, then read back and validate them.
- Never report a dry-run queue selection as a native Goal transition. Do not fake COMPLETE to test chaining.
- Do not recreate the stopped hourly schedule or increment `scheduledRunsConsumed` for manual work. No merge, deployment, publication, or real health data.

## Schedule and baseline recheck — 2026-11-28

- Updated the existing daily V7 queue Heartbeat through the Codex automation tool: kept ACTIVE, daily cadence, same prompt and target; cleared `failed_runs_only` so routine progress can notify. Tool confirmed the update; local `automation.toml` readback shows ACTIVE and no notification-policy override. The general hourly heartbeat remains ACTIVE and unchanged.
- Recounted the original source sets by their dedicated table sections: 86 historical IDs + 49 FIT IDs + 16 behavior IDs = 151. Compared the complete union with the unified crosswalk: 151 unique IDs, no set difference. A prior narrow regex had omitted 14 specially named historical IDs; that was an extraction limitation, not missing requirements.
- V7-008 remains IN_PROGRESS/PARTIAL; the native Goal remains usageLimited. No task or schedule-run count increment, code change, merge, or release-gate change.

- Verified Goal API threadId: 01a21e4d-8ea5-7393-a83d-f6ad63de1bc6; the daily queue heartbeat target was corrected to this actual thread ID. The project nativeGoalId remains a separate identifier.