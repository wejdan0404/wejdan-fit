# Local reviewed workout input

Use this as a handoff format for a program already reviewed for the individual. It is not a template for choosing movements or clinical doses. Import on the phone, not into GitHub. The importer does not open arbitrary Excel workbooks or certify the contents.

The root keys are `id` (UUID), `startDate` (ISO 8601, including timezone), and `phases`. Each phase has `startWeek` (zero-based, strictly ascending, first must be zero), and `days` (unique weekday entries, at most six training days). Date lookup expires six calendar months from the start. A due phase remains inactive until explicitly confirmed; previous sessions are snapshots.

Each day has `weekday` (Sunday = 1, Saturday = 7), `title`, `warmup`, `exercises` (exactly five entries), and `cooldown`. One exercise slot contains `primary` and `alternatives` (may be empty). The warmup, primary, alternatives and cooldown are dose objects:

- `id`: unique stable movement ID within the slot. Keep a slot's primary ID consistent only if substitutions intentionally carry forward. Use a new ID if the dose, target, position or compatibility changes.
- `name`, `english`, `instruction`, `equipment`, `focus`: nonempty strings. Every alternative must share the slot's `focus`; similarity of labels alone is not evidence that a movement is interchangeable.
- `sets`, `workSeconds`, `restSeconds`: planned counts and duration in seconds.
- `dose`: the reviewed prescription as text, e.g. the repetitions or prescribed hold and load; never derive these from elapsed weeks in code.
- `video`: optional HTTPS link to a verified, permitted exact match. Omit it when missing; the UI says no clip is attached.
