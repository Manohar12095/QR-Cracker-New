/* Quiz: practice, timed rounds (20 s), the daily challenge, XP and levels, streaks and achievements. Results stay on this device. */
import { buildSession, buildDaily, isCorrect, xpForAnswer, finishSession, levelFor, dateKey, nextStreak, unlockedAchievements, TIME_LIMIT_SECONDS } from '../engines/quiz.js';
import { icon, esc, $, $$, toast, burst, tilt } from '../app/ui.js';
import { store } from '../app/store.js';

let bank = null;
let lessonsData = null;
async function loadData() {
  if (!bank) bank = await (await fetch('src/data/quiz.json')).json();
  if (!lessonsData) lessonsData = await (await fetch('src/data/lessons.json')).json();
  return { bank, lessons: lessonsData };
}

function lessonCounts(lessons) {
  const done = (l) => store.get(`progress.lessons.${l.slug}`, false);
  return {
    lessonsDone: lessons.filter(done).length,
    beginnerLessonsDone: lessons.filter((l) => l.level === 'beginner' && done(l)).length,
    beginnerLessonCount: lessons.filter((l) => l.level === 'beginner').length,
    totalLessons: lessons.length,
  };
}

function statsFor(lessons) {
  const q = store.get('quiz', {});
  const daily = q.dailyDone;
  return {
    quizzes: q.quizzes || 0,
    perfectSessions: q.perfectSessions || 0,
    bestStreak: (q.streak && q.streak.best) || 0,
    dailyDone: Boolean(daily),
    perfectTimed: (q.perfectTimed || 0) > 0,
    categoriesAnswered: (q.categories || []).length,
    categoryCount: bank.categories.length,
    xp: q.xp || 0,
    ...lessonCounts(lessons),
  };
}

function setupHtml(lessons) {
  const s = statsFor(lessons);
  const lv = levelFor(s.xp);
  const unlocked = new Set(store.get('quiz.achievements', []));
  const today = dateKey();
  const dailyToday = store.get('quiz.dailyDone', null) === today;
  return `
    <div class="module-head"><span class="icon-badge">${icon('gamepad-2')}</span><div><h1>Quiz</h1><p>Practice what you have learned. Your results stay on this device.</p></div></div>
    <div class="grid-2">
      <section class="panel edge" id="daily-card">
        <div class="panel-title"><h2>Today’s challenge</h2>${icon('flame')}</div>
        <p class="muted">Five questions, the same for everyone today. Finish once for the daily bonus (+20 XP).</p>
        ${dailyToday ? `<p class="ok-text">${icon('check')}You completed today’s challenge.</p>` : ''}
        <button class="btn primary" id="daily-go" ${dailyToday ? 'disabled' : ''}>${icon('play')}${dailyToday ? 'Come back tomorrow' : 'Start today’s challenge'}</button>
      </section>
      <section class="panel">
        <div class="panel-title"><h2>Your level</h2>${icon('trophy')}</div>
        <div class="row" style="align-items:center">
          <div class="progress-ring" style="--p:${Math.round(lv.progress * 100)}" data-label="Lv ${lv.level}"></div>
          <div><b class="stat" style="display:block;font-family:var(--font-display);font-size:1.6rem">${lv.xp} XP</b><span class="small muted">${lv.nextXp - lv.xp} XP to level ${lv.level + 1}</span><br><span class="small">Streak: ${(store.get('quiz.streak.current', 0) || 0)} day(s) · best ${store.get('quiz.streak.best', 0) || 0}</span></div>
        </div>
      </section>
    </div>

    <section class="panel" style="margin-top:20px">
      <div class="panel-title"><h2>Choose a quiz</h2>${icon('sliders')}</div>
      <div class="form-grid">
        <label class="field"><span>Category</span><select class="select" id="q-cat"><option value="all">All categories</option>${bank.categories.map((c) => `<option value="${c.id}">${esc(c.title)}</option>`).join('')}</select></label>
        <label class="field"><span>Difficulty</span><select class="select" id="q-diff"><option value="all">Any</option><option>beginner</option><option>intermediate</option><option>advanced</option><option>expert</option></select></label>
        <label class="field"><span>Questions</span><select class="select" id="q-count"><option>5</option><option selected>10</option><option>15</option><option>20</option></select></label>
        <div class="field"><span>Mode</span><div class="seg" role="group" aria-label="Mode"><button type="button" id="q-practice" aria-pressed="true">Practice</button><button type="button" id="q-timed" aria-pressed="false">Timed (${TIME_LIMIT_SECONDS} s)</button></div></div>
      </div>
      <div class="row" style="margin-top:14px"><button class="btn primary" id="q-start">${icon('play')}Start</button></div>
    </section>

    <section class="panel" style="margin-top:20px">
      <div class="panel-title"><h2>Achievements</h2>${icon('star')}</div>
      <div class="badge-grid">${bank.achievements.map((a) => `<div class="badge-item ${unlocked.has(a.id) ? '' : 'locked'}"><span class="emoji" aria-hidden="true">${esc(a.icon)}</span><div><strong>${esc(a.title)}</strong><small>${esc(a.description)}</small></div></div>`).join('')}</div>
    </section>`;
}

