// Screens: welcome → home → session → results. One next action on every screen.
import { CONFIG } from './config.js';
import { load, save, localDay, recordResult, hasAccess } from './store.js';
import { coach, skillName, SKILLS } from './coach.js';
import { buildSession, score, seenKeysOf, streak, SECTIONS, SECTION, TYPE_NAMES } from './engine.js';

const $app = document.getElementById('app');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Stems may mark a word with [[double brackets]] and use line breaks.
const rich = (s) => esc(s).replace(/\[\[(.+?)\]\]/g, '<u class="mark">$1</u>').replace(/\n/g, '<br>');
const clock = (sec) => { sec = Math.max(0, Math.ceil(sec)); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; };
const mins = (sec) => { const m = Math.round(sec / 60); return m === 1 ? '1 minute' : `${m} minutes`; };
const pct = (c, n) => (n ? Math.round((100 * c) / n) : 0);
const LETTERS = ['a', 'b', 'c', 'd'];

let state = load();
let data = null;
let run = null;       // the session in progress
let ticker = null;

async function boot() {
  try {
    const [verbal, language, reading] = await Promise.all(['verbal', 'language', 'reading'].map((f) => fetch(`data/${f}.json?v=1`).then((r) => { if (!r.ok) throw new Error(f); return r.json(); })));
    data = { verbal, language, reading };
  } catch (e) {
    $app.innerHTML = '<main class="wrap"><h1>Something did not load</h1><p>Check your connection and refresh the page.</p></main>';
    return;
  }
  if (!state.nick) return welcome();
  if (state.run) return resume();
  home();
}

// ---------- welcome ----------
function welcome() {
  $app.innerHTML = `<main class="wrap narrow">
    <p class="brand">${esc(CONFIG.name)} <span>HSPT practice</span></p>
    <h1>Fifteen minutes a day.</h1>
    <p class="lead">One short timed session at real test pace. Every miss explained when you finish.</p>
    <form id="f" class="card">
      <label>What should we call you?<input id="nick" maxlength="20" autocomplete="off" placeholder="First name or nickname" required></label>
      <label>When is your test?<input id="date" type="date" value="${esc(state.testDate)}" required></label>
      <button class="primary" type="submit">Start</button>
      <p class="fine">No account needed. Your progress is saved on this device.</p>
    </form>
  </main>`;
  document.getElementById('f').addEventListener('submit', (e) => {
    e.preventDefault();
    state.nick = document.getElementById('nick').value.trim().slice(0, 20);
    state.testDate = document.getElementById('date').value || CONFIG.defaultTestDate;
    if (!state.nick) return;
    save(state); home();
  });
}

// ---------- home ----------
function daysTo(dateStr) {
  const a = new Date(localDay() + 'T12:00:00'), b = new Date(dateStr + 'T12:00:00');
  return Math.round((b - a) / 86400000);
}

