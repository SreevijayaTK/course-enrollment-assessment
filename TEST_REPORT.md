# Test execution report

All 39 automated tests passed on both Node.js versions tested. Every documented requirement has at least one passing test.

## 1. Test execution summary

| | Node.js 20.20.2 | Node.js 25.6.1 |
|---|---|---|
| Total tests | 39 | 39 |
| Passed | 39 | 39 |
| Failed | 0 | 0 |
| Skipped or cancelled | 0 | 0 |
| Pass percentage | 100% | 100% |
| Duration | 737 ms | 750 ms |

| | |
|---|---|
| Execution date | 2026-12-08, 01:11 (UTC+05:30) |
| Operating system | Windows 11 Home Single Language, 10.0.26300, 64-bit |
| Test framework | Node.js built-in test runner (`node:test`), no external packages |
| Command | `npm test`, which runs `node --test` |
| Test files | `test/cli.test.js` (5 tests), `test/course-offering.test.js` (34 tests) |

Code coverage, measured on Node.js 25.6.1:

| File | Lines | Branches | Functions |
|---|---|---|---|
| `src/course-offering.js` | 100% | 100% | 100% |
| `src/cli.js` | 94.34% | 88.24% | 91.67% |

The uncovered lines in `src/cli.js` are the `--help` output and the greeting shown in an interactive terminal.

## 2. Requirement coverage matrix