function questionHtml(session, i, state) {
  const q = session[i];
  const pct = Math.round((i / session.length) * 100);
  return `
    <div class="row" style="justify-content:space-between;margin-bottom:10px"><span class="chip">${i + 1} of ${session.length}</span><span class="chip">${esc(q.category)} · ${esc(q.difficulty)}</span></div>
    <div class="meter" style="margin-bottom:14px"><span style="width:${pct}%"></span></div>
    ${state.timed ? `<div class="timer-bar" style="margin-bottom:14px" aria-hidden="true"><span id="timer-fill"></span></div><p class="small muted" id="timer-text">${TIME_LIMIT_SECONDS} seconds</p>` : ''}
    <p class="quiz-q">${esc(q.question)}</p>
    <div class="quiz-options" role="group" aria-label="Answers">${q.options.map((o, k) => `<button class="quiz-opt" type="button" data-k="${k}">${k + 1}. ${esc(o)}</button>`).join('')}</div>
    <div id="explain"></div>`;
}

export default {
  title: 'Quiz',
  async mount(el, { go }) {
    el.innerHTML = '<p class="muted" style="padding:40px 0;text-align:center">Loading questions…</p>';
    const { bank: b, lessons } = await loadData();
    const cleanups = [];
    let session = null;
    let idx = 0;
    let answers = [];
    let state = { timed: false, daily: false, category: 'all' };
    let timer = null;
    let started = 0;

    const showSetup = () => {
      clearInterval(timer);
      el.innerHTML = setupHtml(lessons);
      const modeBtns = { practice: $('#q-practice', el), timed: $('#q-timed', el) };
      let timed = false;
      modeBtns.practice.addEventListener('click', () => { timed = false; modeBtns.practice.setAttribute('aria-pressed', 'true'); modeBtns.timed.setAttribute('aria-pressed', 'false'); });
      modeBtns.timed.addEventListener('click', () => { timed = true; modeBtns.practice.setAttribute('aria-pressed', 'false'); modeBtns.timed.setAttribute('aria-pressed', 'true'); });
      $('#q-start', el).addEventListener('click', () => {
        const cat = $('#q-cat', el).value;
        const diff = $('#q-diff', el).value;
        const count = Number($('#q-count', el).value);
        session = buildSession({ bank: b, category: cat, difficulty: diff, count });
        if (!session.length) return toast('No questions match that choice. Try another category.', 'bad', 'info');
        state = { timed, daily: false, category: cat };
        idx = 0;
        answers = [];
        showQuestion();
      });
      $('#daily-go', el).addEventListener('click', () => {
        session = buildDaily(b, dateKey());
        state = { timed: false, daily: true, category: 'all' };
        idx = 0;
        answers = [];
        showQuestion();
      });
      el.querySelectorAll('.tilt, .panel').forEach((p) => cleanups.push(tilt(p, 2)));
    };

    const showQuestion = () => {
      const q = session[idx];
      el.innerHTML = `<section class="panel" id="qpanel" style="max-width:820px;margin:0 auto">${questionHtml(session, idx, state)}</section>`;
      const opts = $$('.quiz-opt', el);
      let answered = false;
      started = performance.now();
      const choose = (k) => {
        if (answered) return;
        answered = true;
        clearInterval(timer);
        const seconds = (performance.now() - started) / 1000;
        const ok = k >= 0 && isCorrect(q, k);
        const xp = xpForAnswer(q, ok, seconds, state.timed);
        // `correct` is the engine's boolean contract (finishSession counts the truthy ones).
        // Keep the right option's index separately so the review can show it.
        answers.push({ id: q.id, category: q.category, question: q.question, options: q.options, correct: ok, correctIndex: q.correct, chosen: k, correctFlag: ok, xp, seconds: Math.round(seconds * 10) / 10 });
        opts.forEach((o, j) => {
          o.disabled = true;
          if (j === q.correct) o.classList.add('right');
          else if (j === k) o.classList.add('wrong');
        });
        $('#explain', el).innerHTML = `<div class="quiz-explain"><strong>${ok ? 'Correct' : k < 0 ? 'Time is up' : 'Not quite'}.</strong> ${esc(q.explanation)}${ok ? ` <span class="chip ok">+${xp} XP</span>` : ''}
          <div class="row" style="margin-top:12px"><button class="btn primary" id="q-next">${idx + 1 < session.length ? 'Next question' : 'See results'}${icon('arrow-right')}</button></div></div>`;
        if (ok) burst(window.innerWidth / 2, window.innerHeight / 2, 18);
        $('#q-next', el).addEventListener('click', next);
        nextKey = next;
      };
      let nextKey = null;
      opts.forEach((o) => o.addEventListener('click', () => choose(Number(o.dataset.k))));
      keyHandler = (e) => {
        if (/^[1-4]$/.test(e.key) && !answered) choose(Number(e.key) - 1);
        else if (e.key === 'Enter' && answered && nextKey) nextKey();
      };
      if (state.timed) {
        let left = TIME_LIMIT_SECONDS;
        const fill = $('#timer-fill', el);
        const text = $('#timer-text', el);
        timer = setInterval(() => {
          left -= 0.25;
          if (fill) fill.style.width = `${Math.max(0, (left / TIME_LIMIT_SECONDS) * 100)}%`;
          if (text) text.textContent = `${Math.max(0, Math.ceil(left))} seconds`;
          if (left <= 0) {
            clearInterval(timer);
            choose(-1);
          }
        }, 250);
      }
    };

    let keyHandler = null;
    const onKey = (e) => keyHandler && keyHandler(e);
    document.addEventListener('keydown', onKey);
    cleanups.push(() => document.removeEventListener('keydown', onKey));

    const next = () => {
      idx += 1;
      if (idx >= session.length) return showResults();
      showQuestion();
    };

    const showResults = () => {
      clearInterval(timer);
      const r = finishSession(answers, { daily: state.daily });
      const q = store.get('quiz', {});
      const today = dateKey();
      const cats = new Set([...(q.categories || []), ...answers.map((a) => a.category)]);
      const streak = nextStreak(q.streak || { last: null, current: 0, best: 0 }, today);
      const best = { ...(q.bestScores || {}) };
      const key = state.category || 'all';
      best[key] = Math.max(best[key] || 0, r.score);
      const before = new Set(q.achievements || []);
      const newStats = {
        ...statsFor(lessons),
        quizzes: (q.quizzes || 0) + 1,
        perfectSessions: (q.perfectSessions || 0) + (r.perfect ? 1 : 0),
        bestStreak: Math.max(streak.best, (q.streak && q.streak.best) || 0),
        dailyDone: Boolean(state.daily) || Boolean(q.dailyDone),
        perfectTimed: (q.perfectTimed || 0) > 0 || (state.timed && r.perfect && r.total >= 3),
        categoriesAnswered: cats.size,
        xp: (q.xp || 0) + r.xp,
      };
      const unlockedNow = unlockedAchievements(newStats);
      const merged = [...new Set([...(q.achievements || []), ...unlockedNow])];
      store.update((s) => {
        s.quiz.xp = newStats.xp;
        s.quiz.quizzes = newStats.quizzes;
        s.quiz.perfectSessions = newStats.perfectSessions;
        s.quiz.perfectTimed = state.timed && r.perfect && r.total >= 3 ? (q.perfectTimed || 0) + 1 : (q.perfectTimed || 0);
        s.quiz.streak = streak;
        s.quiz.categories = [...cats];
        s.quiz.bestScores = best;
        s.quiz.achievements = merged;
        if (state.daily) s.quiz.dailyDone = today;
      });
      const fresh = [...merged].filter((id) => !before.has(id));
      const badge = (id) => bank.achievements.find((a) => a.id === id);
      el.innerHTML = `
        <section class="panel" style="max-width:860px;margin:0 auto">
          <div class="module-head"><span class="icon-badge">${icon('trophy')}</span><div><h1>${r.perfect ? 'Perfect round' : 'Round complete'}</h1><p>${r.score} of ${r.total} correct · ${r.xp} XP earned${state.daily ? ' (daily challenge)' : ''}</p></div></div>
          <div class="stat-grid">
            <div class="stat"><b>${r.score}/${r.total}</b><span>Score</span></div>
            <div class="stat"><b>${r.xp}</b><span>XP earned</span></div>
            <div class="stat"><b>${r.perfectBonus ? '+' + r.perfectBonus : '0'}</b><span>Perfect bonus</span></div>
            <div class="stat"><b>${streak.current}</b><span>Day streak</span></div>
          </div>
          ${fresh.length ? `<h3 style="margin-top:20px">New achievements</h3><div class="badge-grid">${fresh.map((id) => { const a = badge(id); return a ? `<div class="badge-item"><span class="emoji">${esc(a.icon)}</span><div><strong>${esc(a.title)}</strong><small>${esc(a.description)}</small></div></div>` : ''; }).join('')}</div>` : ''}
          <div class="row" style="margin-top:20px">
            <button class="btn primary" id="again">${icon('refresh')}Play again</button>
            <button class="btn" id="review">${icon('eye')}Review answers</button>
            <button class="btn ghost" id="back">${icon('gamepad-2')}Back to the quiz menu</button>
          </div>
          <div id="review-box" style="margin-top:18px"></div>
        </section>`;
      if (r.perfect) burst(window.innerWidth / 2, window.innerHeight / 3, 70);
      if (fresh.length) toast(`Achievement unlocked: ${badge(fresh[0])?.title || 'new badge'}`, 'ok', 'star');
      $('#again', el).addEventListener('click', () => {
        if (state.daily) return showSetup();
        session = buildSession({ bank: b, category: state.category, difficulty: 'all', count: session.length });
        idx = 0;
        answers = [];
        showQuestion();
      });
      $('#review', el).addEventListener('click', () => {
        $('#review-box', el).innerHTML = answers.map((a, i) => `
          <div class="finding ${a.correctFlag ? 'low' : 'high'}"><strong>${i + 1}. ${esc(a.question)}</strong><br><span class="small">Your answer: ${a.chosen < 0 ? '(no answer)' : esc(a.options[a.chosen])} · Correct: ${esc(a.options[a.correctIndex])}</span></div>`).join('');
      });
      $('#back', el).addEventListener('click', showSetup);
    };

    showSetup();
    return () => {
      clearInterval(timer);
      cleanups.forEach((f) => f());
    };
  },
};
