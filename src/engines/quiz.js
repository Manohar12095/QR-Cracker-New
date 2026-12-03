/* Quiz engine: static questions, generated puzzles, the daily challenge, scoring, XP, levels, streaks and achievements. Runs on the device. */
import { encodingById, runEncoding } from './encodings.js';
import { runCipher } from './classical.js';
import { randomInt } from './common.js';

export const DIFFICULTY_MULTIPLIER = { beginner: 1, intermediate: 1.5, advanced: 2, expert: 3 };
export const TIME_LIMIT_SECONDS = 20;
export const DAILY_COUNT = 5;

const PLAIN_POOL = ['Hello, World!', 'Attack at dawn', 'Meet me at noon', 'Secret plan 42', 'Keep this safe', 'Open the gate', 'Cats like tuna', 'Trust no one'];
const WORD_POOL = ['SHADOW', 'PRISM', 'ORBIT', 'LANTERN', 'GLACIER', 'VECTOR', 'HARBOR', 'ECHO', 'SIGNAL', 'NEBULA'];
const ENCODING_PUZZLES = ['base64', 'base32', 'base16', 'binary', 'decimal', 'morse', 'url', 'html', 'unicode', 'octal'];
const DECODE_PUZZLES = ['base64', 'base16', 'binary', 'morse'];
const GENERATOR_DIFFICULTY = { 'encoding-identification': 'beginner', 'decode-message': 'intermediate', 'select-key': 'advanced' };