function home() {
  stopTicker();
  const today = localDay();
  const dailies = state.sessions.filter((s) => s.kind === 'daily');
  const doneToday = dailies.filter((s) => s.day === today);
  const st = streak(dailies.map((s) => s.day), today);
  const d = daysTo(state.testDate);
  const countdown = d > 1 ? `${d} days to your test` : d === 1 ? 'Your test is tomorrow' : d === 0 ? 'Test day. You are ready.' : '';
  const week = Array.from({ length: 7 }, (_, i) => { const t = new Date(today + 'T12:00:00'); t.setDate(t.getDate() - (6 - i)); return localDay(t); });
  const dots = week.map((day) => `<span class="dot ${dailies.some((s) => s.day === day) ? 'on' : ''} ${day === today ? 'today' : ''}" title="${day}">${'SMTWTFS'[new Date(day + 'T12:00:00').getDay()]}</span>`).join('');
  const last = doneToday[doneToday.length - 1];
  const access = hasAccess(state);

  const todayCard = last
    ? `<section class="card hero done"><p class="eyebrow">Today</p><h2>Done. ${last.correct} of ${last.n}.</h2>
         <p>See you tomorrow, ${esc(state.nick)}.</p>
         <div class="row"><button class="primary" data-act="review" data-id="${esc(last.id)}">Review my misses</button>
         <button class="ghost" data-act="start" data-kind="daily">${access ? 'Do another session' : 'Do another session 🔒'}</button></div></section>`
    : `<section class="card hero"><p class="eyebrow">Today</p><h2>Today's session</h2>
         <p>34 questions · 15 minutes · all five sections</p>
         <button class="primary big" data-act="start" data-kind="daily">Start</button></section>`;

  const sprints = SECTIONS.map((s) => `<button class="tile" data-act="start" data-kind="sprint:${s.id}"><b>${s.name}</b><span>${s.n} questions · ${s.minutes} min</span>${access ? '' : '<i>🔒</i>'}</button>`).join('');

  $app.innerHTML = `<main class="wrap">
    <header class="top"><p class="brand">${esc(CONFIG.name)} <span>HSPT practice</span></p><p class="count">${countdown}</p></header>
    ${todayCard}
    <section class="streak"><div class="dots">${dots}</div><p>${st > 0 ? `<b>${st}</b> ${st === 1 ? 'day' : 'days'} in a row` : 'Start a streak today'}</p></section>
    ${progressBlock()}
    <section><h3>Full sections at real test timing</h3><div class="tiles">${sprints}
      <button class="tile wide" data-act="start" data-kind="full"><b>Full practice test</b><span>298 questions · 2 hours 21 minutes</span>${access ? '' : '<i>🔒</i>'}</button></div></section>
    <footer class="fine"><p>All questions are original. HSPT is a registered trademark of Scholastic Testing Service, Inc., which is not affiliated with and does not endorse this site.</p>
      <p><button class="link" data-act="settings">Change name or test date</button></p></footer>
  </main>`;
  bind();
}

function progressBlock() {
  const recent = state.sessions.slice(-14);
  if (!recent.length) return '';
  const rows = SECTIONS.map((s) => {
    let n = 0, c = 0; for (const r of recent) { const b = r.bySection[s.id]; if (b) { n += b.n; c += b.correct; } }
    if (!n) return '';
    return `<div class="bar-row"><span>${s.name}</span><div class="bar"><div style="width:${pct(c, n)}%"></div></div><b>${pct(c, n)}%</b></div>`;
  }).join('');
  return `<section class="card"><h3>How you're doing</h3>${rows}</section>${coachBlock(state.sessions, { title: 'Your coaching' })}`;
}

// The few skills most worth working on, each with how to approach it and a short practice set.
function coachBlock(sessions, { title, link = true } = {}) {
  const c = coach(sessions);
  if (!c.answered) return '';
  const access = hasAccess(state);
  const cards = c.focus.map((f, i) => `<article class="focus"><p class="tag">${i + 1} · ${esc(SECTION[f.section].name)}</p>
      <h4>${esc(f.name)} <span>${f.correct} of ${f.n} right</span></h4><p>${esc(f.tip)}</p>
      <p class="fine">At this rate, worth about ${f.cost} ${f.cost === 1 ? 'question' : 'questions'} on test day.</p>
      <button class="ghost" data-act="start" data-kind="drill:${esc(f.skill)}">Practice this${access ? '' : ' 🔒'}</button></article>`).join('');
  const pace = c.pace.map((p) => `<p class="pace">${esc(p.text)}</p>`).join('');
  const none = c.focus.length ? '' : `<p>${c.answered < 40 ? 'Not enough answers yet to name a weak spot. Coaching sharpens with every session.' : 'No clear weak spot so far. Keep the daily sessions going and this will update.'}</p>`;
  return `<section class="card coach"><h3>${esc(title)}</h3><p class="fine">Based on your ${c.answered} answers so far.</p>${cards}${none}${pace}
    ${link ? '<button class="link" data-act="coach">See every question type</button>' : ''}</section>`;
}

function coachPage() {
  stopTicker();
  const c = coach(state.sessions, { min: 1 });
  const rows = c.all.slice().sort((a, b) => a.section.localeCompare(b.section) || a.accuracy - b.accuracy).map((s) => `<div class="bar-row wide"><span>${esc(s.name)}</span><div class="bar"><div style="width:${pct(s.correct, s.n)}%"></div></div><b>${s.correct}/${s.n}</b>
      <button class="link" data-act="start" data-kind="drill:${esc(s.skill)}">Practice</button></div>`).join('');
  $app.innerHTML = `<main class="wrap"><header class="top"><p class="brand">${esc(CONFIG.name)} <span>Coaching</span></p><button class="link" data-act="home">Home</button></header>
    ${coachBlock(state.sessions, { title: 'Work on these first', link: false })}
    <section class="card"><h3>Every question type you have tried</h3>${rows || '<p>Nothing yet.</p>'}</section>
    <button class="primary big" data-act="home">Done</button></main>`;
  window.scrollTo(0, 0); bind();
}
const mathName = (t) => 'Math: ' + t.replace(/([A-Z])/g, ' $1').toLowerCase();

