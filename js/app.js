// Screens: welcome → home → session → results. One next action on every screen.
import { CONFIG } from './config.js';
import { load, save, blank, localDay, recordResult, hasAccess, mergeSessions } from './store.js';
import { cloudOn, currentUser, signIn, signOut, rpc, firstName } from './cloud.js';
import { coach, skillName, SKILLS } from './coach.js';
import { buildSession, score, seenKeysOf, streak, fixBatch, SECTIONS, SECTION, TYPE_NAMES } from './engine.js';

const $app = document.getElementById('app');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Stems may mark a word with [[double brackets]] and use line breaks.
const rich = (s) => esc(s).replace(/\[\[(.+?)\]\]/g, '<u class="mark">$1</u>').replace(/\n/g, '<br>');
const clock = (sec) => { sec = Math.max(0, Math.ceil(sec)); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; };
const mins = (sec) => { const m = Math.round(sec / 60); return m === 1 ? '1 minute' : `${m} minutes`; };
const pct = (c, n) => (n ? Math.round((100 * c) / n) : 0);
const LETTERS = ['a', 'b', 'c', 'd'];
// Diagnostic items carry ready-made HTML (fractions, tables, figures); generated items are plain text.
const stemHtml = (it) => (it.html ? it.stem : `<p class="stem">${rich(it.stem)}</p>`);
const choiceHtml = (it, c) => (it.html ? c : esc(c));
const whyHtml = (it) => (it.html ? it.explain : esc(it.explain));
const passageOf = (id) => (id ? data.reading.passages.find((p) => p.id === id) || data.diag.passages.find((p) => p.id === id) || data.forms.flatMap((f) => f.passages).find((p) => p.id === id) : null);
// Fixed practice tests: first result for each 'test:<form>:<section>'.
const testsDone = () => { const m = {}; for (const x of state.sessions) if (x.kind.startsWith('test:') && !m[x.kind]) m[x.kind] = x; return m; };
const passageBody = (p) => (p.html ? p.html : p.text.split(/\n\n+/).map((t) => `<p>${esc(t)}</p>`).join(''));
const diagDone = () => { const m = {}; for (const x of state.sessions) if (x.kind.startsWith('diag:') && !m[x.kind.slice(5)]) m[x.kind.slice(5)] = x; return m; };

let state = load();
let data = null;
let run = null;       // the session in progress
let ticker = null;
let signedIn = null;  // null: not checked yet; true or false once the account has been checked
let authNote = '';

async function boot() {
  try {
    const [verbal, language, reading, diag, tests] = await Promise.all(['verbal', 'language', 'reading', 'diagnostic', 'tests'].map((f) => fetch(`data/${f}.json?v=10`).then((r) => { if (!r.ok) throw new Error(f); return r.json(); })));
    data = { verbal, language, reading, diag, forms: tests.forms || [] };
  } catch (e) {
    $app.innerHTML = '<main class="wrap"><h1>Something did not load</h1><p>Check your connection and refresh the page.</p></main>';
    return;
  }
  // Coming back from the Google sign-in page: finish that first. Otherwise show the page at
  // once and bring the account up to date in the background.
  const returning = /[?&](code|error|error_description)=/.test(location.search);
  if (returning) {
    $app.innerHTML = '<p class="loading">Signing you in…</p>';
    if (/[?&]error/.test(location.search)) authNote = 'Sign-in did not finish. Please try again.';
    await cloudSync();
    if (signedIn !== true && !authNote) authNote = 'Sign-in did not finish. Please try again.';
    history.replaceState(null, '', location.pathname);
  } else if (state.owner && cloudOn()) {
    cloudSync().then((changed) => { if (changed && $app.querySelector('main[data-view="home"]')) home(); });
  }
  route();
}

function route() {
  if (!state.nick) return welcome();
  if (state.run) return resume();
  home();
}

// ---------- account ----------
// Brings this device and the account into step: sessions done here are saved to the account,
// sessions done elsewhere are brought here. Returns true if anything on screen may have changed.
async function cloudSync() {
  if (!cloudOn()) return false;
  try {
    const user = await currentUser();
    if (!user) { signedIn = false; return false; }
    if (state.owner && state.owner !== user.id) state = blank();   // a different person on this device
    const r = await rpc('sq_hello', { p_nick: state.nick || firstName(user) || null, p_test_date: state.testDate || null });
    const have = new Set(r.sessions.map((x) => x.id));
    const missing = state.sessions.filter((x) => !have.has(x.id));
    if (missing.length) await rpc('sq_log', { p_summaries: missing });
    const before = JSON.stringify([state.owner, state.nick, state.testDate, state.paid, state.coach, state.sessions.length]);
    state.owner = user.id; state.nick = r.nick; state.testDate = r.testDate || state.testDate; state.paid = !!r.paid; state.coach = !!r.coach;
    state.sessions = mergeSessions(state.sessions, r.sessions);
    save(state); signedIn = true; authNote = '';
    return before !== JSON.stringify([state.owner, state.nick, state.testDate, state.paid, state.coach, state.sessions.length]);
  } catch (e) { return false; }
}

async function doSignIn(btn) {
  if (btn) { btn.disabled = true; btn.textContent = 'Opening Google…'; }
  try { await signIn(); } catch (e) { authNote = 'Could not reach the sign-in service. Check your connection and try again.'; route(); }
}

async function doSignOut() {
  if (!confirm('Sign out on this device? Your progress stays saved in your account.')) return;
  try { await signOut(); } catch (e) { /* signing out locally is enough */ }
  state = blank(); save(state); signedIn = false; route();
}

const gButton = (label) => `<button class="gbtn" data-act="signin"><svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true"><path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z"/><path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18z"/><path fill="#FBBC05" d="M3.97 10.72a5.4 5.4 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1l3.01-2.33z"/><path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58C13.46.89 11.43 0 9 0A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58z"/></svg><span>${label}</span></button>`;

