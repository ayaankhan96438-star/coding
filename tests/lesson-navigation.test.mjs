import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isLessonAccessible, isUnlocked } from '../public/access.js';

assert.equal(isLessonAccessible(0, 22), true, 'first lesson is accessible');
assert.equal(isLessonAccessible(6, 22), true, 'a later lesson is accessible without completing earlier lessons');
assert.equal(isLessonAccessible(21, 22), true, 'last lesson is accessible directly');
assert.equal(isLessonAccessible(22, 22), false, 'out-of-range lesson indexes are rejected');
assert.equal(isUnlocked({ free: true }), true, 'free questions remain accessible');
assert.equal(isUnlocked({ free: false }), false, 'Premium questions remain locked');

const app = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
const course = JSON.parse(readFileSync(new URL('../public/sql-course.json', import.meta.url), 'utf8'));
const archivedLessons = JSON.parse(readFileSync(new URL('../public/lessons.json', import.meta.url), 'utf8'));
const archivedFiltering = JSON.parse(readFileSync(new URL('../public/filtering-questions.json', import.meta.url), 'utf8'));
const expectedTitles = [
  'SELECT Statement',
  'WHERE Clause',
  'AND, OR, NOT Operators',
  'BETWEEN & IN',
  'Text Comparisons (=, !=, <>)',
  'LIKE Operator',
  'ORDER BY',
  'DISTINCT & LIMIT',
  'COUNT(), SUM(), AVG()',
  'MIN(), MAX()',
  'GROUP BY',
  'HAVING Clause',
  'UPDATE Statement',
  'DELETE Statement',
  'ALTER TABLE Statement',
  'INNER JOIN',
  'LEFT JOIN',
  'RIGHT JOIN',
  'FULL JOIN',
  'Subqueries',
  'Window Functions',
  'Common Table Expressions (CTE)',
]
assert.equal(course.length, 22, 'the visible SQL course contains exactly 22 lessons');
assert.deepEqual(course.map((lesson) => lesson.title), expectedTitles, 'the 22 lessons appear in the exact requested order');
assert.ok(course.every((lesson) => lesson.questions.length === 10), 'every lesson has ten questions');
assert.ok(course.every((lesson) => lesson.questions.filter((question) => question.free).length === 5), 'each lesson has five free questions');
assert.ok(course.every((lesson) => lesson.questions.filter((question) => !question.free).length === 5), 'each lesson has five Premium questions');
const activeQuestions = course.flatMap((lesson) => lesson.questions);
const activeIds = activeQuestions.map((question) => question.id);
assert.equal(activeQuestions.length, 220, 'course contains 220 questions in total');
assert.equal(new Set(activeIds).size, 220, 'all active question IDs are unique');
assert.ok(activeQuestions.every((question) => ['query', 'state'].includes(question.type)), 'all active questions have a supported question type');
assert.ok(activeQuestions.filter((question) => question.type === 'state').every((question) => question.verify && question.displayVerify), 'state questions include verification and display queries');

// Existing source banks are deliberately retained unchanged; only the active map selects from them.
assert.equal(archivedLessons.length, 10, 'the original 10x10 lessons source file is preserved');
assert.ok(archivedLessons.every((lesson) => lesson.questions.length === 10), 'all original 100 source questions remain intact');
assert.equal(archivedFiltering.length, 24, 'the original filtering question bank is preserved');
assert.match(app, /sql-course\.json\?v=20261201-22-lessons-01/, 'practice loads the active 22-lesson course file');
assert.match(readFileSync(new URL('../public/professional.js', import.meta.url), 'utf8'), /sql-course\.json\?v=20261201-22-lessons-01/, 'Search and learner tools load the same active 22-lesson course');
assert.match(app, /SQL_TOPIC_GROUPS = \[\{ title: 'SQL Course · 22 Lessons', topics: SQL_TOPICS \}\]/, 'the lesson selector is a single flat list');
assert.match(app, /All 22 Lessons/, 'the redesigned lesson selector is labelled as one 22-lesson path');
assert.match(readFileSync(new URL('../legacy-pages/lessons.html', import.meta.url), 'utf8'), /22 lessons/, 'the lessons page displays the new course count');
assert.match(readFileSync(new URL('../legacy-pages/practice.html', import.meta.url), 'utf8'), /app\.js\?v=20261201-22-lessons-01/, 'practice loads the updated lesson interface');

// Keep the existing refresh-reset and question navigation behaviour intact.
assert.match(readFileSync(new URL('../public/account-bootstrap.js', import.meta.url), 'utf8'), /clearQuestionProgressOnReload/, 'a full browser refresh must clear all question states');
assert.match(readFileSync(new URL('../public/account-bootstrap.js', import.meta.url), 'utf8'), /QueryPathProgressResetOnReload = true/, 'account bootstrap reports whether the cloud/local reset completed');
assert.match(readFileSync(new URL('../public/account-core.js', import.meta.url), 'utf8'), /removeItem\(STORAGE_KEYS\.sharedSqlDraft\)/, 'refresh also clears the shared SQL editor draft');
assert.match(readFileSync(new URL('../public/account-core.js', import.meta.url), 'utf8'), /cloudWriteQueue = cloudWriteQueue\.then\(write, write\)/, 'cloud reset is queued after prior saves so stale progress cannot overwrite it');
assert.match(app, /const refreshedByBrowser = wasBrowserReload\(window\.performance\)[\s\S]{0,160}QueryPathWasBrowserRefresh/, 'refresh is detected by both app and account bootstrap');
assert.match(app, /localStorage\.setItem\(PROGRESS_KEY, '\{\}'\)/, 'practice app has a local fallback that clears solved/attempted state on refresh');
assert.match(app, /localStorage\.removeItem\(SHARED_QUERY_KEY\)/, 'refresh clears the saved SQL editor answer');
assert.match(app, /async function completeCorrectAnswer[\s\S]{0,420}await applyQueryPreview\(sql, queryPreviewVersion, questionId\)/, 'correct answer preview must finish before progress/auto-advance');
assert.match(app, /getFirstAvailableQuestion\(/, 'refresh should choose the first available question in the current topic');
assert.match(app, /getNextCourseTopic\(SQL_TOPICS, currentTopicSlug\)/, 'next topic navigation is independent of completion');
assert.match(app, /queryPreviewVisible = false;[\s\S]{0,180}renderSchemaViewer\(\);/, 'navigation restores selected question source tables');
assert.match(app, /The shared editor remains untouched/, 'navigation preserves the shared SQL editor text');
assert.doesNotMatch(app, /const retainedPreviewShown = retainedSql/, 'old SQL preview is not replayed into a newly selected topic');
assert.doesNotMatch(app, /Solve all \$\{getFreeTaskCount\(lesson\)\} free tasks before moving to the next lesson/, 'incomplete lesson does not block next-topic navigation');

console.log('Lesson navigation tests passed: 22-topic order, 220-question mapping, free/Premium split, archived source preservation, search integration and refresh/navigation behaviour.');
