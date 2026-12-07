import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CourseOffering } from '../src/course-offering.js';

/** Learners named in `unqualified` have no completed courses; the rest have CS101. */
function setup({ capacity = 2, learners = ['A', 'B', 'C', 'D', 'E'], unqualified = [], enroll = [] } = {}) {
  const offering = new CourseOffering({ courseId: 'CS201', capacity, prerequisites: ['CS101'] });
  for (const id of learners) offering.addLearner(id, unqualified.includes(id) ? [] : ['CS101']);
  for (const id of enroll) assert.equal(offering.enroll(id).ok, true);
  return offering;
}

function assertLists(offering, enrolled, waitlist) {
  const status = offering.status();
  assert.deepEqual(status.enrolled, enrolled);
  assert.deepEqual(status.waitlist, waitlist);
}

function assertRejected(offering, action, code) {
  const before = offering.status();
  const result = action();
  assert.equal(result.ok, false);
  assert.equal(result.code, code);
  assert.ok(result.message.length > 0);
  assert.equal(result.promoted, null);
  assert.deepEqual(offering.status(), before);
}

test('fills seats up to capacity, then waitlists in arrival order', () => {
  const offering = setup();
  assert.deepEqual(['A', 'B', 'C', 'D'].map((id) => offering.enroll(id).code),
    ['ENROLLED', 'ENROLLED', 'WAITLISTED', 'WAITLISTED']);
  assertLists(offering, ['A', 'B'], ['C', 'D']);
});

test('rejects a second enrollment by an enrolled or waitlisted learner', () => {
  const offering = setup({ capacity: 1, enroll: ['A', 'B'] });
  assertRejected(offering, () => offering.enroll('A'), 'ALREADY_ENROLLED');
  assertRejected(offering, () => offering.enroll(' A '), 'ALREADY_ENROLLED');
  assertRejected(offering, () => offering.enroll('B'), 'ALREADY_WAITLISTED');
});

test('rejects an ineligible learner when a seat is open and names what is missing', () => {
  const offering = new CourseOffering({ courseId: 'CS201', capacity: 1, prerequisites: ['CS101', 'MATH101'] });
  offering.addLearner('A', ['CS101']);
  assertRejected(offering, () => offering.enroll('A'), 'PREREQUISITES_NOT_MET');
  assert.match(offering.enroll('A').message, /completed: MATH101\.$/);
});

test('a drop promotes the first waiting learner', () => {
  const offering = setup({ enroll: ['A', 'B', 'C', 'D'] });
  const result = offering.drop('A');
  assert.equal(result.code, 'DROPPED');
  assert.equal(result.promoted, 'C');
  assertLists(offering, ['B', 'C'], ['D']);
});

test('promotion skips ineligible learners, who keep their place', () => {
  const offering = setup({ capacity: 1, unqualified: ['B', 'C'], enroll: ['A', 'B', 'C', 'D', 'E'] });
  assert.equal(offering.drop('A').promoted, 'D');
  assertLists(offering, ['D'], ['B', 'C', 'E']);
});

test('when a promoted learner drops, the next eligible learner is promoted', () => {
  const offering = setup({ capacity: 1, unqualified: ['C'], enroll: ['A', 'B', 'C', 'D'] });
  assert.equal(offering.drop('A').promoted, 'B');
  assert.equal(offering.drop('B').promoted, 'D');
  assertLists(offering, ['D'], ['C']);
});

test('a seat stays open when nobody waiting is eligible, and an eligible newcomer may take it', () => {
  const offering = setup({ capacity: 1, unqualified: ['B'], enroll: ['A', 'B'] });
  assert.equal(offering.drop('A').promoted, null);
  assert.equal(offering.status().seatsAvailable, 1);
  assert.equal(offering.enroll('C').code, 'ENROLLED');
  assertLists(offering, ['C'], ['B']);
});

test('a waiting learner who qualifies takes an open seat immediately', () => {
  const offering = setup({ capacity: 1, unqualified: ['B'], enroll: ['A', 'B'] });
  offering.drop('A');
  assert.equal(offering.completeCourse('B', 'MATH101').promoted, null);
  assert.equal(offering.completeCourse('B', 'CS101').promoted, 'B');
  assertLists(offering, ['B'], []);
});

test('qualifying while the course is full keeps the original place in line', () => {
  const offering = setup({ capacity: 1, unqualified: ['B'], enroll: ['A', 'B', 'C'] });
  assert.equal(offering.completeCourse('B', 'CS101').promoted, null);
  assertLists(offering, ['A'], ['B', 'C']);
  assert.equal(offering.drop('A').promoted, 'B');
});