/** FNV-1a: turns any text into a 32-bit seed. */
export function hashSeed(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** Deterministic generator (mulberry32) when a seed is given; cryptographically random otherwise. */
export function makeRng(seed = null) {
  if (seed === null || seed === undefined) return () => randomInt(2 ** 30) / 2 ** 30;
  let a = hashSeed(String(seed));
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];

function shuffleWith(rng, arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function generateEncodingIdentification(rng) {
  const id = pick(rng, ENCODING_PUZZLES);
  const plain = pick(rng, PLAIN_POOL);
  const cipher = runEncoding(id, plain, false).output;
  const distractors = shuffleWith(rng, ENCODING_PUZZLES.filter((x) => x !== id)).slice(0, 3);
  const enc = encodingById(id);
  const options = shuffleWith(rng, [id, ...distractors]).map((x) => encodingById(x).label);
  return {
    category: 'encoding-identification', difficulty: 'beginner',
    question: `Which encoding produced this text?\n${cipher}`,
    options, correct: options.indexOf(enc.label), explanation: `${enc.label}: ${enc.description}`,
  };
}

export function generateDecodeMessage(rng) {
  const word = pick(rng, WORD_POOL);
  const id = pick(rng, DECODE_PUZZLES);
  const cipher = runEncoding(id, word, false).output;
  const distractors = shuffleWith(rng, WORD_POOL.filter((w) => w !== word)).slice(0, 3);
  const options = shuffleWith(rng, [word, ...distractors]);
  return {
    category: 'decode-message', difficulty: 'intermediate',
    question: `Decode this ${encodingById(id).label} message:\n${cipher}`,
    options, correct: options.indexOf(word),
    explanation: `The message decodes to “${word}”. ${encodingById(id).label} is reversible, so no key is needed.`,
  };
}

export function generateSelectKey(rng) {
  const plain = pick(rng, WORD_POOL);
  const shift = 1 + Math.floor(rng() * 25);
  const cipher = runCipher('caesar', plain, { shift }, false).output;
  const shifts = new Set([shift]);
  while (shifts.size < 4) shifts.add(1 + Math.floor(rng() * 25));
  const options = shuffleWith(rng, [...shifts]);
  const correct = options.indexOf(shift);
  return {
    category: 'select-key', difficulty: 'advanced',
    question: `Caesar encryption turned “${plain}” into “${cipher}”. Which shift was used?`,
    options: options.map(String), correct,
    explanation: `Moving each letter forward by ${shift} places turns “${plain}” into “${cipher}”.`,
  };
}

export const GENERATORS = {
  'encoding-identification': generateEncodingIdentification,
  'decode-message': generateDecodeMessage,
  'select-key': generateSelectKey,
};

function presentQuestion(q, rng) {
  const order = shuffleWith(rng, q.options.map((_, i) => i));
  return {
    id: hashSeed(q.question + order.join(',')).toString(36),
    category: q.category, difficulty: q.difficulty, question: q.question,
    options: order.map((i) => q.options[i]), correct: order.indexOf(q.correct), explanation: q.explanation,
  };
}

/**
 * Build a quiz session from the question bank. Same seed gives the same questions and order.
 * bank = { questions: [...] } as stored in src/data/quiz.json.
 */
export function buildSession({ bank, category = 'all', difficulty = 'all', count = 10, seed = null }) {
  const rng = makeRng(seed);
  const pool = bank.questions.filter((q) => (category === 'all' || q.category === category) && (difficulty === 'all' || q.difficulty === difficulty));
  const generatorKeys = category === 'all' ? Object.keys(GENERATORS) : GENERATORS[category] ? [category] : [];
  const usable = generatorKeys.filter((k) => difficulty === 'all' || GENERATOR_DIFFICULTY[k] === difficulty);
  const staticPool = shuffleWith(rng, pool);
  const chosen = [];
  const seen = new Set();
  let guard = 0;
  while (chosen.length < count && guard < count * 50) {
    guard += 1;
    const useGenerated = usable.length > 0 && (staticPool.length === 0 || rng() < 0.4);
    let q = null;
    if (useGenerated) q = GENERATORS[pick(rng, usable)](rng);
    else if (staticPool.length) q = staticPool[chosen.length % staticPool.length];
    if (!q || seen.has(q.question)) continue;
    seen.add(q.question);
    chosen.push(presentQuestion(q, rng));
  }
  return chosen;
}

export function buildDaily(bank, dateKey) {
  return buildSession({ bank, category: 'all', difficulty: 'all', count: DAILY_COUNT, seed: 'daily:' + dateKey });
}

export function isCorrect(question, choice) {
  return Number(choice) === question.correct;
}

export function xpForAnswer(question, correct, seconds, timed) {
  if (!correct) return 0;
  const base = Math.round(10 * DIFFICULTY_MULTIPLIER[question.difficulty]);
  const speed = timed ? Math.round(5 * Math.max(0, 1 - Math.min(seconds, TIME_LIMIT_SECONDS) / TIME_LIMIT_SECONDS)) : 0;
  return base + speed;
}

/** Totals for a finished session, including the perfect-round bonus and the daily bonus. */
export function finishSession(answers, { daily = false } = {}) {
  const total = answers.length;
  const score = answers.filter((a) => a.correct).length;
  const base = answers.reduce((s, a) => s + a.xp, 0);
  const perfect = total >= 3 && score === total;
  const perfectBonus = perfect ? Math.round(base * 0.25) : 0;
  const dailyBonus = daily ? 20 : 0;
  return { score, total, perfect, xp: base + perfectBonus + dailyBonus, perfectBonus, dailyBonus };
}

export function levelFor(xp) {
  const level = Math.floor(Math.sqrt(xp / 60)) + 1;
  const floorXp = 60 * (level - 1) ** 2;
  const nextXp = 60 * level ** 2;
  return { level, xp, floorXp, nextXp, progress: Math.min(1, (xp - floorXp) / (nextXp - floorXp)) };
}

export function dateKey(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function addDays(key, n) {
  const [y, m, d] = key.split('-').map(Number);
  return dateKey(new Date(y, m - 1, d + n));
}

/** Streak bookkeeping: one step per calendar day with at least one finished quiz. */
export function nextStreak(prev, today) {
  if (prev.last === today) return prev;
  const current = prev.last === addDays(today, -1) ? prev.current + 1 : 1;
  return { last: today, current, best: Math.max(prev.best, current) };
}

/** Achievement codes unlocked by the given stats. Definitions and icons come from src/data/quiz.json. */
export function unlockedAchievements(s) {
  const u = [];
  if (s.quizzes >= 1) u.push('first-quiz');
  if (s.perfectSessions >= 1) u.push('perfect-score');
  if (s.bestStreak >= 3) u.push('streak-3');
  if (s.bestStreak >= 7) u.push('streak-7');
  if (s.dailyDone) u.push('daily-hero');
  if (s.perfectTimed) u.push('speed-demon');
  if (s.categoriesAnswered >= s.categoryCount && s.categoryCount > 0) u.push('explorer');
  if (s.xp >= 500) u.push('xp-500');
  if (s.lessonsDone >= 1) u.push('lesson-first');
  if (s.beginnerLessonCount > 0 && s.beginnerLessonsDone >= s.beginnerLessonCount) u.push('lessons-beginner');
  if (s.totalLessons > 0 && s.lessonsDone >= s.totalLessons) u.push('lessons-all');
  return u;
}