// Shown on the home screen: who is signed in, or why to sign in.
function accountBlock() {
  if (!cloudOn()) return '';
  const note = authNote ? `<p class="pace">${esc(authNote)}</p>` : '';
  if (state.owner && signedIn !== false) return `<p class="fine acct">Signed in. Your progress is saved to your account and follows you to any device. <button class="link" data-act="signout">Sign out</button></p>`;
  if (state.owner) return `<section class="card signin">${note}<p><b>You have been signed out.</b> Sign in again so new sessions keep saving to your account.</p>${gButton('Sign in with Google')}</section>`;
  return `<section class="card signin">${note}<p><b>Your progress is saved on this device only.</b> Sign in to keep it on any phone or computer.</p>${gButton('Sign in with Google')}
    <p class="fine">Use a personal Google account. School accounts often block sign-in to outside sites.</p></section>`;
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
      <p class="fine">No account needed to try it. Your progress is saved on this device.</p>
    </form>
    ${cloudOn() ? `<section class="card signin">${authNote ? `<p class="pace">${esc(authNote)}</p>` : ''}<p><b>Already started, or want your progress on every device?</b></p>${gButton('Sign in with Google')}
      <p class="fine">Use a personal Google account. School accounts often block sign-in to outside sites.</p></section>` : ''}
  </main>`;
  bind();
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
  // Until a diagnostic section is done there is nothing to practise from; after that, practice covers the sections diagnosed so far.
  const dg = diagDone(), open = SECTIONS.filter((x) => dg[x.id]), allDiag = open.length === SECTIONS.length;
  const mix = dailyMix(open);

  const todayCard = !open.length ? '' : last
    ? `<section class="card hero done"><p class="eyebrow">Today</p><h2>Done. ${last.correct} of ${last.n}.</h2>
         <p>See you tomorrow, ${esc(state.nick)}.</p>
         <div class="row"><button class="primary" data-act="review" data-id="${esc(last.id)}">Review my misses</button>
         <button class="ghost" data-act="start" data-kind="daily">${access ? 'Do another session' : 'Do another session 🔒'}</button></div></section>`
    : `<section class="card hero"><p class="eyebrow">Today</p><h2>Today's session</h2>
         <p>${mix.n} questions · ${mins(mix.seconds)} · ${allDiag ? 'all five sections' : esc(open.map((x) => x.name).join(', '))}</p>
         <button class="primary big" data-act="start" data-kind="daily">Start</button></section>`;

  const sprints = open.map((s) => `<button class="tile" data-act="start" data-kind="sprint:${s.id}"><b>${s.name}</b><span>${s.n} questions · ${s.minutes} min</span>${access ? '' : '<i>🔒</i>'}</button>`).join('');

  $app.innerHTML = `<main class="wrap" data-view="home">
    <header class="top"><p class="brand">${esc(CONFIG.name)} <span>HSPT practice</span></p><p class="count">${countdown}</p></header>
    ${planCard()}
    ${last ? todayCard : ''}
    ${diagCard()}
    ${testsCard(dg, access)}
    ${fixCard()}
    ${open.length ? `<section class="streak"><div class="dots">${dots}</div><p>${st > 0 ? `<b>${st}</b> ${st === 1 ? 'day' : 'days'} in a row` : 'Start a streak today'}</p></section>` : ''}
    ${state.owner && signedIn !== false ? '' : accountBlock()}
    ${progressBlock()}
    ${open.length ? `<section><h3>Extra full sections, new questions each time</h3><div class="tiles">${sprints}
      ${allDiag && !data.forms.length ? `<button class="tile wide" data-act="start" data-kind="full"><b>Full practice test</b><span>298 questions · 2 hours 21 minutes</span>${access ? '' : '<i>🔒</i>'}</button>` : ''}</div>
      ${allDiag ? '' : '<p class="fine">Practice opens for each section once you have taken its diagnostic.</p>'}</section>` : ''}
    <footer class="fine"><p>All questions are original. HSPT is a registered trademark of Scholastic Testing Service, Inc., which is not affiliated with and does not endorse this site.</p>
      ${state.owner && signedIn !== false ? accountBlock() : ''}
      <p><button class="link" data-act="settings">Change name or test date</button>${state.coach ? ' · <button class="link" data-act="coachview">Coach view</button>' : ''}</p></footer>
  </main>`;
  bind();
}

// ---------- today's plan ----------
// One ordered list for the day, worked out from what is already done: diagnostic sections first, then fix-ups, then practice-test
// sections (weakest sections first), then the daily session. The big button is always the next step.
const PLAN_SECTIONS = ['language', 'quant', 'math', 'verbal', 'reading'], PLAN_FORMS = ['C', 'A', 'B'];
function planPath() {
  const dg = diagDone(), td = testsDone();
  const diag = PLAN_SECTIONS.filter((x) => !dg[x]).map((x) => 'diag:' + x);
  const tests = PLAN_FORMS.filter((f) => data.forms.some((x) => x.id === f)).flatMap((f) => PLAN_SECTIONS.map((x) => `test:${f}:${x}`)).filter((k) => !td[k]);
  return [...diag, ...(hasAccess(state) ? tests : [])];
}
function planCard() {
  const today = localDay(), d = daysTo(state.testDate);
  const pend = fixPending(), path = planPath();
  const isTest = (k) => k.startsWith('diag:') || k.startsWith('test:');
  const doneToday = state.sessions.filter((x) => x.day === today);
  const testsToday = doneToday.filter((x) => isTest(x.kind)), fixedToday = doneToday.filter((x) => x.kind.startsWith('fix:'));
  const quota = 2, SETS = 3;   // timed sections a day, then practice sets on the weakest kinds of question
  const drilledToday = doneToday.filter((x) => x.kind.startsWith('drill:'));
  const weak = coach(state.sessions, { top: 8 }).focus.filter((f) => !drilledToday.some((x) => x.kind === 'drill:' + f.skill)).slice(0, Math.max(0, SETS - drilledToday.length));
  const upcoming = path.slice(0, Math.max(0, quota - testsToday.length));
  const anyDiag = Object.keys(diagDone()).length > 0, dailyDone = doneToday.some((x) => x.kind === 'daily');
  const mix = anyDiag ? dailyMix(SECTIONS.filter((x) => diagDone()[x.id])) : null;
  const minsOf = (k) => SECTION[k.split(':').pop()].minutes;
  const steps = [
    ...fixedToday.map((x) => ({ done: true, label: 'Fix your misses · ' + kindTitle(x.kind.slice(4)), right: 'done' })),
    ...testsToday.map((x) => ({ done: true, label: kindTitle(x.kind), right: `${x.correct} of ${x.n}` })),
    ...upcoming.filter((k) => k.startsWith('diag:')).map((k) => ({ act: 'start', kind: k, label: kindTitle(k), right: `${minsOf(k)} min, timed` })),
    ...upcoming.filter((k) => !k.startsWith('diag:')).map((k) => ({ act: 'start', kind: k, label: kindTitle(k), right: `${minsOf(k)} min, timed` })),
    ...drilledToday.map((x) => ({ done: true, label: 'Practice: ' + skillName(x.kind.slice(6)), right: `${x.correct} of ${x.n}` })),
    ...weak.map((f) => ({ act: 'start', kind: 'drill:' + f.skill, label: 'Practice: ' + f.name, right: '10 questions · weakest kinds' })),
  ];
  const next = steps.find((x) => !x.done);
  const rows = steps.map((x) => `<li class="${x.done ? 'did' : x === next ? 'next' : ''}"><span>${x.done ? '✓ ' : ''}${esc(x.label)}</span><span>${esc(x.right)}</span></li>`).join('');
  const dateLine = new Date(today + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
  const pace = path.length && d > 1 ? `${path.length} test ${path.length === 1 ? 'section' : 'sections'} left and ${d} days to your test. ${quota} a day gets them done in time.` : '';
  return `<section class="card hero plan${next ? '' : ' done'}"><p class="eyebrow">Today's plan · ${esc(dateLine)}</p>
    <h2>${next ? (steps.some((x) => x.done) ? 'Next up' : 'Do these today, in order') : 'Done for today'}</h2>
    <ul class="steps">${rows}</ul>
    ${next ? `<button class="primary big" data-act="${next.act}" data-kind="${esc(next.kind)}">Start: ${esc(next.label)}</button>
      ${next.act === 'start' && isTest(next.kind) ? '<p class="fine">Timed like the real test. When it ends, read every miss and its reason before the next step, and take a 10-minute break between timed sections.</p>' : ''}`
      : `<p>Good work, ${esc(state.nick)}. ${path.length ? 'Come back tomorrow for the next sections.' : 'Every test section is done.'}</p>`}
    ${pace ? `<p class="fine">${pace}</p>` : ''}
    ${mix && !dailyDone ? `<p class="fine">Optional: <button class="link" data-act="start" data-kind="daily">Today's session</button> · ${mins(mix.seconds)}, a mix of everything.</p>` : ''}</section>`;
}

// The diagnostic: one full-length test, taken a section at a time. First thing on the page until it is finished.
function diagCard() {
  const done = diagDone(), k = SECTIONS.filter((x) => done[x.id]).length;
  const next = SECTIONS.find((x) => !done[x.id]);
  const held = [];   // diagnostic sections are never held back; only practice tests wait for fix-ups
  const rows = SECTIONS.map((x) => { const r = done[x.id];
    return `<li class="${r ? 'did' : x === next ? 'next' : ''}"><span>${x.name}</span><span>${r ? `${r.correct} of ${r.n}` : `${x.n} questions · ${x.minutes} min ${held.length ? '· after Fix your misses' : `<button class="link" data-act="start" data-kind="diag:${x.id}">Start</button>`}`}</span></li>`; }).join('');
  if (!next) {
    const c = SECTIONS.reduce((t, x) => t + done[x.id].correct, 0), n = SECTIONS.reduce((t, x) => t + done[x.id].n, 0);
    return `<details class="card diag"><summary><b>Diagnostic complete:</b> ${c} of ${n}</summary><ul class="steps">${rows}</ul><p class="fine">This is a raw score. It cannot be turned into an HSPT percentile.</p></details>`;
  }
  return `<section class="card diag"><p class="eyebrow">${k ? `Diagnostic · ${k} of 5 sections done` : 'Diagnostic'}</p>
    <h3>${k ? 'Your diagnostic so far' : 'The diagnostic'}</h3>
    <p>A full-length practice test in five timed sections. Take the sections in any order, one at a time or several in a row. Each one you finish opens practice and coaching for that section.</p>
    <ul class="steps">${rows}</ul>
    ${held.length ? `<p class="fixnote">The next section opens after you fix your misses in ${held.map((x) => kindTitle(x.kind)).join(' and ')}. <button class="link" data-act="fix" data-kind="${held[0].kind}">Fix your misses</button></p>` : ''}</section>`;
}

// What the daily session holds while only some sections are diagnosed (mirrors the engine's mix).
function dailyMix(open) {
  if (!open.length) return { n: 0, seconds: 0 };
  const s = buildSession('daily', 'mix', data, [], open.length === SECTIONS.length ? null : open.map((x) => x.id));
  return { n: s.blocks[0].items.length, seconds: s.blocks[0].seconds };
}
function dailyOnly() { const dg = diagDone(), open = SECTIONS.filter((x) => dg[x.id]); return open.length === SECTIONS.length ? null : open.map((x) => x.id); }

// The fixed practice tests, a section at a time. A section opens once its diagnostic section is done.
function testsCard(dg, access) {
  if (!data.forms.length || !SECTIONS.some((x) => dg[x.id])) return '';
  const done = testsDone(), heldT = false;   // fix-ups are optional and never hold a test back
  const forms = data.forms.map((f) => {
    const got = SECTIONS.filter((x) => done[`test:${f.id}:${x.id}`]);
    const rows = SECTIONS.map((x) => { const r = done[`test:${f.id}:${x.id}`];
      const right = r ? `${r.correct} of ${r.n}` : !dg[x.id] ? 'after its diagnostic' : heldT ? `${x.n} questions · ${x.minutes} min · after Fix your misses` : `${x.n} questions · ${x.minutes} min <button class="link" data-act="start" data-kind="test:${f.id}:${x.id}">Start${access ? '' : ' 🔒'}</button>`;
      return `<li class="${r ? 'did' : ''}"><span>${x.name}</span><span>${right}</span></li>`; }).join('');
    const sum = got.length === SECTIONS.length ? `${got.reduce((t, x) => t + done[`test:${f.id}:${x.id}`].correct, 0)} of ${got.reduce((t, x) => t + done[`test:${f.id}:${x.id}`].n, 0)}` : got.length ? `${got.length} of 5 sections done` : '298 questions · 2 hours 21 minutes';
    return `<details class="ptest"${got.length && got.length < SECTIONS.length ? ' open' : ''}><summary><b>${esc(f.name)}</b> <span>${sum}</span></summary><ul class="steps">${rows}</ul></details>`; }).join('');
  return `<section class="card"><h3>Full-length practice tests</h3><p class="fine">Real test timing, one section at a time. Each section can be taken once.</p>${forms}</section>`;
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
  document.getElementById('f').addEventListener('submit', (e) => { e.preventDefault(); state.nick = document.getElementById('nick').value.trim().slice(0, 20) || state.nick; state.testDate = document.getElementById('date').value || state.testDate; save(state);
    if (state.owner && signedIn !== false) rpc('sq_profile', { p_nick: state.nick, p_test_date: state.testDate }).catch(() => {});
    home(); });
  bind();
}

function paywall() {
  $app.innerHTML = `<main class="wrap narrow"><h1>Full practice, through test day</h1>
    <section class="card"><ul class="list"><li>Every section at real length and real timing, as often as you like</li><li>Full 298-question practice tests</li><li>Extra daily sessions</li></ul>
    <p class="price">${esc(CONFIG.price)} <span>one time, until your test</span></p>
    ${CONFIG.payUrl ? `<a class="primary big" href="${esc(CONFIG.payUrl)}?client_reference_id=${esc(state.owner || state.id)}">Unlock</a>` : '<p class="fine">Payment is not open yet.</p>'}
    <p class="fine">The daily session stays free.</p></section>
    <button class="ghost" data-act="home">Back</button></main>`;
  bind();
}

// ---------- session ----------
function start(kind) {
  const today = localDay();
  const isDiag = kind.startsWith('diag:');
  const dg = diagDone(), nDiag = SECTIONS.filter((x) => dg[x.id]).length;
  if (isDiag && dg[kind.slice(5)]) return home();
  // Misses are fixed before a practice-test section is started. The diagnostic itself is never held back.
  if (kind === 'daily' && !nDiag) return home();
  if (kind.startsWith('sprint:') && !dg[kind.slice(7)]) return home();
  if (kind === 'full' && nDiag < SECTIONS.length) return home();
  if (kind.startsWith('test:') && (!dg[kind.split(':')[2]] || testsDone()[kind])) return home();
  const isExtra = !isDiag && (kind !== 'daily' || state.sessions.some((s) => s.kind === 'daily' && s.day === today));
  if (isExtra && !hasAccess(state)) return paywall();
  const count = state.sessions.filter((s) => s.day === today).length;
  const seed = `${state.id}:${today}:${kind}:${count}`;
  intro(kind, seed);
}

function intro(kind, seed) {
  const session = buildSession(kind, seed, data, state.seen, kind === 'daily' ? dailyOnly() : null);
  const total = session.blocks.reduce((s, b) => s + b.seconds, 0), n = session.blocks.reduce((s, b) => s + b.items.length, 0);
  const title = kind === 'daily' ? "Today's session" : kind === 'full' ? 'Full practice test' : kind.startsWith('drill:') ? 'Practice: ' + skillName(kind.slice(6)) : kind.startsWith('diag:') ? 'Diagnostic: ' + SECTION[kind.slice(5)].name : kind.startsWith('test:') ? `${(data.forms.find((f) => f.id === kind.split(':')[1]) || {}).name || 'Practice test'}: ${SECTION[kind.split(':')[2]].name}` : SECTION[kind.slice(7)].name;
  const tip = kind.startsWith('drill:') && SKILLS[kind.slice(6)] ? `<p class="why">${esc(SKILLS[kind.slice(6)].tip)}</p>` : '';
  $app.innerHTML = `<main class="wrap narrow"><h1>${esc(title)}</h1>
    <section class="card"><p class="lead">${n} questions · ${mins(total)}</p>${tip}
    <ul class="list"><li>The clock starts when you press Begin and does not pause.</li><li>Answer every question. There is no penalty for a wrong guess.</li><li>You can go back and change any answer in this section until you finish it or time runs out.</li><li>Stay on this page. Leaving it is recorded, and the clock keeps running.</li>
    ${session.blocks.length > 1 ? '<li>Each section has its own time limit, like the real test.</li>' : ''}</ul>
    <div class="row"><button class="primary big" id="go">Begin</button><button class="ghost" data-act="home">Not now</button></div></section></main>`;
  document.getElementById('go').addEventListener('click', () => begin(session));
  bind();
}

function begin(session) {
  run = { session, bi: 0, qi: 0, answers: {}, flags: {}, away: { n: 0, ms: 0 }, awayAt: null, started: Date.now(), used: 0, deadline: 0, qStart: 0, pick: null };
  startBlock();
}

function persistRun() {
  state.run = { kind: run.session.kind, seed: run.session.seed, only: run.session.only, seen: state.seen, bi: run.bi, qi: run.qi, answers: run.answers, flags: run.flags, away: run.away, awayAt: run.awayAt, deadline: run.deadline, used: run.used, blockStarted: run.blockStarted };
  save(state);
}

function resume() {
  const r = state.run;
  try {
    const session = buildSession(r.kind, r.seed, data, r.seen, r.only || null);
    run = { session, bi: r.bi, qi: r.qi, answers: r.answers || {}, flags: r.flags || {}, away: r.away || { n: 0, ms: 0 }, awayAt: r.awayAt || null, used: r.used || 0, deadline: r.deadline, blockStarted: r.blockStarted, qStart: Date.now(), pick: null };
    // The page was closed or reloaded mid-section: that counts as time away, up to the end of the clock.
    const gone = run.awayAt ? Math.min(Date.now(), run.deadline) - run.awayAt : 0;
    run.awayAt = null;
    if (gone >= AWAY_MIN_MS) { run.away.n++; run.away.ms += gone; }
    if (Date.now() >= run.deadline) return endBlock(true);
    startTicker(); question();
    if (gone >= AWAY_MIN_MS) awayNote(gone);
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

// Within a section you can move freely, as on paper: back, forward, or straight to any question.
const curItem = () => run.session.blocks[run.bi].items[run.qi];
function leaveQuestion() {
  if (run.onReview) return;
  const a = (run.answers[curItem().id] ||= { pick: null, ms: 0 });
  a.ms = (a.ms || 0) + (Date.now() - run.qStart); run.qStart = Date.now();
}
const answeredIn = (b) => b.items.filter((x) => run.answers[x.id] && run.answers[x.id].pick != null).length;
const qMap = (b) => `<div class="qgrid">${b.items.map((x, i) => { const a = run.answers[x.id]; return `<button class="qdot${a && a.pick != null ? ' ans' : ''}${run.flags[x.id] ? ' flag' : ''}${!run.onReview && i === run.qi ? ' cur' : ''}" data-q="${i}" aria-label="Question ${i + 1}">${i + 1}</button>`; }).join('')}</div>
  <p class="fine legend"><span class="qdot ans">1</span> answered <span class="qdot">2</span> blank <span class="qdot flag">3</span> marked</p>`;
const sessionBar = (b, name, mid, left) => `<header class="sbar"><span class="sec">${esc(name)}</span><span class="qn">${mid}</span><span id="clock" class="clock ${left <= 60 ? 'low' : ''}">${clock(left)}</span></header>`;

function question() {
  const b = run.session.blocks[run.bi], it = b.items[run.qi];
  run.onReview = false; run.qStart = Date.now();
  const prev = run.answers[it.id]; run.pick = prev ? prev.pick : null;
  const passage = passageOf(it.passage);
  const left = (run.deadline - Date.now()) / 1000;
  const secName = SECTION[it.section] ? SECTION[it.section].name : b.name;
  const last = run.qi === b.items.length - 1;
  $app.innerHTML = `<main class="wrap session">
    ${sessionBar(b, secName, `${run.qi + 1} of ${b.items.length}`, left)}
    <div class="track"><div class="q" style="width:${(100 * answeredIn(b)) / b.items.length}%"></div></div>
    <div class="track time"><div id="timebar" style="width:${Math.max(0, 100 - (100 * left) / b.seconds)}%"></div></div>
    ${passage ? `<article class="passage">${passage.title ? `<h4>${esc(passage.title)}</h4>` : ''}${passageBody(passage)}</article>` : ''}
    <section class="qcard"><div class="stemwrap">${stemHtml(it)}</div>
      <div class="choices">${it.choices.map((c, i) => `<button class="choice${i === run.pick ? ' sel' : ''}" data-i="${i}"><span class="letter">${LETTERS[i]}</span><span>${choiceHtml(it, c)}</span></button>`).join('')}</div>
      <div class="navrow"><button class="ghost" id="back" ${run.qi === 0 ? 'disabled' : ''}>Back</button>
        <button class="ghost${run.flags[it.id] ? ' on' : ''}" id="flag">${run.flags[it.id] ? 'Marked' : 'Mark for review'}</button>
        <button class="primary" id="next">${last ? 'Review answers' : 'Next'}</button></div>
      <details class="qmap" ${run.mapOpen ? 'open' : ''}><summary>All questions: ${answeredIn(b)} of ${b.items.length} answered</summary>${qMap(b)}</details></section>
  </main>`;
  window.scrollTo(0, 0);
  $app.querySelectorAll('.choice').forEach((el) => el.addEventListener('click', () => choose(+el.dataset.i)));
  document.getElementById('next').addEventListener('click', next);
  document.getElementById('back').addEventListener('click', () => goTo(run.qi - 1));
  document.getElementById('flag').addEventListener('click', toggleFlag);
  $app.querySelector('.qmap').addEventListener('toggle', (e) => { run.mapOpen = e.target.open; });
  $app.querySelectorAll('.qgrid .qdot').forEach((el) => el.addEventListener('click', () => goTo(+el.dataset.q)));
}

// A pick is saved the moment it is made, so nothing is lost if time runs out on this question.
function choose(i) {
  const it = curItem();
  run.pick = i;
  run.answers[it.id] = { pick: i, ms: (run.answers[it.id] && run.answers[it.id].ms) || 0 };
  persistRun();
  $app.querySelectorAll('.choice').forEach((el) => el.classList.toggle('sel', +el.dataset.i === i));
  const dot = $app.querySelector(`.qgrid .qdot[data-q="${run.qi}"]`); if (dot) dot.classList.add('ans');
}

function toggleFlag() {
  const it = curItem();
  if (run.flags[it.id]) delete run.flags[it.id]; else run.flags[it.id] = 1;
  persistRun();
  const el = document.getElementById('flag'); el.classList.toggle('on', !!run.flags[it.id]); el.textContent = run.flags[it.id] ? 'Marked' : 'Mark for review';
  const dot = $app.querySelector(`.qgrid .qdot[data-q="${run.qi}"]`); if (dot) dot.classList.toggle('flag', !!run.flags[it.id]);
}

function goTo(qi) {
  const b = run.session.blocks[run.bi];
  if (qi < 0 || qi >= b.items.length) return;
  leaveQuestion(); run.qi = qi; persistRun(); question();
}

function next() {
  const b = run.session.blocks[run.bi];
  if (run.qi < b.items.length - 1) goTo(run.qi + 1); else review();
}

// The last stop before a section is handed in: what is blank, what is marked, and the clock still running.
function review() {
  leaveQuestion(); persistRun();
  run.onReview = true;
  const b = run.session.blocks[run.bi];
  const left = (run.deadline - Date.now()) / 1000;
  const blank = b.items.length - answeredIn(b), marked = b.items.filter((x) => run.flags[x.id]).length;
  $app.innerHTML = `<main class="wrap session">
    ${sessionBar(b, b.name, 'Review', left)}
    <div class="track time"><div id="timebar" style="width:${Math.max(0, 100 - (100 * left) / b.seconds)}%"></div></div>
    <section class="card"><h2>Check your answers</h2>
      <p class="lead">${blank ? `${blank} ${blank === 1 ? 'question is' : 'questions are'} blank.` : 'Every question is answered.'}${marked ? ` ${marked} marked for review.` : ''}</p>
      <p>${blank ? 'A blank is always wrong, so pick an answer for each one. ' : ''}The clock is still running. Use the time you have left: tap a number to go back to that question.</p>
      ${qMap(b)}
      <div class="navrow"><button class="ghost" id="back">Back to the last question</button><button class="primary" id="done">Finish this section</button></div>
      <p class="fine">Once you finish, you cannot come back to these questions.</p></section>
  </main>`;
  window.scrollTo(0, 0);
  $app.querySelectorAll('.qgrid .qdot').forEach((el) => el.addEventListener('click', () => { run.onReview = false; run.qi = +el.dataset.q; persistRun(); question(); }));
  document.getElementById('back').addEventListener('click', () => { run.onReview = false; question(); });
  document.getElementById('done').addEventListener('click', () => endBlock(false));
}

// ---------- leaving the page ----------
// Switching tabs or apps, or clicking into another window, is timed and counted. The clock never stops.
const AWAY_MIN_MS = 2000;
const timedNow = () => !!run && Number.isFinite(run.deadline) && Date.now() < run.deadline;
function awayStart() { if (!timedNow() || run.awayAt) return; run.awayAt = Date.now(); persistRun(); }
function awayEnd() {
  if (!run || !run.awayAt) return;
  const ms = Date.now() - run.awayAt; run.awayAt = null;
  if (ms >= AWAY_MIN_MS) { run.away.n++; run.away.ms += ms; }
  persistRun();
  if (ms >= AWAY_MIN_MS) awayNote(ms);
}
function awayNote(ms) {
  const main = $app.querySelector('main.session'); if (!main) return;
  const old = main.querySelector('.awaynote'); if (old) old.remove();
  const el = document.createElement('p'); el.className = 'awaynote'; el.setAttribute('role', 'status');
  el.textContent = `You left this page for ${clock(ms / 1000)}. The clock kept running. Times away this session: ${run.away.n}. This is saved with your result.`;
  main.insertBefore(el, main.children[1] || null);
}
document.addEventListener('visibilitychange', () => (document.hidden ? awayStart() : awayEnd()));
window.addEventListener('blur', awayStart);
window.addEventListener('focus', awayEnd);
window.addEventListener('pagehide', awayStart);

function endBlock(timeUp) {
  stopTicker();
  if (document.querySelector('.qcard')) leaveQuestion();
  run.onReview = false; run.awayAt = null; run.flags = {};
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
  result.away = { n: run.away.n, seconds: Math.round(run.away.ms / 1000) };
  const id = run.session.seed;
  const summary = recordResult(state, result, id, seenKeysOf(run.session));
  // Signed in: save it to the account now. If that fails (offline), the next visit sends it.
  if (state.owner && signedIn !== false) rpc('sq_log', { p_summaries: [summary] }).catch(() => {});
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
  const paceNote = r.unanswered ? `${r.unanswered} ${r.unanswered === 1 ? 'question was' : 'questions were'} left blank. On test day, fill in a guess for every question before the clock ends: a blank is always wrong.`
    : share < 0.6 && r.correct < r.n ? `You finished in ${clock(r.secondsUsed)} of ${clock(r.secondsAllowed)}. You had time to spare, so slow down a little and check each answer.`
    : `You used ${clock(r.secondsUsed)} of ${clock(r.secondsAllowed)}.`;
  const miss = r.misses.map((m) => {
    const p = passageOf(m.passage);
    return `<article class="miss"><p class="tag">${esc(SECTION[m.section].name)} · ${esc(m.skill ? skillName(m.skill) : TYPE_NAMES[m.type] || mathName(m.type))}</p>
      ${p ? `<details><summary>${p.title ? 'Passage: ' + esc(p.title) : 'Show the passage'}</summary>${passageBody(p)}</details>` : ''}
      <div class="stemwrap">${stemHtml(m)}</div>
      <ul class="rev">${m.choices.map((c, i) => `<li class="${i === m.answer ? 'right' : i === m.pick ? 'wrong' : ''}"><span class="letter">${LETTERS[i]}</span><span>${choiceHtml(m, c)}${i === m.answer ? ' <em>correct</em>' : i === m.pick ? ' <em>your answer</em>' : ''}</span></li>`).join('')}</ul>
      ${m.pick == null ? '<p class="fine">Not answered.</p>' : ''}<p class="why">${whyHtml(m)}</p></article>`;
  }).join('');
  $app.innerHTML = `<main class="wrap">
    <section class="card hero"><p class="eyebrow">${timeUp ? 'Time is up' : 'Finished'}</p><h1 class="scoreline">${r.correct} <span>of ${r.n}</span></h1><p>${paceNote}</p>${r.away && r.away.n ? `<p class="awayline">You left the page ${r.away.n} ${r.away.n === 1 ? 'time' : 'times'}, for ${clock(r.away.seconds)} in all. On test day there is only the booklet in front of you, so practise the same way.</p>` : ''}${rows}
      <button class="primary big" data-act="home">Done</button></section>
    ${coachBlock(state.sessions, { title: 'Your coaching' })}
    ${r.misses.length ? `<h3>Your misses (${r.misses.length})</h3>${miss}<button class="primary big" data-act="home">Done</button>` : '<p class="lead">No misses. Nothing to review.</p>'}
  </main>`;
  window.scrollTo(0, 0);
  bind();
}

// ---------- fix your misses ----------
// After a test section: (1) each missed question again, ending on the right answer; (2) new questions on
// each kind that was missed, until 4 of the last 5 are right. Untimed, with the reason shown after every answer.
const FIX_NEED = 4, FIX_WINDOW = 5, FIX_CAP = 40;
const fixMastered = (h) => h.length >= FIX_NEED && h.slice(-FIX_WINDOW).filter(Boolean).length >= FIX_NEED;
function fixPending() {
  const done = new Set(state.sessions.filter((x) => x.kind.startsWith('fix:')).map((x) => x.kind.slice(4))), got = new Set();
  return state.sessions.filter((x) => (x.kind.startsWith('diag:') || x.kind.startsWith('test:')) && x.correct < x.n && !done.has(x.kind) && !got.has(x.kind) && got.add(x.kind));
}
const kindTitle = (kind) => { const p = kind.split(':'); return p[0] === 'diag' ? `Diagnostic: ${SECTION[p[1]].name}` : `${(data.forms.find((f) => f.id === p[1]) || {}).name || 'Practice test'}: ${SECTION[p[2]].name}`; };
const fixSkillsOf = (sum) => Object.entries(sum.byType || {}).filter(([k, v]) => SKILLS[k] && v.correct < v.n).map(([k, v]) => ({ skill: k, missed: v.n - v.correct })).sort((a, b) => b.missed - a.missed);
const fixMisses = (kind) => { const r = state.results.filter((x) => x.kind === kind).pop(); return (r && r.misses) || []; };

function fixCard() {
  const pend = fixPending();
  if (!pend.length) return '';
  const rows = pend.map((x) => { const f = (state.fix || {})[x.kind], sk = fixSkillsOf(x), left = f ? f.skills.filter((s) => !s.done).length : sk.length;
    return `<li class="next"><span>${esc(kindTitle(x.kind))}<br><span class="fine">${x.n - x.correct} missed · ${f ? `${left} of ${f.skills.length} kinds of question still to fix` : `${sk.length} ${sk.length === 1 ? 'kind' : 'kinds'} of question`}</span></span>
      <span><button class="link" data-act="fix" data-kind="${esc(x.kind)}">${f ? 'Keep going' : 'Start'}</button></span></li>`; }).join('');
  return `<section class="card"><p class="eyebrow">Optional</p><h3>Fix your misses</h3>
    <p>See each question you missed again, then answer new ones of the same kind until you get ${FIX_NEED} of ${FIX_WINDOW} right. No clock.</p>
    <ul class="steps">${rows}</ul></section>`;
}

function fixStart(kind) {
  stopTicker();
  const sum = fixPending().find((x) => x.kind === kind);
  if (!sum) return home();
  state.fix ||= {};
  if (!state.fix[kind]) {
    state.fix[kind] = { ms: 0, ack: 0, ackRight: 0, draw: 0, used: [], cur: null, queue: [],
      skills: fixSkillsOf(sum).map((x) => ({ ...x, hist: [], n: 0, correct: 0, tipSeen: false, done: false })) };
    save(state);
  }
  fixStep(kind);
}

function fixStep(kind) {
  const f = state.fix[kind], misses = fixMisses(kind);
  if (f.ack < misses.length) return fixQuestion(kind, misses[f.ack], { part: `Part 1 · missed question ${f.ack + 1} of ${misses.length}`, note: 'You missed this one. Try it again.',
    record: (ok) => { f.ack++; if (ok) f.ackRight++; } });
  const sk = f.skills.find((x) => !x.done);
  if (!sk) return fixDone(kind);
  if (!sk.tipSeen) return fixTip(kind, sk);
  if (!f.cur) {
    if (!f.queue.length) { f.queue = fixBatch(sk.skill, `${state.id}:fix:${kind}:${sk.skill}:${f.draw++}`, data, [...state.seen, ...f.used]); f.used.push(...new Set(f.queue.map((x) => x.key))); }
    f.cur = f.queue.shift(); save(state);
  }
  const marks = sk.hist.slice(-FIX_WINDOW).map((x) => (x ? '<b class="ok">✓</b>' : '<b class="no">✗</b>')).join('') || '<span class="fine">none yet</span>';
  fixQuestion(kind, f.cur, { part: `Part 2 · ${esc(skillName(sk.skill))}`, note: `Get ${FIX_NEED} of your last ${FIX_WINDOW} right to finish this kind. Last answers: ${marks}`,
    record: (ok) => { sk.hist.push(ok ? 1 : 0); sk.n++; if (ok) sk.correct++; f.cur = null;
      if (fixMastered(sk.hist)) sk.done = true; else if (sk.n >= FIX_CAP) { sk.done = true; sk.stuck = true; }
      if (sk.done) f.queue = []; } });
}

function fixTip(kind, sk) {
  const f = state.fix[kind], i = f.skills.indexOf(sk);
  $app.innerHTML = `<main class="wrap narrow"><p class="eyebrow">Fix your misses · ${esc(kindTitle(kind))} · kind ${i + 1} of ${f.skills.length}</p><h1>${esc(skillName(sk.skill))}</h1>
    <section class="card"><p class="lead">You missed ${sk.missed} of these.</p><p class="why">${esc(SKILLS[sk.skill].tip)}</p>
      <p>Now new questions of this kind, one at a time. You will see why after each one. This kind is finished when you get ${FIX_NEED} of your last ${FIX_WINDOW} right.</p>
      <div class="row"><button class="primary big" id="go">Start</button><button class="ghost" data-act="home">Save and stop</button></div></section></main>`;
  document.getElementById('go').addEventListener('click', () => { sk.tipSeen = true; save(state); fixStep(kind); });
  window.scrollTo(0, 0); bind();
}

// One untimed question. The first pick is what counts. After a wrong pick the right answer and the
// reason are shown, and the right answer has to be tapped before the next question.
function fixQuestion(kind, it, { part, note, record }) {
  const passage = passageOf(it.passage), t0 = Date.now(), f = state.fix[kind];
  let first = null;
  $app.innerHTML = `<main class="wrap session">
    <header class="sbar"><span class="sec">Fix your misses</span><span class="qn">${part}</span><button class="link" data-act="home">Save and stop</button></header>
    <p class="fixnote">${note}</p>
    ${passage ? `<article class="passage">${passage.title ? `<h4>${esc(passage.title)}</h4>` : ''}${passageBody(passage)}</article>` : ''}
    <section class="qcard fixq"><div class="stemwrap">${stemHtml(it)}</div>
      <div class="choices">${it.choices.map((c, i) => `<button class="choice" data-i="${i}"><span class="letter">${LETTERS[i]}</span><span>${choiceHtml(it, c)}</span></button>`).join('')}</div>
      <div id="fb"></div><button class="primary big" id="next" hidden>Next</button></section></main>`;
  window.scrollTo(0, 0); bind();
  const btns = [...$app.querySelectorAll('.choice')], fb = document.getElementById('fb'), nextBtn = document.getElementById('next');
  const open = () => { nextBtn.hidden = false; nextBtn.focus(); };
  btns.forEach((el) => el.addEventListener('click', () => {
    const i = +el.dataset.i;
    if (first == null) {
      first = i; const ok = i === it.answer;
      f.ms += Math.min(Date.now() - t0, 600000); record(ok); save(state);
      btns[it.answer].classList.add('right'); if (!ok) el.classList.add('wrong');
      fb.innerHTML = `<p class="verdict ${ok ? 'ok' : 'no'}">${ok ? 'Correct.' : `Not this time. The answer is ${LETTERS[it.answer].toUpperCase()}.`}</p><p class="why">${whyHtml(it)}</p>${ok ? '' : '<p class="fine" id="tapmsg">Read why, then tap the correct answer to go on.</p>'}`;
      if (ok) open();
    } else if (i === it.answer && nextBtn.hidden) { const m = document.getElementById('tapmsg'); if (m) m.remove(); open(); }
  }));
  nextBtn.addEventListener('click', () => fixStep(kind));
}

function fixDone(kind) {
  const f = state.fix[kind], sec = kind.split(':').pop();
  const byType = {}; for (const x of f.skills) if (x.n) byType[x.skill] = { n: x.n, correct: x.correct, section: sec };
  const n = f.ack + f.skills.reduce((t, x) => t + x.n, 0), correct = f.ackRight + f.skills.reduce((t, x) => t + x.correct, 0);
  const secs = Math.max(1, Math.min(20000, Math.round(f.ms / 1000)));
  const result = { kind: 'fix:' + kind, n: Math.max(1, n), correct: Math.min(correct, Math.max(1, n)), unanswered: 0, secondsUsed: secs, secondsAllowed: secs, bySection: {}, byType, misses: [], away: { n: 0, seconds: 0 } };
  const summary = recordResult(state, result, `${state.id}:${localDay()}:fix:${kind}`, f.used);
  if (state.owner && signedIn !== false) rpc('sq_log', { p_summaries: [summary] }).catch(() => {});
  const rows = f.skills.map((x) => `<div class="bar-row wide"><span>${esc(skillName(x.skill))}</span><div class="bar"><div style="width:${pct(x.correct, x.n)}%"></div></div><b>${x.correct}/${x.n}</b>${x.stuck ? ' <em class="awayline">not there yet</em>' : ''}</div>`).join('');
  const stuck = f.skills.filter((x) => x.stuck);
  delete state.fix[kind]; save(state);
  const more = fixPending();
  $app.innerHTML = `<main class="wrap narrow"><section class="card hero done"><p class="eyebrow">Fixed</p><h1>${esc(kindTitle(kind))}</h1>
    <p>${f.ack ? `Your missed questions again: ${f.ackRight} of ${f.ack} right on the second try. ` : ''}New questions by kind:</p>${rows}
    ${stuck.length ? `<p class="awayline">${stuck.map((x) => esc(skillName(x.skill))).join(', ')}: ${FIX_CAP} questions without getting ${FIX_NEED} of ${FIX_WINDOW}. Ask for help with ${stuck.length === 1 ? 'this one' : 'these'} before you practise more.</p>` : ''}
    ${more.length ? `<button class="primary big" data-act="fix" data-kind="${esc(more[0].kind)}">Next: ${esc(kindTitle(more[0].kind))}</button>` : '<button class="primary big" data-act="home">Done</button>'}</section></main>`;
  window.scrollTo(0, 0); bind();
}

// ---------- coach view (only for an account marked as coach in the database) ----------
async function coachView() {
  stopTicker();
  $app.innerHTML = '<p class="loading">Loading…</p>';
  let d;
  try { d = await rpc('sq_coach', {}); } catch (e) {
    $app.innerHTML = '<main class="wrap narrow"><h1>Coach view</h1><p>This could not be loaded. Check that you are signed in and online.</p><button class="primary" data-act="home">Home</button></main>';
    return bind();
  }
  const today = localDay();
  const ago = (iso) => { const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000)); return m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };
  const didToday = new Set(d.days.filter((x) => x.day === today && x.daily > 0).map((x) => x.id));
  const people = d.learners.map((l) => `<tr><td>${esc(l.nick)}</td><td>${didToday.has(l.id) ? '<span class="yes">done</span>' : '<span class="no">not yet</span>'}</td><td>${ago(l.lastSeen)}</td><td>${esc(l.testDate || '')}</td><td>${l.paid ? 'paid' : ''}</td></tr>`).join('');
  let lastDay = '';
  const lines = d.days.map((x) => { const head = x.day !== lastDay ? `<tr class="day"><th colspan="5">${esc(x.day)}${x.day === today ? ' (today)' : ''}</th></tr>` : ''; lastDay = x.day;
    return `${head}<tr><td>${esc(x.nick)}</td><td>${x.sessions} ${x.sessions === 1 ? 'session' : 'sessions'}</td><td>${x.correct}/${x.n} (${pct(x.correct, x.n)}%)</td><td>${x.minutes} min</td><td>${x.away ? `<span class="no">left page ${x.away}× (${clock(x.awaySeconds || 0)})</span>` : ''}</td></tr>`; }).join('');
  $app.innerHTML = `<main class="wrap"><header class="top"><p class="brand">${esc(CONFIG.name)} <span>Coach view</span></p><button class="link" data-act="home">Home</button></header>
    <section class="card"><h3>Learners (${d.learners.length})</h3><div class="scroll"><table class="tbl"><thead><tr><th>Name</th><th>Today's session</th><th>Last seen</th><th>Test date</th><th></th></tr></thead><tbody>${people}</tbody></table></div>
      <p class="fine">Only people who have signed in appear here. Anyone practising without signing in is not counted.</p></section>
    <section class="card"><h3>Last 30 days</h3><div class="scroll"><table class="tbl"><tbody>${lines || '<tr><td>No sessions yet.</td></tr>'}</tbody></table></div></section>
    <button class="primary big" data-act="home">Done</button></main>`;
  window.scrollTo(0, 0); bind();
}

// ---------- wiring ----------
function bind() {
  $app.querySelectorAll('[data-act]').forEach((el) => el.addEventListener('click', () => {
    const a = el.dataset.act;
    if (a === 'start') start(el.dataset.kind);
    else if (a === 'home') home();
    else if (a === 'review') results(el.dataset.id);
    else if (a === 'fix') fixStart(el.dataset.kind);
    else if (a === 'settings') settings();
    else if (a === 'coach') coachPage();
    else if (a === 'coachview') coachView();
    else if (a === 'signin') doSignIn(el);
    else if (a === 'signout') doSignOut();
  }));
}

document.addEventListener('keydown', (e) => {
  if (!run || !document.querySelector('.qcard') || document.querySelector('.fixq')) return;
  const k = e.key.toLowerCase();
  const n = run.session.blocks[run.bi].items[run.qi].choices.length;
  const i = LETTERS.indexOf(k) >= 0 ? LETTERS.indexOf(k) : ['1', '2', '3', '4'].indexOf(k);
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (i >= 0 && i < n) choose(i);
  else if (k === 'enter' || k === 'arrowright') { e.preventDefault(); next(); }
  else if (k === 'arrowleft') { e.preventDefault(); goTo(run.qi - 1); }
});

boot();