test('leaving the waitlist promotes nobody and preserves order', () => {
  const offering = setup({ capacity: 1, enroll: ['A', 'B', 'C', 'D'] });
  const result = offering.drop('C');
  assert.equal(result.code, 'LEFT_WAITLIST');
  assert.equal(result.promoted, null);
  assertLists(offering, ['A'], ['B', 'D']);
});

test('a duplicate drop is rejected and does not promote a second learner', () => {
  const offering = setup({ capacity: 1, enroll: ['A', 'B', 'C', 'D'] });
  offering.drop('A');
  assertRejected(offering, () => offering.drop('A'), 'ALREADY_DROPPED');
  offering.drop('C');
  assertRejected(offering, () => offering.drop('C'), 'ALREADY_DROPPED');
  assertLists(offering, ['B'], ['D']);
});

test('dropping without ever registering has its own response', () => {
  const offering = setup({ enroll: ['A'] });
  assertRejected(offering, () => offering.drop('B'), 'NOT_REGISTERED');
});

test('a learner who dropped may enroll again at the back of the line', () => {
  const offering = setup({ capacity: 1, enroll: ['A', 'B', 'C'] });
  offering.drop('A');
  assert.equal(offering.enroll('A').code, 'WAITLISTED');
  assertLists(offering, ['B'], ['C', 'A']);
});

test('unknown and malformed learners are rejected by every operation', () => {
  const offering = setup({ capacity: 1, enroll: ['A', 'B'] });
  const operations = [(id) => offering.enroll(id), (id) => offering.drop(id), (id) => offering.completeCourse(id, 'CS101')];
  for (const operation of operations) {
    assertRejected(offering, () => operation('GHOST'), 'LEARNER_NOT_FOUND');
    for (const id of ['', '  ', 'A B', null, undefined, 42]) {
      assertRejected(offering, () => operation(id), 'INVALID_LEARNER_ID');
    }
  }
});

test('adding a learner twice or with bad data does not change their record', () => {
  const offering = setup({ unqualified: ['A'] });
  assertRejected(offering, () => offering.addLearner('A', ['CS101']), 'LEARNER_EXISTS');
  assertRejected(offering, () => offering.enroll('A'), 'PREREQUISITES_NOT_MET');
  assertRejected(offering, () => offering.addLearner('', []), 'INVALID_LEARNER_ID');
  assertRejected(offering, () => offering.addLearner('Z', ['']), 'INVALID_COURSE');
  assertRejected(offering, () => offering.enroll('Z'), 'LEARNER_NOT_FOUND');
  assertRejected(offering, () => offering.completeCourse('A', ''), 'INVALID_COURSE');
});

test('rejects an invalid offering configuration', () => {
  for (const capacity of [0, -1, 1.5, NaN, '2', undefined]) {
    assert.throws(() => new CourseOffering({ courseId: 'CS201', capacity }), RangeError);
  }
  assert.throws(() => new CourseOffering({ courseId: ' ', capacity: 1 }), TypeError);
  assert.throws(() => new CourseOffering({ courseId: 'CS201', capacity: 1, prerequisites: [''] }), TypeError);
});

test('status returns a copy', () => {
  const offering = setup({ enroll: ['A'] });
  offering.status().enrolled.push('B');
  assertLists(offering, ['A'], []);
});

test('promotion requires every prerequisite, not just some of them', () => {
  const offering = new CourseOffering({ courseId: 'CS201', capacity: 1, prerequisites: ['CS101', 'MATH101'] });
  offering.addLearner('A', ['CS101', 'MATH101']);
  offering.addLearner('B', ['CS101']);
  offering.addLearner('C', ['CS101', 'MATH101']);
  for (const id of ['A', 'B', 'C']) offering.enroll(id);
  assert.equal(offering.drop('A').promoted, 'C');
  assertLists(offering, ['C'], ['B']);
});

test('a promoted learner is enrolled only, and a second request is rejected as enrolled', () => {
  const offering = setup({ capacity: 1, enroll: ['A', 'B'] });
  offering.drop('A');
  assertLists(offering, ['B'], []);
  assertRejected(offering, () => offering.enroll('B'), 'ALREADY_ENROLLED');
});

test('a waiting learner who asks again while a seat is open is still a duplicate', () => {
  const offering = setup({ capacity: 1, unqualified: ['B'], enroll: ['A', 'B'] });
  offering.drop('A');
  assertRejected(offering, () => offering.enroll('B'), 'ALREADY_WAITLISTED');
});

