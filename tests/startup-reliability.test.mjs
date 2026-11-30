import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
const accountCore = readFileSync(new URL('../public/account-core.js', import.meta.url), 'utf8');
const accountBootstrap = readFileSync(new URL('../public/account-bootstrap.js', import.meta.url), 'utf8');
const practiceHtml = readFileSync(new URL('../legacy-pages/practice.html', import.meta.url), 'utf8');
const homeHtml = readFileSync(new URL('../legacy-pages/index.html', import.meta.url), 'utf8');
const lessonsHtml = readFileSync(new URL('../legacy-pages/lessons.html', import.meta.url), 'utf8');

assert.match(app, /function renderInteractiveTutorial\(\)[\s\S]*?SQL_TOPICS\.map\(/, 'All Lessons menu is rendered from the active topic list');
assert.match(app, /Home, Lessons, and Practice all expose the same All Lessons menu\.[\s\S]{0,80}renderInteractiveTutorial\(\);/, 'the menu is populated after course data loads on every page');
assert.match(app, /if \(document\.body\.dataset\.page === 'practice'\) \{\s*openLesson\(topic\.lessonIndex, true, null, topic\.slug\);\s*\} else \{[\s\S]{0,220}window\.location\.href = `practice\.html\?lesson=/, 'menu choices navigate to practice from catalogue pages and stay in-page from practice');
assert.doesNotMatch(app, /textarea id="query"[^>]*disabled/, 'the generated SQL editor is not disabled during startup');
assert.match(practiceHtml, /textarea id="query"[^>]*placeholder="Write your SQL query here…"\s*>/, 'the static practice editor is immediately writable');
assert.doesNotMatch(practiceHtml, /id="reset-current-task-button" disabled/, 'the reset action is not blocked during SQL engine startup');
assert.match(app, /if \(textarea\) textarea\.disabled = false;[\s\S]{0,100}if \(resetButton\) resetButton\.disabled = false;/, 'editor and reset remain available while SQL.js loads');
assert.match(app, /if \(!textarea \|\| textarea\.disabled \|\| !db \|\| !question/, 'auto-check waits until the SQL database is ready');
assert.match(app, /if \(!db\) queryEditedWhileEngineLoading = true;/, 'typing during SQL startup is remembered');
assert.match(app, /if \(queryEditedWhileEngineLoading\)[\s\S]{0,140}scheduleQueryPreview\(\);[\s\S]{0,80}scheduleAutoCheck\(\);/, 'queries typed during startup are previewed and checked when SQL.js becomes ready');
assert.match(app, /const nextState = clearAllCourseProgress\(\);/, 'reset clears all course question states');
const resetBlock = app.slice(app.indexOf('async function resetAllCourseProgress()'), app.indexOf('function refreshFinishLessonButton()'));
assert.match(resetBlock, /const refreshPromise = openLesson\(/, 'reset refreshes the active lesson');
assert.match(resetBlock, /All SQL questions across all 21 lessons have been reset/, 'reset reports the full-course reset immediately');
assert.match(resetBlock, /void refreshPromise\.catch/, 'reset does not wait for SQL engine initialization to finish');
assert.match(resetBlock, /void Promise\.resolve\(window\.QueryPathAccount\?\.saveAccountState\?\.\(\)\)/, 'cloud reset sync runs in the background');
assert.match(app, /Delegate Reset so replacing the lesson workspace never drops its handler/, 'Reset uses stable document-level event delegation');
assert.doesNotMatch(resetBlock, /await window\.QueryPathAccount\?\.saveAccountState/, 'reset does not wait for cloud sync');
assert.match(accountCore, /FIREBASE_MODULE_TIMEOUT_MS/);
assert.match(accountCore, /FIREBASE_AUTH_TIMEOUT_MS/);
assert.match(accountCore, /Firebase services took too long to load\. CodeBolt will continue in local mode\./, 'Firebase CDN stalls fall back to local mode');
assert.match(accountBootstrap, /account-core\.js\?v=20261130-startup-recovery-02/, 'the bounded account startup module is cache-busted');
assert.match(accountCore, /FIREBASE_DATA_TIMEOUT_MS = 3000/, 'Firestore hydration has a finite timeout');
const hydrationBlock = accountCore.slice(accountCore.indexOf('async function hydrateUserData'), accountCore.indexOf('export async function initializeAccount'));
assert.match(hydrationBlock, /withTimeout\([\s\S]{0,100}readCloudSnapshot\(uid\)/, 'Firestore reads cannot block course startup forever');
assert.match(hydrationBlock, /withTimeout\([\s\S]{0,120}writeCloudSnapshot\(uid, snapshot\)/, 'first account writes cannot block course startup forever');
const reloadBlock = accountCore.slice(accountCore.indexOf('export async function clearQuestionProgressOnReload'), accountCore.indexOf('export async function saveAccountState'));
assert.doesNotMatch(reloadBlock, /await cloudWriteQueue/, 'refresh reset never waits for Firestore');
assert.match(reloadBlock, /void cloudWriteQueue\.catch/, 'refresh cloud sync runs in the background');
assert.doesNotMatch(homeHtml, /textarea id="query"[^>]*disabled/, 'the root practice editor is immediately writable');
assert.doesNotMatch(homeHtml, /id="reset-current-task-button" disabled/, 'the root reset control is immediately available');
assert.doesNotMatch(homeHtml, /<p class="table-caption">Table: school<\/p>/, 'the root table preview has no duplicate caption');
for (const [name, html] of [['Home', homeHtml], ['Lessons', lessonsHtml]]) {
  assert.match(html, /id="interactive-topics"/, `${name} page includes the shared lesson menu mount`);
  assert.match(html, /app\.js\?v=20261130-startup-recovery-01/, `${name} page loads the fixed app code`);
}
console.log('Startup reliability tests passed: All Lessons routing, startup menu population, writable SQL editor, non-blocking reset, and bounded Firebase startup.');