function settings() {
  $app.innerHTML = `<main class="wrap narrow"><h1>Settings</h1><form id="f" class="card">
    <label>Name<input id="nick" maxlength="20" value="${esc(state.nick)}" required></label>
    <label>Test date<input id="date" type="date" value="${esc(state.testDate)}" required></label>
    <div class="row"><button class="primary" type="submit">Save</button><button class="ghost" type="button" data-act="home">Cancel</button></div></form></main>`;
  document.getElementById('f').addEventListener('submit', (e) => { e.preventDefault(); state.nick = document.getElementById('nick').value.trim().slice(0, 20) || state.nick; state.testDate = document.getElementById('date').value || state.testDate; save(state); home(); });
  bind();
}

function paywall() {
  $app.innerHTML = `<main class="wrap narrow"><h1>Full practice, through test day</h1>
    <section class="card"><ul class="list"><li>Every section at real length and real timing, as often as you like</li><li>Full 298-question practice tests</li><li>Extra daily sessions</li></ul>
    <p class="price">${esc(CONFIG.price)} <span>one time, until your test</span></p>
    ${CONFIG.payUrl ? `<a class="primary big" href="${esc(CONFIG.payUrl)}?client_reference_id=${esc(state.id)}">Unlock</a>` : '<p class="fine">Payment is not open yet.</p>'}
    <p class="fine">The daily session stays free.</p></section>
    <button class="ghost" data-act="home">Back</button></main>`;
  bind();
}

// ---------- session ----------
function start(kind) {
  const today = localDay();
  const isExtra = kind !== 'daily' || state.sessions.some((s) => s.kind === 'daily' && s.day === today);
  if (isExtra && !hasAccess(state)) return paywall();
  const count = state.sessions.filter((s) => s.day === today).length;
  const seed = `${state.id}:${today}:${kind}:${count}`;
  intro(kind, seed);
}

function intro(kind, seed) {
  const session = buildSession(kind, seed, data, state.seen);
  const total = session.blocks.reduce((s, b) => s + b.seconds, 0), n = session.blocks.reduce((s, b) => s + b.items.length, 0);
  const title = kind === 'daily' ? "Today's session" : kind === 'full' ? 'Full practice test' : kind.startsWith('drill:') ? 'Practice: ' + skillName(kind.slice(6)) : SECTION[kind.slice(7)].name;
  const tip = kind.startsWith('drill:') && SKILLS[kind.slice(6)] ? `<p class="why">${esc(SKILLS[kind.slice(6)].tip)}</p>` : '';
  $app.innerHTML = `<main class="wrap narrow"><h1>${esc(title)}</h1>
    <section class="card"><p class="lead">${n} questions · ${mins(total)}</p>${tip}
    <ul class="list"><li>The clock starts when you press Begin and does not pause.</li><li>Answer every question. There is no penalty for a wrong guess.</li><li>You can change an answer until you press Next.</li>
    ${session.blocks.length > 1 ? '<li>Each section has its own time limit, like the real test.</li>' : ''}</ul>
    <div class="row"><button class="primary big" id="go">Begin</button><button class="ghost" data-act="home">Not now</button></div></section></main>`;
  document.getElementById('go').addEventListener('click', () => begin(session));
  bind();
}

function begin(session) {
  run = { session, bi: 0, qi: 0, answers: {}, started: Date.now(), used: 0, deadline: 0, qStart: 0, pick: null };
  startBlock();
}

function persistRun() {
  state.run = { kind: run.session.kind, seed: run.session.seed, seen: state.seen, bi: run.bi, qi: run.qi, answers: run.answers, deadline: run.deadline, used: run.used, blockStarted: run.blockStarted };
  save(state);
}