test('a learner can enroll, drop and enroll again with correct responses each time', () => {
  const offering = setup({ capacity: 1 });
  for (let cycle = 0; cycle < 2; cycle++) {
    assert.equal(offering.enroll('A').code, 'ENROLLED');
    assertRejected(offering, () => offering.enroll('A'), 'ALREADY_ENROLLED');
    assert.equal(offering.drop('A').code, 'DROPPED');
    assertRejected(offering, () => offering.drop('A'), 'ALREADY_DROPPED');
  }
  assertLists(offering, [], []);
});

test('a learner who leaves the waitlist and rejoins loses their old place', () => {
  const offering = setup({ capacity: 1, enroll: ['A', 'B', 'C'] });
  for (let cycle = 0; cycle < 2; cycle++) {
    assert.equal(offering.drop('B').code, 'LEFT_WAITLIST');
    assert.equal(offering.enroll('B').code, 'WAITLISTED');
    assertLists(offering, ['A'], ['C', 'B']);
  }
  assert.equal(offering.drop('A').promoted, 'C');
});

// The drop history is not part of status(), so it is checked through later drops.
test('a rejected enrollment does not change how a later drop is answered', () => {
  const offering = setup({ capacity: 1, unqualified: ['B', 'C'], enroll: ['A', 'B'] });
  offering.drop('B');
  offering.drop('A');
  assertRejected(offering, () => offering.enroll('B'), 'PREREQUISITES_NOT_MET');
  assertRejected(offering, () => offering.drop('B'), 'ALREADY_DROPPED');
  assertRejected(offering, () => offering.enroll('C'), 'PREREQUISITES_NOT_MET');
  assertRejected(offering, () => offering.drop('C'), 'NOT_REGISTERED');
});

test('a rejected course completion does not make the learner eligible', () => {
  const offering = setup({ unqualified: ['A'] });
  for (const course of ['', 'CS101,MATH101', null, undefined]) {
    assertRejected(offering, () => offering.completeCourse('A', course), 'INVALID_COURSE');
  }
  assertRejected(offering, () => offering.enroll('A'), 'PREREQUISITES_NOT_MET');
});

test('learner ids are case-sensitive', () => {
  const offering = setup({ capacity: 1, learners: ['l1'], enroll: ['l1'] });
  assertRejected(offering, () => offering.enroll('L1'), 'LEARNER_NOT_FOUND');
  assertRejected(offering, () => offering.drop('L1'), 'LEARNER_NOT_FOUND');
  assert.equal(offering.addLearner('L1', ['CS101']).code, 'LEARNER_ADDED');
  assert.equal(offering.enroll('L1').code, 'WAITLISTED');
  assertLists(offering, ['l1'], ['L1']);
});

test('course codes ignore case and surrounding spaces', () => {
  const offering = setup({ unqualified: ['A'] });
  offering.completeCourse('A', ' cs101 ');
  assert.equal(offering.enroll('A').code, 'ENROLLED');
});

test('the waitlist response reports the position in line', () => {
  const offering = setup({ capacity: 1, enroll: ['A'] });
  assert.match(offering.enroll('B').message, /number 1 on the waitlist/);
  assert.match(offering.enroll('C').message, /number 2 on the waitlist/);
});

test('prerequisites and completed courses both default to none', () => {
  const open = new CourseOffering({ courseId: 'CS100', capacity: 1 });
  open.addLearner('A');
  assert.equal(open.enroll('A').code, 'ENROLLED');

  const restricted = setup({ learners: [] });
  restricted.addLearner('A');
  assertRejected(restricted, () => restricted.enroll('A'), 'PREREQUISITES_NOT_MET');
});

test('rejects ids containing commas and course lists that are not arrays', () => {
  const offering = setup({ learners: [] });
  assertRejected(offering, () => offering.addLearner('A,B'), 'INVALID_LEARNER_ID');
  for (const courses of ['CS101', null, {}]) {
    assertRejected(offering, () => offering.addLearner('A', courses), 'INVALID_COURSE');
  }
  assertRejected(offering, () => offering.enroll('A'), 'LEARNER_NOT_FOUND');
});

test('overlapping async callers cannot oversell a seat or promote twice for one drop', async () => {
  const offering = setup({ capacity: 1 });
  const request = async (action, id) => {
    await Promise.resolve();
    return offering[action](id);
  };
  const enrollments = await Promise.all(['A', 'A', 'B', 'C'].map((id) => request('enroll', id)));
  assert.deepEqual(enrollments.map((result) => result.code), ['ENROLLED', 'ALREADY_ENROLLED', 'WAITLISTED', 'WAITLISTED']);

  const drops = await Promise.all(['A', 'A'].map((id) => request('drop', id)));
  assert.deepEqual(drops.map((result) => result.promoted), ['B', null]);
  assertLists(offering, ['B'], ['C']);
});

