# Course enrollment

A command-line application that manages one course offering: enrolling, dropping, and a first-in, first-out waitlist that promotes eligible learners when a seat opens.

It needs Node.js 20 or later and has no packages to install.

## Run

```
npm run demo    # plays demo.txt, which covers the main scenarios
npm start       # interactive session with the default settings
npm test        # all tests
```

To choose the settings yourself:

```
node src/cli.js --course CS201 --capacity 3 --prereqs CS101,MATH101
```

Those values are also the defaults. Use `--script file` to read commands from a file. Piping commands to standard input works too. Use `--prereqs=` (nothing after the equals sign) for a course without prerequisites, and `--help` to list the options.

## Commands

| Command | Effect |
|---|---|
| `learner <id> [course,course...]` | Add a learner and the courses they have completed |
| `complete <id> <course>` | Record a newly completed course |
| `enroll <id>` | Take a seat, or join the waitlist if the course is full |
| `drop <id>` | Give up a seat or a waitlist place |
| `status` | Show seats and waitlist |
| `help`, `exit` | Show the commands, or quit |

Learner ids are case-sensitive, so `l1` and `L1` are different learners. Commands and course codes ignore case.

State is intentionally kept in memory and is lost when the program exits.

See [DESIGN.md](DESIGN.md) for the rules and design decisions, [TEST_REPORT.md](TEST_REPORT.md) for the test results, and [AI_USAGE.md](AI_USAGE.md) for how AI was used.