function resume() {
  const r = state.run;
  try {
    const session = buildSession(r.kind, r.seed, data, r.seen);
    run = { session, bi: r.bi, qi: r.qi, answers: r.answers || {}, used: r.used || 0, deadline: r.deadline, blockStarted: r.blockStarted, qStart: Date.now(), pick: null };
    if (Date.now() >= run.deadline) return endBlock(true);
    startTicker(); question();
  } catch (e) { state.run = null; save(state); home(); }
}

function startBlock() {
  const b = run.session.blocks[run.bi];
  run.qi = 0; run.blockStarted = Date.now(); run.deadline = Date.now() + b.seconds * 1000;
  persistRun(); startTicker(); question();
}

function startTicker() {
  stopTicker();
  ticker = setInterval(() => {
    const left = (run.deadline - Date.now()) / 1000;
    const el = document.getElementById('clock');
    if (el) { el.textContent = clock(left); el.classList.toggle('low', left <= 60); }
    const tb = document.getElementById('timebar');
    if (tb) tb.style.width = `${Math.max(0, Math.min(100, 100 - (100 * left) / run.session.blocks[run.bi].seconds))}%`;
    if (left <= 0) endBlock(true);
  }, 250);
}
function stopTicker() { if (ticker) { clearInterval(ticker); ticker = null; } }

function question() {
  const b = run.session.blocks[run.bi], it = b.items[run.qi];
  run.qStart = Date.now(); run.pick = null;
  const passage = it.passage ? data.reading.passages.find((p) => p.id === it.passage) : null;
  const left = (run.deadline - Date.now()) / 1000;
  const secName = SECTION[it.section] ? SECTION[it.section].name : b.name;
  $app.innerHTML = `<main class="wrap session">
    <header class="sbar"><span class="sec">${esc(secName)}</span><span class="qn">${run.qi + 1} of ${b.items.length}</span><span id="clock" class="clock ${left <= 60 ? 'low' : ''}">${clock(left)}</span></header>
    <div class="track"><div class="q" style="width:${(100 * run.qi) / b.items.length}%"></div></div>
    <div class="track time"><div id="timebar" style="width:${Math.max(0, 100 - (100 * left) / b.seconds)}%"></div></div>
    ${passage ? `<article class="passage"><h4>${esc(passage.title)}</h4>${passage.text.split(/\n\n+/).map((p) => `<p>${esc(p)}</p>`).join('')}</article>` : ''}
    <section class="qcard"><p class="stem">${rich(it.stem)}</p>
      <div class="choices">${it.choices.map((c, i) => `<button class="choice" data-i="${i}"><span class="letter">${LETTERS[i]}</span><span>${esc(c)}</span></button>`).join('')}</div>
      <button class="primary big" id="next" disabled>${run.qi === b.items.length - 1 ? 'Finish' : 'Next'}</button></section>
  </main>`;
  window.scrollTo(0, 0);
  $app.querySelectorAll('.choice').forEach((el) => el.addEventListener('click', () => choose(+el.dataset.i)));
  document.getElementById('next').addEventListener('click', next);
}

function choose(i) {
  run.pick = i;
  $app.querySelectorAll('.choice').forEach((el) => el.classList.toggle('sel', +el.dataset.i === i));
  document.getElementById('next').disabled = false;
}

function next() {
  if (run.pick == null) return;
  const b = run.session.blocks[run.bi], it = b.items[run.qi];
  run.answers[it.id] = { pick: run.pick, ms: Date.now() - run.qStart };
  if (run.qi < b.items.length - 1) { run.qi++; persistRun(); question(); } else endBlock(false);
}

function endBlock(timeUp) {
  stopTicker();
  const b = run.session.blocks[run.bi];
  run.used += Math.min(b.seconds, (Date.now() - run.blockStarted) / 1000);
  if (run.bi < run.session.blocks.length - 1) {
    run.bi++;
    const nb = run.session.blocks[run.bi];
    run.deadline = Infinity; // the break is untimed; the next clock starts on the button
    $app.innerHTML = `<main class="wrap narrow"><h1>${timeUp ? 'Time.' : 'Section done.'}</h1>
      <section class="card"><p class="lead">Next: ${esc(nb.name)}</p><p>${nb.items.length} questions · ${mins(nb.seconds)}</p>
      <button class="primary big" id="go">Begin ${esc(nb.name)}</button></section></main>`;
    document.getElementById('go').addEventListener('click', startBlock);
    return;
  }
  finish(timeUp);
}

