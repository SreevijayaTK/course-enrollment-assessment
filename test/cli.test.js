import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

function run(args, input = '') {
  return spawnSync(process.execPath, ['src/cli.js', ...args], { cwd: root, input, encoding: 'utf8' });
}

test('runs piped commands and reports promotion and errors', () => {
  const { status, stdout } = run(['--capacity', '1', '--prereqs', 'CS101'], [
    'learner a CS101', 'learner b CS101', 'enroll a', 'enroll b', 'drop a', 'drop a', 'drop ghost', 'status', 'exit', 'drop b',
  ].join('\n'));
  assert.equal(status, 0);
  assert.match(stdout, /OK DROPPED: .*\r?\nPROMOTED: Learner b /);
  assert.match(stdout, /ERROR ALREADY_DROPPED/);
  assert.match(stdout, /ERROR LEARNER_NOT_FOUND/);
  assert.match(stdout, /1\/1 seats taken/);
  assert.doesNotMatch(stdout, /> drop b/); // nothing runs after exit
});

test('bad commands are reported without stopping the session', () => {
  const { status, stdout } = run([], 'fly a\nconstructor\nenroll\ndrop a b\nstatus\n');
  assert.equal(status, 0);
  assert.equal(stdout.match(/ERROR UNKNOWN_COMMAND/g).length, 2);
  assert.equal(stdout.match(/ERROR WRONG_ARGUMENTS/g).length, 2);
  assert.match(stdout, /0\/3 seats taken/);
});

test('accepts empty prerequisites, comments, blank lines, mixed-case commands and CRLF input', () => {
  const { status, stdout } = run(['--prereqs', ''], '# comment\r\n\r\nLEARNER a\r\nEnroll a\r\nstatus\r\n');
  assert.equal(status, 0);
  assert.match(stdout, /OK ENROLLED/);
  assert.match(stdout, /Prerequisites: \(none\)\r?\n {2}Enrolled: a\r?\n/);
  assert.doesNotMatch(stdout, /ERROR|comment/);
});

test('bad options exit with code 2 and a usage message', () => {
  for (const args of [['--capacity', '0'], ['--capacity', 'many'], ['--nope'], ['--script', 'missing.txt'], ['--script', 'src']]) {
    const { status, stderr } = run(args);
    assert.equal(status, 2, args.join(' '));
    assert.match(stderr, /Usage:/);
  }
});

test('the demo script ends with the late-qualifying learner promoted', () => {
  const { status, stdout } = run(['--capacity', '2', '--prereqs', 'CS101', '--script', 'demo.txt']);
  assert.equal(status, 0);
  assert.match(stdout, /Enrolled: eli, cho\r?\n {2}Waitlist: \(none\)\s*$/);
});
