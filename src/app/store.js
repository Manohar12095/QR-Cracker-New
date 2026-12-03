/* On-device state. Everything lives in this browser's localStorage under one key. Nothing is sent anywhere. */
const KEY = 'qrlab:v4';

const DEFAULTS = {
  settings: { theme: 'paper', motion: 'on', particles: 'high', history: true },
  history: [],
  progress: { lessons: {}, bookmarks: [], lastLesson: null },
  quiz: { xp: 0, quizzes: 0, perfectSessions: 0, perfectTimed: 0, streak: { last: null, current: 0, best: 0 }, dailyDone: null, categories: [], lessonsDone: 0, beginnerLessonsDone: 0, bestScores: {}, achievements: [] },
  products: [],
};

let memory = null;

function clone(x) {
  return JSON.parse(JSON.stringify(x));
}

function read() {
  if (memory) return memory;
  try {
    const raw = localStorage.getItem(KEY);
    const saved = raw ? JSON.parse(raw) : {};
    memory = { ...clone(DEFAULTS), ...saved, settings: { ...DEFAULTS.settings, ...(saved.settings || {}) } };
  } catch (e) {
    memory = clone(DEFAULTS);
  }
  return memory;
}

function write() {
  try {
    localStorage.setItem(KEY, JSON.stringify(memory));
  } catch (e) {
    /* Storage is full or disabled (private mode). The app keeps working; the data just is not kept. */
  }
}

function resolve(obj, path) {
  return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

export const store = {
  get(path, fallback) {
    const v = resolve(read(), path);
    return v === undefined ? fallback : v;
  },
  set(path, value) {
    const root = read();
    const keys = path.split('.');
    let o = root;
    for (const k of keys.slice(0, -1)) {
      if (typeof o[k] !== 'object' || o[k] === null) o[k] = {};
      o = o[k];
    }
    o[keys[keys.length - 1]] = value;
    write();
  },
  update(fn) {
    fn(read());
    write();
  },
  addHistory(entry) {
    const s = read();
    if (!s.settings.history) return;
    s.history.unshift({ ...entry, at: Date.now() });
    s.history.length = Math.min(s.history.length, 200);
    write();
  },
  clearHistory() {
    read().history = [];
    write();
  },
  clearAll() {
    memory = clone(DEFAULTS);
    try {
      localStorage.removeItem(KEY);
    } catch (e) {
      /* nothing to remove */
    }
  },
  exportAll() {
    return JSON.stringify({ app: 'IN NET QR Cracker Lab 4.0', exportedAt: new Date().toISOString(), data: read() }, null, 2);
  },
};