function finish(timeUp) {
  const result = score(run.session, run.answers, run.used);
  const id = run.session.seed;
  recordResult(state, result, id, seenKeysOf(run.session));
  run = null;
  results(id, timeUp);
}

// ---------- results ----------
function results(id, timeUp = false) {
  stopTicker();
  const r = state.results.find((x) => x.id === id);
  if (!r) return home();
  const rows = SECTIONS.filter((s) => r.bySection[s.id]).map((s) => { const b = r.bySection[s.id]; return `<div class="bar-row"><span>${s.name}</span><div class="bar"><div style="width:${pct(b.correct, b.n)}%"></div></div><b>${b.correct}/${b.n}</b></div>`; }).join('');
  const share = r.secondsUsed / r.secondsAllowed;
  const paceNote = r.unanswered ? `Time ran out with ${r.unanswered} ${r.unanswered === 1 ? 'question' : 'questions'} left. On test day, guess before the clock ends: a blank is always wrong.`
    : share < 0.6 && r.correct < r.n ? `You finished in ${clock(r.secondsUsed)} of ${clock(r.secondsAllowed)}. You had time to spare, so slow down a little and check each answer.`
    : `You used ${clock(r.secondsUsed)} of ${clock(r.secondsAllowed)}.`;
  const miss = r.misses.map((m) => {
    const p = m.passage ? data.reading.passages.find((x) => x.id === m.passage) : null;
    return `<article class="miss"><p class="tag">${esc(SECTION[m.section].name)} · ${esc(m.skill ? skillName(m.skill) : TYPE_NAMES[m.type] || mathName(m.type))}</p>
      ${p ? `<details><summary>Passage: ${esc(p.title)}</summary>${p.text.split(/\n\n+/).map((t) => `<p>${esc(t)}</p>`).join('')}</details>` : ''}
      <p class="stem">${rich(m.stem)}</p>
      <ul class="rev">${m.choices.map((c, i) => `<li class="${i === m.answer ? 'right' : i === m.pick ? 'wrong' : ''}"><span class="letter">${LETTERS[i]}</span><span>${esc(c)}${i === m.answer ? ' <em>correct</em>' : i === m.pick ? ' <em>your answer</em>' : ''}</span></li>`).join('')}</ul>
      ${m.pick == null ? '<p class="fine">Not answered.</p>' : ''}<p class="why">${esc(m.explain)}</p></article>`;
  }).join('');
  $app.innerHTML = `<main class="wrap">
    <section class="card hero"><p class="eyebrow">${timeUp ? 'Time is up' : 'Finished'}</p><h1 class="scoreline">${r.correct} <span>of ${r.n}</span></h1><p>${paceNote}</p>${rows}
      <button class="primary big" data-act="home">Done</button></section>
    ${coachBlock(state.sessions, { title: 'Your coaching' })}
    ${r.misses.length ? `<h3>Your misses (${r.misses.length})</h3>${miss}<button class="primary big" data-act="home">Done</button>` : '<p class="lead">No misses. Nothing to review.</p>'}
  </main>`;
  window.scrollTo(0, 0);
  bind();
}

// ---------- wiring ----------
function bind() {
  $app.querySelectorAll('[data-act]').forEach((el) => el.addEventListener('click', () => {
    const a = el.dataset.act;
    if (a === 'start') start(el.dataset.kind);
    else if (a === 'home') home();
    else if (a === 'review') results(el.dataset.id);
    else if (a === 'settings') settings();
    else if (a === 'coach') coachPage();
  }));
}

document.addEventListener('keydown', (e) => {
  if (!run || !document.querySelector('.qcard')) return;
  const k = e.key.toLowerCase();
  const n = run.session.blocks[run.bi].items[run.qi].choices.length;
  const i = LETTERS.indexOf(k) >= 0 ? LETTERS.indexOf(k) : ['1', '2', '3', '4'].indexOf(k);
  if (i >= 0 && i < n) choose(i);
  else if (k === 'enter' && run.pick != null) { e.preventDefault(); next(); }
});

boot();
