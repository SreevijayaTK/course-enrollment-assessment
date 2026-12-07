# AI usage record

| | |
|---|---|
| Date | 2026-12-08 |
| Tool | Claude Code (VS Code extension) |
| Model | Claude Opus 5.5 (`claude-opus-5-5`) |

## What the person provided

The requirements: capacity, one enrollment per learner, a FIFO waitlist, prerequisite checks on promotion, repeated promotion after drops, clear responses to invalid requests, no front end, a minimal service or CLI, and one solution with tests and documentation.

The AI first proposed Java, based on the tools installed on the machine. The person stopped that before any file was written and specified Node.js 20.

After the first version was delivered, the person confirmed three decisions: one active enrollment or waitlist record at a time with re-enrollment allowed after a drop, prerequisite checks at enrollment and again at promotion, and in-memory state. The code already behaved this way, so only the documentation changed.

## What the AI produced

All the source code, tests, demo script and documentation in this folder. The AI also proposed how to interpret the points the requirements left open. These are listed, with which ones the person confirmed, in [DESIGN.md](DESIGN.md#interpretations-of-the-requirements).

## How the output was checked

The AI ran these checks:

| Check | Result |
|---|---|
| `node --test` on Node 20.20.2 | 22 passed, 0 failed |
| `npm test` on Node 25.6.1 | 22 passed, 0 failed |
| Demo script on Node 20.20.2 | Output matched the expected promotions |

The person then asked the AI to review the submission as a strict assessor. It injected 26 faults into a copy of `src/course-offering.js` and found 10 that changed behavior but that the tests missed. It added 13 tests. The review also found that passing a folder to `--script` crashed the CLI. With the person's approval, the AI fixed this in `src/cli.js` and added the case to the existing bad-options test. The enrollment rules did not change.

| Check after the review | Result |
|---|---|
| `node --test` on Node 20.20.2 | 35 passed, 0 failed |
| `npm test` on Node 25.6.1 | 35 passed, 0 failed |
| The same 26 faults | 22 detected; the other 4 do not change behavior |

The person then finalized the remaining interpretations. They confirmed promotion based on eligibility re-evaluated at promotion time, which the code already did. They also chose case-sensitive learner ids, replacing the AI's earlier choice to ignore case. The AI changed `src/course-offering.js`, updated the affected tests and documentation, and added one test.

| Check after the final decisions | Result |
|---|---|
| `node --test` on Node 20.20.2 | 36 passed, 0 failed |
| `npm test` on Node 25.6.1 | 36 passed, 0 failed |

The person then asked for a dedicated test of a drop from a full course with an empty waitlist. The AI added it without changing the source code, and all 37 tests passed on both Node versions. The person next asked whether a full drain of the seats and waitlist was explicitly covered. It was not, so the AI added a test for it, again without changing the source code, and all 38 tests passed on both versions. [TEST_REPORT.md](TEST_REPORT.md), also written by the AI, has the full results.

The same AI wrote both the code and the tests, so a misreading of the requirements could appear in both. The person's confirmation of the main interpretations and the human review below reduce that risk.

## Human review

| | |
|---|---|
| Reviewer | SreevijayaTK |
| Date | 2026-12-08 |

The reviewer's statement:

> Independently reviewed the implementation and automated tests. Verified code consistency and requirement coverage by executing and reviewing multiple positive, negative, and edge-case scenarios. Confirmed expected behavior for enrollment, waitlist promotion, prerequisite validation, duplicate handling, and capacity management. No additional issues were identified.

## Changes after the human review

The person asked the AI for a final readiness review. It found no defect in the enrollment rules. The person then confirmed two points: a waiting learner who completes their last prerequisite gets a free seat immediately, in FIFO order, and spaces around learner ids are ignored. The code already behaved this way, so the enrollment rules did not change. The only source change was one line of help text in `src/cli.js`: it recommended `--prereqs ""`, which fails in Windows PowerShell 5.1, and now recommends `--prereqs=`. The AI added one test for FIFO order when learners qualify out of order, completed the rules table in `DESIGN.md`, and updated the test report. All 39 tests passed on Node 20.20.2 and 25.6.1.
