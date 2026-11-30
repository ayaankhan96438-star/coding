import assert from 'node:assert/strict';
import {
  getFirstAvailableQuestion,
  getNextCourseTopic,
  getNextUnsolvedQuestion,
  getNextUnsolvedQuestionAfter,
  getSharedEditorDraft,
  hasSqlQueryText,
  normalizeSharedEditorDraft
} from '../public/sql-practice-flow.mjs';

assert.equal(hasSqlQueryText('SELECT * FROM school'), true, 'a query without a semicolon can be submitted');
assert.equal(hasSqlQueryText('SELECT * FROM school;'), true, 'a query with a semicolon can also be submitted');
assert.equal(hasSqlQueryText('SELECT *\nFROM school;\n  '), true, 'trailing whitespace is okay');
assert.equal(hasSqlQueryText('SELECT * FROM school -- trailing comment'), true, 'a trailing SQL comment does not require a semicolon');
assert.equal(hasSqlQueryText(''), false);

const questions = [1, 2, 3, 4, 5].map((number) => ({ id: `q${number}` }));
assert.equal(getFirstAvailableQuestion(questions, () => true).id, 'q1', 'refresh starts at the first accessible question even when already solved');
assert.equal(getFirstAvailableQuestion(questions, (question) => question.id !== 'q1').id, 'q2', 'refresh skips inaccessible premium questions');
const solved = new Set(['q1', 'q3', 'q5']);
const nextAfterSolvingOutOfOrder = getNextUnsolvedQuestion(
  questions,
  () => true,
  (id) => solved.has(id) ? 'solved' : 'not started'
);
assert.equal(nextAfterSolvingOutOfOrder.id, 'q2', 'the next question is the lowest-numbered unanswered question');
solved.add('q2');
const nextAfterQ2 = getNextUnsolvedQuestion(
  questions,
  () => true,
  (id) => solved.has(id) ? 'solved' : 'not started'
);
assert.equal(nextAfterQ2.id, 'q4', 'after solving q2, the app skips already-solved q3 and opens q4');
solved.add('q4');
assert.equal(getNextUnsolvedQuestion(questions, () => true, (id) => solved.has(id) ? 'solved' : 'not started'), null);

// Auto-advance must continue across topic/lesson boundaries and skip already-solved or Premium questions.
const courseQuestions = [
  { id: 'lesson1-q1', free: true },
  { id: 'lesson1-q2', free: true },
  { id: 'lesson1-q3', free: false },
  { id: 'lesson2-q1', free: true },
  { id: 'lesson2-q2', free: true },
  { id: 'lesson3-q1', free: true }
];
const courseSolved = new Set(['lesson1-q1', 'lesson1-q3', 'lesson2-q1']);
assert.equal(
  getNextUnsolvedQuestionAfter(courseQuestions, 'lesson1-q2', (q) => q.free, (id) => courseSolved.has(id) ? 'solved' : 'not started').id,
  'lesson2-q2',
  'solving the last free question in a topic continues to the next unanswered free question across lessons'
);
courseSolved.add('lesson2-q2');
assert.equal(
  getNextUnsolvedQuestionAfter(courseQuestions, 'lesson2-q2', (q) => q.free, (id) => courseSolved.has(id) ? 'solved' : 'not started').id,
  'lesson3-q1',
  'advance continues across lesson boundaries and skips Premium questions'
);
const wrapSolved = new Set(['lesson1-q1', 'lesson1-q2', 'lesson2-q1', 'lesson2-q2', 'lesson3-q1']);
assert.equal(
  getNextUnsolvedQuestionAfter(courseQuestions, 'lesson3-q1', (q) => q.free, (id) => wrapSolved.has(id) ? 'solved' : 'not started'),
  null,
  'returns null only after every accessible free course question is solved'
);

const courseTopics = [{ slug: 'select' }, { slug: 'where' }, { slug: 'like' }, { slug: 'order' }];
assert.equal(getNextCourseTopic(courseTopics, 'where').slug, 'like', 'Continue works even when the current topic is not complete');
assert.equal(getNextCourseTopic(courseTopics, 'order'), null, 'the final topic has no next topic');
assert.equal(getNextCourseTopic(courseTopics, 'unknown'), null, 'unknown topic does not produce an invalid destination');

// One shared editor: navigating from Q1 to Q2 must not swap/clear its text.
const q1Answer = 'SELECT student FROM school;';
const afterQuestionNavigation = normalizeSharedEditorDraft(q1Answer);
assert.equal(afterQuestionNavigation, q1Answer, 'the shared textarea keeps Q1 text after auto-advance to Q2');
assert.equal(getSharedEditorDraft(afterQuestionNavigation, {}, 'q2'), q1Answer, 'Q2 opens with the exact same shared editor content');
// Only the learner's explicit edit/deletion changes the shared editor.
const manuallyCleared = normalizeSharedEditorDraft('');
assert.equal(getSharedEditorDraft(manuallyCleared, {}, 'q2'), '', 'manual deletion remains blank for Q2');
const q2Answer = normalizeSharedEditorDraft('SELECT teacher FROM school;');
assert.equal(getSharedEditorDraft(q2Answer, {}, 'q3'), q2Answer, 'typed Q2 text remains as the same shared editor when Q3 opens');

// Existing users migrate their currently selected task draft only once.
assert.equal(getSharedEditorDraft(null, { q1: q1Answer, q2: 'SELECT teacher FROM school;' }, 'q1'), q1Answer);
assert.equal(getSharedEditorDraft(null, {}, 'q1', 'SELECT * FROM school;'), 'SELECT * FROM school;');
assert.equal(getSharedEditorDraft('', { q1: q1Answer }, 'q1'), '', 'an explicitly saved empty shared editor wins over legacy drafts');

console.log('SQL practice flow tests passed: optional semicolon, ordered auto-advance and one shared editor that never auto-clears/swaps answers.');