Requirements are taken from [AI_USAGE.md](AI_USAGE.md#what-the-person-provided) and [DESIGN.md](DESIGN.md#rules). Test numbers refer to section 3.

| Requirement | Test cases | Status |
|---|---|---|
| Enrollment never exceeds capacity | T06, T35, T36 | Passed |
| One active enrollment or waitlist record per learner | T07, T24, T25, T26, T35 | Passed |
| A full course places learners on a FIFO waitlist | T06, T32, T36 | Passed |
| A drop promotes the first eligible waiting learner | T01, T09, T10, T36 | Passed |
| Prerequisites are checked at enrollment when a seat is free | T08, T31, T33 | Passed |
| Prerequisites are checked again at promotion | T10, T14, T23 | Passed |
| Ineligible learners are skipped and keep their place | T10, T11, T14, T36 | Passed |
| Promotion repeats after further drops | T05, T11, T36, T38 | Passed |
| A drop with nobody waiting leaves the seat free for direct enrollment | T37 | Passed |
| A waiting learner who qualifies takes a free seat, in FIFO order | T05, T13, T36, T39 | Passed |
| A learner who drops may enroll again as a new request | T18, T26, T27 | Passed |
| Leaving the waitlist promotes nobody | T15 | Passed |
| Invalid requests get a clear response | T01, T02, T04, T16, T17, T19, T20, T21, T34 | Passed |
| Rejected requests change nothing | T07, T16, T19, T20, T28, T29 | Passed |
| Learner ids are case-sensitive | T30 | Passed |
| The command-line application works end to end | T01 to T05 | Passed |

## 3. Detailed test results

The test runner reports pass or fail, not the values produced. "Actual result" therefore states what the passing assertions confirmed. Each result was the same on both Node.js versions.

### Command line (`test/cli.test.js`)

These tests start the real program and check its output and exit code.

| No. | Test name | Purpose | Expected result | Actual result | Status |
|---|---|---|---|---|---|
| T01 | runs piped commands and reports promotion and errors | Full session through standard input | Promotion and errors are printed; nothing runs after `exit`; exit code 0 | `b` promoted; `ALREADY_DROPPED` and `LEARNER_NOT_FOUND` printed; exit code 0 | Passed |
| T02 | bad commands are reported without stopping the session | Recovery from bad input | 2 unknown commands and 2 wrong argument counts reported; session continues | 2 `UNKNOWN_COMMAND`, 2 `WRONG_ARGUMENTS`, then `status` ran | Passed |
| T03 | accepts empty prerequisites, comments, blank lines, mixed-case commands and CRLF input | Input format tolerance | Learner enrolls with no errors | `ENROLLED`; no errors printed | Passed |
| T04 | bad options exit with code 2 and a usage message | Startup validation | Exit code 2 and usage text for 5 bad option sets | Exit code 2 and usage text each time, including a missing script file and a folder | Passed |
| T05 | the demo script ends with the late-qualifying learner promoted | `demo.txt` from start to finish | `eli` and `cho` enrolled; waitlist empty | `eli, cho` enrolled; waitlist `(none)` | Passed |

### Enrollment rules (`test/course-offering.test.js`)

| No. | Test name | Purpose | Expected result | Actual result | Status |
|---|---|---|---|---|---|
| T06 | fills seats up to capacity, then waitlists in arrival order | Capacity boundary | With 2 seats, A and B enroll; C and D wait | Enrolled A, B; waitlist C, D | Passed |
| T07 | rejects a second enrollment by an enrolled or waitlisted learner | Duplicate requests | Rejected; state unchanged | `ALREADY_ENROLLED` and `ALREADY_WAITLISTED`; state unchanged | Passed |
| T08 | rejects an ineligible learner when a seat is open and names what is missing | Prerequisites at enrollment | Rejected, naming MATH101 | `PREREQUISITES_NOT_MET`, naming MATH101 | Passed |
| T09 | a drop promotes the first waiting learner | Basic promotion | C promoted when A drops | C promoted; enrolled B, C; waitlist D | Passed |
| T10 | promotion skips ineligible learners, who keep their place | Ineligible learners at the front | D promoted ahead of B and C | D promoted; waitlist B, C, E | Passed |
| T11 | when a promoted learner drops, the next eligible learner is promoted | Repeated promotion | B promoted, then D; C skipped | B, then D promoted; waitlist C | Passed |
| T12 | a seat stays open when nobody waiting is eligible, and an eligible newcomer may take it | No eligible learner waiting | Nobody promoted; C enrolls directly | 1 seat left open; C enrolled; B still waiting | Passed |
| T13 | a waiting learner who qualifies takes an open seat immediately | Eligibility gained with a free seat | Promoted only after the required course | Not promoted by MATH101; promoted by CS101 | Passed |
| T14 | qualifying while the course is full keeps the original place in line | Eligibility gained with no free seat | B keeps first place and is promoted next | Waitlist stayed B, C; B promoted on the next drop | Passed |
| T15 | leaving the waitlist promotes nobody and preserves order | Leaving from the middle of the line | C leaves; order kept | `LEFT_WAITLIST`; nobody promoted; waitlist B, D | Passed |
| T16 | a duplicate drop is rejected and does not promote a second learner | Repeated drop | Second drop rejected; no extra promotion | `ALREADY_DROPPED` for a seat and a waitlist place; state unchanged | Passed |
| T17 | dropping without ever registering has its own response | Invalid drop | Rejected; state unchanged | `NOT_REGISTERED`; state unchanged | Passed |
| T18 | a learner who dropped may enroll again at the back of the line | Re-enrollment in a full course | A joins behind C | `WAITLISTED`; waitlist C, A | Passed |
| T19 | unknown and malformed learners are rejected by every operation | Invalid learner ids | Enroll, drop and complete all reject them | `LEARNER_NOT_FOUND` or `INVALID_LEARNER_ID`; state unchanged | Passed |
| T20 | adding a learner twice or with bad data does not change their record | Invalid learner records | Rejected; the original record is kept | `LEARNER_EXISTS`, `INVALID_LEARNER_ID` and `INVALID_COURSE`; A still ineligible | Passed |
| T21 | rejects an invalid offering configuration | Invalid capacity, course id and prerequisites | Construction fails | `RangeError` for 6 bad capacities; `TypeError` for a bad course id and prerequisites | Passed |
| T22 | status returns a copy | Protection of internal state | Editing the returned list has no effect | Enrolled list stayed A | Passed |
| T23 | promotion requires every prerequisite, not just some of them | Partly qualified learner | B, with 1 of 2 prerequisites, is skipped | C promoted; B still waiting | Passed |
| T24 | a promoted learner is enrolled only, and a second request is rejected as enrolled | State after promotion | B is enrolled and not waiting | Waitlist empty; second request `ALREADY_ENROLLED` | Passed |
| T25 | a waiting learner who asks again while a seat is open is still a duplicate | Duplicate waitlist request with a free seat | Rejected; state unchanged | `ALREADY_WAITLISTED`; state unchanged | Passed |
| T26 | a learner can enroll, drop and enroll again with correct responses each time | Repeated enroll and drop cycles | The same correct responses in both cycles | `ENROLLED`, `ALREADY_ENROLLED`, `DROPPED`, `ALREADY_DROPPED`, twice | Passed |
| T27 | a learner who leaves the waitlist and rejoins loses their old place | Rejoining the waitlist | B goes behind C; C is promoted first | Waitlist C, B; C promoted | Passed |
| T28 | a rejected enrollment does not change how a later drop is answered | Drop history after a rejection | Later drops are answered as before | `ALREADY_DROPPED` for B; `NOT_REGISTERED` for C | Passed |
| T29 | a rejected course completion does not make the learner eligible | Completed courses after a rejection | Learner stays ineligible | `INVALID_COURSE` for 4 bad values, then `PREREQUISITES_NOT_MET` | Passed |
| T30 | learner ids are case-sensitive | Learner identity | `l1` and `L1` are different learners | `l1` enrolled; `L1` added separately and waitlisted | Passed |
| T31 | course codes ignore case and surrounding spaces | Course code matching | `cs101` with spaces satisfies CS101 | `ENROLLED` | Passed |
| T32 | the waitlist response reports the position in line | Response content | Positions 1 and 2 | Messages gave number 1, then number 2 | Passed |
| T33 | prerequisites and completed courses both default to none | Default values | Open course accepts A; restricted course rejects A | `ENROLLED`; `PREREQUISITES_NOT_MET` | Passed |
| T34 | rejects ids containing commas and course lists that are not arrays | Malformed data | Rejected; no learner created | `INVALID_LEARNER_ID` and `INVALID_COURSE`; then `LEARNER_NOT_FOUND` | Passed |
| T35 | overlapping async callers cannot oversell a seat or promote twice for one drop | Overlapping requests in one process | 1 enrollment for 1 seat; 1 promotion for 2 drop requests | A enrolled once; B promoted once; waitlist C | Passed |
| T36 | random operations match a simple reference model | Long random sequences | Both lists match an independent model after each of 10,000 operations | Both lists matched every time | Passed |
| T37 | a drop from a full course with an empty waitlist promotes nobody, and an eligible learner can enroll directly | Drop with nobody waiting | Nobody promoted; 1 seat free; C enrolls without waiting | `DROPPED` with no promotion; 1 seat free; C `ENROLLED`; enrolled B, C; waitlist empty | Passed |
| T38 | a full course and its waitlist can drain completely, leaving no stale records | Full drain after several promotions, run twice in opposite orders | Waiting learners promoted in order; then 0 enrolled, 0 waiting, all seats free | Both promoted in order; both lists empty; 2 of 2 seats free; status identical to the start, both times | Passed |
| T39 | learners who qualify while waiting are promoted by place in line, not by who qualified first | FIFO order when learners qualify out of order | Full course: B promoted before C, although C qualified first. Free seat: C takes it while B is ineligible; B stays first in line | B, then C promoted in the full course; C took the free seat; waitlist B, D; B promoted next | Passed |

## 4. Edge cases covered

| Edge case | Test cases | Verified behavior |
|---|---|---|
| Duplicate enrollment | T07, T24, T26, T35 | `ALREADY_ENROLLED`, including after promotion and re-enrollment |
| Duplicate waitlist requests | T07, T25 | `ALREADY_WAITLISTED`, even while a seat is open |
| Invalid drop requests | T01, T17, T19, T28, T30 | Separate responses for unregistered, unknown and malformed learners |
| Repeated drops | T01, T16, T26, T28, T35 | `ALREADY_DROPPED`, with no second promotion |
| FIFO promotion | T09, T10, T11, T14, T27, T36, T39 | The earliest eligible learner is always promoted |
| Prerequisite validation | T08, T13, T23, T29, T31, T33 | Every prerequisite is required, at enrollment and at promotion |
| Ineligible waitlisted learner | T10, T11, T12, T13, T14, T23 | Skipped, keeps their place, and is promoted once eligible |
| Capacity boundaries | T04, T06, T21, T35, T36 | The last seat is filled once; the next learner waits; invalid capacities are rejected |
| Drop with an empty waitlist | T37 | Nobody is promoted, and an eligible learner takes the free seat directly |
| Full drain of seats and waitlist | T38 | Both lists are empty, all seats are free, and the course can be filled again |
| Re-enrollment after drop | T18, T26, T27, T38 | Takes a free seat, or joins the back of the line |

## 5. Verification summary

| Property | Result | Evidence |
|---|---|---|
| Capacity invariant: enrolled learners never exceed capacity | Verified | T06 and T35 at the boundary; T36 after each of 10,000 operations with capacities from 1 to 4 |
| FIFO invariant: the earliest eligible learner is promoted, and skipped learners keep their order | Verified | T09 to T11, T14, T15, T27 and T39; T36 compares the exact waitlist order |
| State consistency: a learner is never both enrolled and waitlisted, and rejected requests change nothing | Verified | T24 and T36 for the two lists; T38 for no stale records after a full drain; T07, T16, T17, T19, T20, T28 and T29 for rejected requests |
| Duplicate prevention: one active record per learner, and one promotion per drop | Verified | T07, T16, T24 to T26 and T35 |

"Verified" means that the listed tests passed. It is not a formal proof.

## 6. Final assessment conclusion

The solution meets the documented requirements in all 39 automated tests on Node.js 20.20.2 and 25.6.1. No test failed or was skipped, and no defect in the enrollment rules is known.

Limits of this result:

- **Concurrency:** T35 covers overlapping requests in one process. Several processes sharing data is outside the scope, as [DESIGN.md](DESIGN.md#concurrency-and-limits) explains.
- **Manual use:** the `--help` output and the interactive terminal prompt have no automated test.
- **Known minor input issues:** `--capacity` accepts number formats such as `0x10` and `1e2`, and `--script ""` reads standard input instead of reporting an error. A prerequisites array with empty slots passes validation when the class is used directly, but the command line cannot produce one. None of these breaks an enrollment rule once the course is set up.
- **Independence:** the same AI wrote the code, the tests and this report. The status of the human review is recorded in [AI_USAGE.md](AI_USAGE.md#human-review).

To reproduce the results, run `npm test` in the project folder.