test('random operations match a simple reference model', () => {
  let seed = 12345;
  const random = (n) => {
    seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
    return (seed >>> 16) % n;
  };

  for (let round = 0; round < 100; round++) {
    const capacity = 1 + random(4);
    const ids = Array.from({ length: 10 }, (_, i) => `L${i}`);
    const qualified = new Set(ids.filter(() => random(2) === 0));
    const offering = setup({ capacity, learners: ids, unqualified: ids.filter((id) => !qualified.has(id)) });
    let enrolled = [];
    let waitlist = [];

    for (let step = 0; step < 100; step++) {
      const id = ids[random(ids.length)];
      const action = random(20);
      if (action === 0) {
        offering.completeCourse(id, 'CS101');
        qualified.add(id);
      } else if (action < 11) {
        offering.enroll(id);
        if (!enrolled.includes(id) && !waitlist.includes(id)) {
          if (enrolled.length === capacity) waitlist.push(id);
          else if (qualified.has(id)) enrolled.push(id);
        }
      } else {
        offering.drop(id);
        enrolled = enrolled.filter((other) => other !== id);
        waitlist = waitlist.filter((other) => other !== id);
      }
      // The model fills every free seat with the earliest qualified waiter.
      while (enrolled.length < capacity) {
        const next = waitlist.find((other) => qualified.has(other));
        if (!next) break;
        waitlist = waitlist.filter((other) => other !== next);
        enrolled.push(next);
      }
      assertLists(offering, enrolled, waitlist);
    }
  }
});

test('a drop from a full course with an empty waitlist promotes nobody, and an eligible learner can enroll directly', () => {
  const offering = setup({ capacity: 2, enroll: ['A', 'B'] });
  assert.equal(offering.status().seatsAvailable, 0);
  assertLists(offering, ['A', 'B'], []);

  const result = offering.drop('A');
  assert.equal(result.ok, true);
  assert.equal(result.code, 'DROPPED');
  assert.equal(result.promoted, null);
  assert.equal(offering.status().seatsAvailable, 1);
  assertLists(offering, ['B'], []);

  assert.equal(offering.enroll('C').code, 'ENROLLED');
  assert.equal(offering.status().seatsAvailable, 0);
  assertLists(offering, ['B', 'C'], []);
});

test('a full course and its waitlist can drain completely, leaving no stale records', () => {
  const offering = setup({ capacity: 2, learners: ['A', 'B', 'C', 'D'] });
  const initial = offering.status();

  // The second pass reverses the order, so anything left from the first would show up.
  for (const [first, second, third, fourth] of [['A', 'B', 'C', 'D'], ['D', 'C', 'B', 'A']]) {
    assert.deepEqual([first, second, third, fourth].map((id) => offering.enroll(id).code),
      ['ENROLLED', 'ENROLLED', 'WAITLISTED', 'WAITLISTED']);
    assertLists(offering, [first, second], [third, fourth]);

    assert.equal(offering.drop(first).promoted, third);
    assert.equal(offering.drop(second).promoted, fourth);
    assertLists(offering, [third, fourth], []);

    for (const id of [third, fourth]) {
      const result = offering.drop(id);
      assert.equal(result.code, 'DROPPED');
      assert.equal(result.promoted, null);
    }
    assertLists(offering, [], []);
    assert.equal(offering.status().seatsAvailable, 2);
    assert.deepEqual(offering.status(), initial);
    for (const id of [first, second, third, fourth]) {
      assertRejected(offering, () => offering.drop(id), 'ALREADY_DROPPED');
    }
  }
});

test('learners who qualify while waiting are promoted by place in line, not by who qualified first', () => {
  const full = setup({ capacity: 1, unqualified: ['B', 'C'], enroll: ['A', 'B', 'C'] });
  assert.equal(full.completeCourse('C', 'CS101').promoted, null);
  assert.equal(full.completeCourse('B', 'CS101').promoted, null);
  assert.equal(full.drop('A').promoted, 'B');
  assert.equal(full.drop('B').promoted, 'C');

  // With a seat already free, B is skipped while ineligible but stays first in line.
  const open = setup({ capacity: 1, unqualified: ['B', 'C'], enroll: ['A', 'B', 'C'] });
  assert.equal(open.drop('A').promoted, null);
  assert.equal(open.completeCourse('C', 'CS101').promoted, 'C');
  assert.equal(open.enroll('D').code, 'WAITLISTED');
  assert.equal(open.completeCourse('B', 'CS101').promoted, null);
  assertLists(open, ['C'], ['B', 'D']);
  assert.equal(open.drop('C').promoted, 'B');
});
