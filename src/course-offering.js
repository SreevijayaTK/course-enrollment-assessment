/**
 * One course offering: its seats, prerequisites and FIFO waitlist.
 *
 * Invariants that hold after every public call:
 *   1. enrolled.size <= capacity
 *   2. a learner is in at most one of enrolled / waitlist
 *   3. if a seat is free, nobody on the waitlist is eligible for it
 *
 * Every method is synchronous, so calls cannot interleave within a Node process.
 * Business failures are returned as { ok: false, code, message } and change nothing.
 */
export class CourseOffering {
  #courseId;
  #capacity;
  #prerequisites;
  #learners = new Map(); // learner id -> Set of completed course codes
  // Sets iterate in insertion order and delete in O(1), so a Set is a FIFO
  // queue that also supports leaving from the middle.
  #enrolled = new Set();
  #waitlist = new Set();
  #dropped = new Set(); // lets a repeated drop be told apart from "never registered"

  constructor({ courseId, capacity, prerequisites = [] }) {
    this.#courseId = normalizeCourse(courseId);
    if (!this.#courseId) throw new TypeError('courseId must be a non-empty string without spaces or commas');
    if (!Number.isSafeInteger(capacity) || capacity < 1) {
      throw new RangeError('capacity must be a positive whole number');
    }
    this.#capacity = capacity;
    const codes = normalizeAll(prerequisites);
    if (!codes) throw new TypeError('prerequisites must be an array of course codes');
    this.#prerequisites = codes;
  }

  /** Registers a known learner and the courses they have already completed. */
  addLearner(learnerId, completedCourses = []) {
    const id = cleanText(learnerId);
    if (!id) return invalidLearnerId();
    const completed = normalizeAll(completedCourses);
    if (!completed) return invalidCourse();
    if (this.#learners.has(id)) return failure('LEARNER_EXISTS', `Learner ${id} already exists.`);

    this.#learners.set(id, completed);
    return success('LEARNER_ADDED', `Learner ${id} added.`);
  }

  /** Records a completed course, which can make a waitlisted learner eligible. */
  completeCourse(learnerId, courseCode) {
    const { id, error } = this.#findLearner(learnerId);
    if (error) return error;
    const code = normalizeCourse(courseCode);
    if (!code) return invalidCourse();

    this.#learners.get(id).add(code);
    return success('COURSE_COMPLETED', `Learner ${id} has completed ${code}.`, this.#promoteNext());
  }

  enroll(learnerId) {
    const { id, error } = this.#findLearner(learnerId);
    if (error) return error;
    if (this.#enrolled.has(id)) {
      return failure('ALREADY_ENROLLED', `Learner ${id} is already enrolled in ${this.#courseId}.`);
    }
    if (this.#waitlist.has(id)) {
      return failure('ALREADY_WAITLISTED', `Learner ${id} is already on the waitlist for ${this.#courseId}.`);
    }

    if (this.#enrolled.size >= this.#capacity) {
      // Eligibility is decided at promotion time, so anyone known may wait.
      this.#waitlist.add(id);
      this.#dropped.delete(id);
      return success('WAITLISTED', `${this.#courseId} is full. Learner ${id} is number ${this.#waitlist.size} on the waitlist.`);
    }

    const missing = this.#missingPrerequisites(id);
    if (missing.length > 0) {
      return failure('PREREQUISITES_NOT_MET', `Learner ${id} has not completed: ${missing.join(', ')}.`);
    }
    // Invariant 3 means this cannot overtake an eligible waiting learner.
    this.#enrolled.add(id);
    this.#dropped.delete(id);
    return success('ENROLLED', `Learner ${id} is enrolled in ${this.#courseId}.`);
  }

  /** Gives up a seat (promoting the next eligible learner) or a waitlist place. */
  drop(learnerId) {
    const { id, error } = this.#findLearner(learnerId);
    if (error) return error;

    if (this.#enrolled.delete(id)) {
      this.#dropped.add(id);
      return success('DROPPED', `Learner ${id} dropped ${this.#courseId}.`, this.#promoteNext());
    }
    if (this.#waitlist.delete(id)) {
      this.#dropped.add(id);
      return success('LEFT_WAITLIST', `Learner ${id} left the waitlist for ${this.#courseId}.`);
    }
    if (this.#dropped.has(id)) {
      return failure('ALREADY_DROPPED', `Learner ${id} has already dropped ${this.#courseId}.`);
    }
    return failure('NOT_REGISTERED', `Learner ${id} is not enrolled in or waiting for ${this.#courseId}.`);
  }

  /** A copy of the current state; changing it does not affect the offering. */
  status() {
    return {
      courseId: this.#courseId,
      capacity: this.#capacity,
      prerequisites: [...this.#prerequisites],
      seatsAvailable: this.#capacity - this.#enrolled.size,
      enrolled: [...this.#enrolled],
      waitlist: [...this.#waitlist],
    };
  }

  /**
   * Moves the earliest eligible waiting learner into a free seat. Ineligible
   * learners are skipped but keep their place. One promotion is enough, because
   * each operation frees one seat or makes one learner eligible, never both.
   */
  #promoteNext() {
    if (this.#enrolled.size >= this.#capacity) return null;
    for (const id of this.#waitlist) {
      if (this.#missingPrerequisites(id).length === 0) {
        this.#waitlist.delete(id);
        this.#enrolled.add(id);
        return id;
      }
    }
    return null;
  }

  #missingPrerequisites(id) {
    const completed = this.#learners.get(id);
    return [...this.#prerequisites].filter((code) => !completed.has(code));
  }

  #findLearner(learnerId) {
    const id = cleanText(learnerId);
    if (!id) return { error: invalidLearnerId() };
    if (!this.#learners.has(id)) {
      return { error: failure('LEARNER_NOT_FOUND', `Learner ${id} does not exist.`) };
    }
    return { id };
  }
}

/** Trims the text, or returns null if it is unusable. Learner ids keep their case, so "l1" and "L1" differ. */
function cleanText(value) {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  return text === '' || /[\s,]/.test(text) ? null : text;
}

/** Course codes ignore case, so "cs101" and "CS101" are the same course. */
function normalizeCourse(value) {
  return cleanText(value)?.toUpperCase() ?? null;
}

function normalizeAll(values) {
  if (!Array.isArray(values)) return null;
  const codes = values.map(normalizeCourse);
  return codes.includes(null) ? null : new Set(codes);
}

function success(code, message, promoted = null) {
  return { ok: true, code, message, promoted };
}

function failure(code, message) {
  return { ok: false, code, message, promoted: null };
}

function invalidLearnerId() {
  return failure('INVALID_LEARNER_ID', 'Learner id must be non-empty text without spaces or commas.');
}

function invalidCourse() {
  return failure('INVALID_COURSE', 'Course codes must be non-empty text without spaces or commas.');
}
