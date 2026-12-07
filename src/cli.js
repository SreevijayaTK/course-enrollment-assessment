import { readFile } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import { Readable } from 'node:stream';
import { parseArgs } from 'node:util';
import { CourseOffering } from './course-offering.js';

const USAGE = `Usage: node src/cli.js [--course CS201] [--capacity 3] [--prereqs CS101,MATH101] [--script file]
  --prereqs=     no prerequisites
  --script file  read commands from a file instead of standard input`;

const HELP = `Commands:
  learner <id> [course,course...]  add a learner and the courses they completed
  complete <id> <course>           record a newly completed course
  enroll <id>                      take a seat, or join the waitlist if full
  drop <id>                        give up a seat or a waitlist place
  status                           show seats and waitlist
  help                             show this list
  exit                             quit (state is kept in memory only)`;

const splitCodes = (text) => (text ? text.split(',') : []);

// name -> [minimum arguments, maximum arguments, handler]
const COMMANDS = {
  learner: [1, 2, (offering, id, courses) => formatResult(offering.addLearner(id, splitCodes(courses)))],
  complete: [2, 2, (offering, id, course) => formatResult(offering.completeCourse(id, course))],
  enroll: [1, 1, (offering, id) => formatResult(offering.enroll(id))],
  drop: [1, 1, (offering, id) => formatResult(offering.drop(id))],
  status: [0, 0, (offering) => formatStatus(offering.status())],
  help: [0, 0, () => HELP],
};

function formatResult({ ok, code, message, promoted }) {
  const line = `${ok ? 'OK' : 'ERROR'} ${code}: ${message}`;
  return promoted ? `${line}\nPROMOTED: Learner ${promoted} moved from the waitlist to a seat.` : line;
}

function formatStatus(s) {
  const list = (items) => items.join(', ') || '(none)';
  return [
    `${s.courseId}: ${s.enrolled.length}/${s.capacity} seats taken`,
    `  Prerequisites: ${list(s.prerequisites)}`,
    `  Enrolled: ${list(s.enrolled)}`,
    `  Waitlist: ${list(s.waitlist)}`,
  ].join('\n');
}

function execute(offering, line) {
  const [name, ...args] = line.split(/\s+/);
  const key = name.toLowerCase();
  if (!Object.hasOwn(COMMANDS, key)) return `ERROR UNKNOWN_COMMAND: "${name}". Type help for the commands.`;
  const [min, max, handler] = COMMANDS[key];
  if (args.length < min || args.length > max) {
    return `ERROR WRONG_ARGUMENTS: "${key}" was given ${args.length} argument(s). Type help for the commands.`;
  }
  return handler(offering, ...args);
}

async function main() {
  let offering;
  let input = process.stdin;
  try {
    const { values } = parseArgs({
      options: {
        course: { type: 'string', default: 'CS201' },
        capacity: { type: 'string', default: '3' },
        prereqs: { type: 'string', default: 'CS101,MATH101' },
        script: { type: 'string' },
        help: { type: 'boolean', short: 'h' },
      },
    });
    if (values.help) {
      console.log(`${USAGE}\n\n${HELP}`);
      return;
    }
    offering = new CourseOffering({
      courseId: values.course,
      capacity: Number(values.capacity),
      prerequisites: splitCodes(values.prereqs),
    });
    // Read the whole file here so that any read error is reported as a bad option.
    if (values.script) input = Readable.from([await readFile(values.script)]);
  } catch (error) {
    console.error(`ERROR: ${error.message}\n${USAGE}`);
    process.exitCode = 2;
    return;
  }

  const interactive = input === process.stdin && process.stdin.isTTY;
  const lines = createInterface({ input, output: interactive ? process.stdout : undefined, prompt: '> ' });
  if (interactive) {
    console.log(HELP);
    lines.prompt();
  }
  for await (const rawLine of lines) {
    const line = rawLine.trim(); // trim() also removes a leading byte order mark
    if (line.toLowerCase() === 'exit') break;
    if (line && !line.startsWith('#')) {
      if (!interactive) console.log(`> ${line}`);
      console.log(execute(offering, line));
    }
    if (interactive) lines.prompt();
  }
  lines.close();
}

await main();
