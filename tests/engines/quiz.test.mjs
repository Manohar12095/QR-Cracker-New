import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildSession, buildDaily, generateEncodingIdentification, generateDecodeMessage, generateSelectKey, makeRng, finishSession, xpForAnswer, levelFor, nextStreak, unlockedAchievements, isCorrect } from '../../src/engines/quiz.js';
import { runCipher } from '../../src/engines/classical.js';
import { runEncoding, encodingById } from '../../src/engines/encodings.js';

const bank = JSON.parse(readFileSync(fileURLToPath(new URL('../../src/data/quiz.json', import.meta.url)), 'utf8'));
const PUZZLE_IDS = ['base64', 'base32', 'base16', 'binary', 'decimal', 'morse', 'url', 'html', 'unicode', 'octal'];
const lessons = JSON.parse(readFileSync(fileURLToPath(new URL('../../src/data/lessons.json', import.meta.url)), 'utf8'));

test('content: 19 lessons and 48 static questions, all well formed', () => {
  assert.equal(lessons.length, 19);
  assert.equal(bank.questions.length, 48);
  for (const q of bank.questions) {
    assert.equal(q.options.length, 4, q.question);
    assert.equal(new Set(q.options).size, 4, q.question);
    assert.ok(q.correct >= 0 && q.correct < 4, q.question);
    assert.ok(q.explanation.length > 10, q.question);
  }
});

test('the same seed gives the same daily challenge; a different date gives different questions', () => {
  const a = buildDaily(bank, '2026-12-01');
  const b = buildDaily(bank, '2026-12-01');
  const c = buildDaily(bank, '2026-12-02');
  assert.deepEqual(a.map((q) => q.question), b.map((q) => q.question));
  assert.notDeepEqual(a.map((q) => q.question), c.map((q) => q.question));
  assert.equal(a.length, 5);
});

test('sessions respect category, difficulty and count, and never repeat a question', () => {
  const s = buildSession({ bank, category: 'hashing', difficulty: 'beginner', count: 4, seed: 1 });
  assert.ok(s.length > 0);
  assert.ok(s.every((q) => q.category === 'hashing' && q.difficulty === 'beginner'));
  const all = buildSession({ bank, count: 12, seed: 7 });
  assert.equal(all.length, 12);
  assert.equal(new Set(all.map((q) => q.question)).size, all.length);
});

test('generated encoding puzzles: the marked answer really is the encoding that produced the text', () => {
  for (let seed = 1; seed <= 30; seed += 1) {
    const q = generateEncodingIdentification(makeRng(seed));
    const cipher = q.question.split('\n')[1];
    const right = q.options[q.correct];
    const id = PUZZLE_IDS.find((x) => encodingById(x).label === right);
    assert.ok(id, right);
    const back = runEncoding(id, cipher, true);
    assert.equal(back.ok, true, `${right}: ${back.error}`);
  }
});

test('generated decode puzzles: the marked word is what the message decodes to', () => {
  for (let seed = 1; seed <= 30; seed += 1) {
    const q = generateDecodeMessage(makeRng(seed));
    const label = q.question.match(/Decode this (.+?) message/)[1];
    const id = ['base64', 'base16', 'binary', 'morse'].find((x) => encodingById(x).label === label);
    const cipher = q.question.split('\n')[1];
    assert.equal(runEncoding(id, cipher, true).output, q.options[q.correct]);
  }
});

test('generated key puzzles: the marked shift really encrypts the word into the given text', () => {
  for (let seed = 1; seed <= 30; seed += 1) {
    const q = generateSelectKey(makeRng(seed));
    const [, plain, cipher] = q.question.match(/“(.+?)” into “(.+?)”/);
    const shift = Number(q.options[q.correct]);
    assert.equal(runCipher('caesar', plain, { shift }).output, cipher);
  }
});

test('scoring: correct answers, speed bonus, perfect-round bonus and daily bonus', () => {
  const q = { difficulty: 'advanced' };
  assert.equal(xpForAnswer(q, false, 3, true), 0);
  assert.equal(xpForAnswer(q, true, 20, false), 20);
  assert.ok(xpForAnswer(q, true, 0, true) > xpForAnswer(q, true, 15, true));
  const answers = [{ correct: true, xp: 10 }, { correct: true, xp: 10 }, { correct: true, xp: 10 }];
  const f = finishSession(answers, { daily: true });
  assert.equal(f.perfect, true);
  assert.equal(f.perfectBonus, 8);
  assert.equal(f.xp, 30 + 8 + 20);
  assert.equal(isCorrect({ correct: 2 }, 2), true);
});

test('levels grow with the 60·(n−1)² curve', () => {
  assert.equal(levelFor(0).level, 1);
  assert.equal(levelFor(60).level, 2);
  assert.equal(levelFor(239).level, 2);
  assert.equal(levelFor(240).level, 3);
});

test('streaks count consecutive days and reset after a gap', () => {
  let s = { last: null, current: 0, best: 0 };
  s = nextStreak(s, '2026-12-01');
  s = nextStreak(s, '2026-12-02');
  assert.equal(s.current, 2);
  s = nextStreak(s, '2026-12-02');
  assert.equal(s.current, 2);
  s = nextStreak(s, '2026-12-05');
  assert.equal(s.current, 1);
  assert.equal(s.best, 2);
});

test('achievements unlock from their conditions only', () => {
  const base = { quizzes: 0, perfectSessions: 0, bestStreak: 0, dailyDone: false, perfectTimed: false, categoriesAnswered: 0, categoryCount: 8, xp: 0, lessonsDone: 0, beginnerLessonCount: 6, beginnerLessonsDone: 0, totalLessons: 19 };
  assert.deepEqual(unlockedAchievements(base), []);
  const got = unlockedAchievements({ ...base, quizzes: 1, perfectSessions: 1, bestStreak: 3, categoriesAnswered: 8, lessonsDone: 19, beginnerLessonsDone: 6 });
  for (const code of ['first-quiz', 'perfect-score', 'streak-3', 'explorer', 'lesson-first', 'lessons-beginner', 'lessons-all']) assert.ok(got.includes(code), code);
  assert.ok(!got.includes('streak-7'));
});
