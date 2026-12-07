# Design

## Scope

The application manages one course offering with a fixed capacity, a set of prerequisite courses, and a waitlist. Accounts, a course catalog, payments, a user interface and saved data are out of scope.

## Structure

- `src/course-offering.js` holds all the rules and state. It does no input or output.
- `src/cli.js` turns text commands into calls on `CourseOffering` and prints the results.

An HTTP service could replace the CLI without changing the rules.

## Rules

A learner is eligible when they have completed every prerequisite course.

| Request | Situation | Result |
|---|---|---|
| Enroll | Seat free, learner eligible | `ENROLLED` |
| Enroll | Seat free, learner not eligible | `PREREQUISITES_NOT_MET`, listing the missing courses |
| Enroll | Course full | `WAITLISTED` at the back of the line |
| Enroll | Already has a seat or a waitlist place | `ALREADY_ENROLLED` or `ALREADY_WAITLISTED` |
| Drop | Has a seat | `DROPPED`, then the next eligible waiting learner, if any, is promoted |
| Drop | On the waitlist | `LEFT_WAITLIST`, nobody is promoted |
| Drop | Already dropped | `ALREADY_DROPPED` |
| Drop | Never enrolled or waitlisted | `NOT_REGISTERED` |
| Complete a course | Known learner, valid course code | `COURSE_COMPLETED`; if a seat is free, the next eligible waiting learner, if any, is promoted |
| Add a learner | New id | `LEARNER_ADDED` |
| Add a learner | Id already exists | `LEARNER_EXISTS` |
| Add a learner, complete a course | Blank or malformed course code | `INVALID_COURSE` |
| Enroll, drop, complete a course | Unknown learner | `LEARNER_NOT_FOUND` |
| Any | Blank or malformed learner id | `INVALID_LEARNER_ID` |

Every result has the form `{ ok, code, message, promoted }`. Each request is fully checked before anything changes, so a rejected request leaves the seats and waitlist as they were.

Three statements are true after every request:

1. The number of enrolled learners never exceeds capacity.
2. A learner is enrolled, waitlisted or neither, never both.
3. If a seat is free, nobody on the waitlist is eligible for it.

The third one makes direct enrollment fair: a newcomer who takes a free seat cannot be overtaking an eligible learner who was already waiting.

## Interpretations of the requirements

The original request left these points open. The requester confirmed all of the following on 2026-12-08, and they are final for this submission:

- **"Enroll only once" means one active enrollment or waitlist record at a time.** A learner who drops may enroll again. This is treated as a new request, so they join the back of the line if the course is full.
- **Prerequisites are checked at enrollment and again at waitlist promotion.** The enrollment check applies when a seat is available. When the course is full, a learner may join the waitlist without the prerequisites.
- **Ineligible learners stay on the waitlist.** They are skipped during promotion and keep their position until they become eligible.
- **Promotion uses eligibility re-evaluated at that moment**, not eligibility from when the learner joined the waitlist. Promotion is attempted when a seat is dropped and when a course completion is recorded, so a waiting learner who completes their last prerequisite while a seat is free gets it immediately. Both cases follow FIFO order: the earliest eligible learner in line is promoted, regardless of who qualified first.
- **State is kept in memory.** This is intentional and within scope; saved data is not needed.
- **Learner ids are case-sensitive.** `l1` and `L1` are different learners. Spaces around an id are ignored.

Course codes ignore case, so `cs101` satisfies a `CS101` prerequisite. This is an implementation choice by the AI, separate from the decisions above.

## Data structures and cost

Enrolled and waitlisted learners are stored in JavaScript `Set`s. A `Set` keeps insertion order and can remove any member directly, which gives a FIFO queue without the linear search an array needs when someone leaves from the middle.

| Operation | Cost |
|---|---|
| Enroll, duplicate check, leave waitlist | O(1) on average |
| Drop a seat and promote | O(k), where k is the number of waiting learners checked before an eligible one is found |

Checking one learner's eligibility also takes time proportional to the number of prerequisites, which is small. A separate index of eligible learners would avoid the scan, but it would be a second copy of the state to keep correct, and one offering's waitlist is too short to justify that.

## Concurrency and limits

`CourseOffering` methods are synchronous, so two requests in one Node process cannot interleave. Running several processes against shared data would need a database, with each enroll or drop and its promotion in a single transaction that locks the offering.

## Tests

- `test/course-offering.test.js` covers each rule above. Tests for rejected requests compare the full status before and after.
- One test runs 10,000 pseudo-random operations from a fixed seed and compares the enrolled list and waitlist with a simple array-based model after each one.
- `test/cli.test.js` runs the real program, including `demo.txt`, bad commands and bad options.
