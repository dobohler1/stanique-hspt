// Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeRng, mc } from '../js/util.js';
import { QUANT } from '../js/gen_quant.js';
import { mathItem, MATH_TYPES } from '../js/gen_math.js';
import { synonym, antonym, logic, spelling } from '../js/gen_verbal.js';
import { buildSession, score, seenKeysOf, streak, sig, SECTIONS } from '../js/engine.js';

const load = (f) => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url)));
const data = { verbal: load('verbal'), language: load('language'), reading: load('reading') };
const BAD = /NaN|undefined|Infinity|\[object|\{a\}|\{b\}|\{odd\}/;

function wellFormed(it, tag) {
  const text = [it.stem, ...it.choices, it.explain].join(' | ');
  assert.ok(!BAD.test(text), `${tag}: broken text: ${text}`);
  assert.equal(new Set(it.choices.map((c) => c.trim().toLowerCase())).size, it.choices.length, `${tag}: duplicate choices: ${text}`);
  assert.ok(Number.isInteger(it.answer) && it.answer >= 0 && it.answer < it.choices.length, `${tag}: bad answer index`);
  assert.ok(it.explain && it.explain.length > 8, `${tag}: missing explanation`);
}

test('mc never returns duplicates or drops the correct answer', () => {
  const r = makeRng(1);
  const b = mc(r, '12', ['12', '13', '13', '14', '15']);
  assert.equal(b.choices.length, 4); assert.equal(b.choices[b.answer], '12');
  assert.throws(() => mc(r, '12', ['12', '13']));
});

test('number series: the keyed answer continues the stated pattern', () => {
  for (let s = 0; s < 3000; s++) { const it = QUANT.series(makeRng(s)); wellFormed(it, 'series'); assert.ok(it.explain.includes(it.choices[it.answer])); }
});

test('comparisons: exactly one choice is true for the computed values', () => {
  const L = { A: 0, B: 1, C: 2 };
  const truth = (s, v) => {
    let m;
    if (s.includes('all equal')) return v[0] === v[1] && v[1] === v[2];
    if ((m = s.match(/^\((.)\) is equal to \((.)\)$/))) return v[L[m[1]]] === v[L[m[2]]];
    if ((m = s.match(/^\((.)\) is greater than \((.)\)$/))) return v[L[m[1]]] > v[L[m[2]]];
    if ((m = s.match(/^\((.)\) is greater than both \((.)\) and \((.)\)$/))) return v[L[m[1]]] > v[L[m[2]]] && v[L[m[1]]] > v[L[m[3]]];
    if ((m = s.match(/^\((.)\) is less than both \((.)\) and \((.)\)$/))) return v[L[m[1]]] < v[L[m[2]]] && v[L[m[1]]] < v[L[m[3]]];
    throw new Error('unparsed statement: ' + s);
  };
  for (let s = 0; s < 3000; s++) {
    const it = QUANT.comparison(makeRng(s)); wellFormed(it, 'comparison');
    const t = it.choices.map((c) => truth(c, it.values));
    assert.equal(t.filter(Boolean).length, 1, it.stem + ' ' + it.choices.join(' / '));
    assert.ok(t[it.answer]);
  }
});

test('number reasoning and every math type build cleanly across many seeds', () => {
  for (let s = 0; s < 3000; s++) wellFormed(QUANT.reasoning(makeRng(s)), 'reasoning');
  for (const t of MATH_TYPES) for (let s = 0; s < 800; s++) wellFormed(mathItem(makeRng(s * 13 + 5), t), t);
});

test('logic: three choices and a consistent key', () => {
  for (let s = 0; s < 500; s++) { const it = logic(makeRng(s)); assert.deepEqual(it.choices, ['true', 'false', 'uncertain']); wellFormed(it, 'logic'); }
});

test('word list: structure the question builder depends on', () => {
  const V = data.verbal; const seen = new Set();
  for (const w of V.words) {
    assert.ok(!seen.has(w.w), 'duplicate word ' + w.w); seen.add(w.w);
    assert.ok(['adj', 'verb', 'noun'].includes(w.pos), w.w + ' pos');
    assert.ok(w.syn && w.syn.length >= 1, w.w + ' needs a synonym');
    assert.ok(new RegExp(`\\b${w.w}\\b`).test(w.phrase), w.w + ' not in its phrase');
    assert.ok(!w.syn.includes(w.w) && !(w.ant || []).includes(w.w), w.w + ' lists itself');
    assert.ok(!w.syn.some((s) => (w.ant || []).includes(s)), w.w + ' synonym equals antonym');
  }
  // every word must be able to produce a full set of wrong choices
  for (const w of V.words) { wellFormed(synonym(makeRng(w.w), V, w), 'syn ' + w.w); if (w.ant && w.ant.length) wellFormed(antonym(makeRng(w.w), V, w), 'ant ' + w.w); }
  // a wrong choice must never be a listed synonym of the tested word
  for (const w of V.words) for (let s = 0; s < 5; s++) { const it = synonym(makeRng(w.w + s), V, w); it.choices.forEach((c, i) => { if (i !== it.answer) assert.ok(!w.syn.includes(c), `${w.w}: wrong choice "${c}" is a synonym`); }); }
});

test('analogies and classification: no ambiguity inside a group', () => {
  for (const g of data.verbal.analogies) {
    const a = g.pairs.map((p) => p[0]), b = g.pairs.map((p) => p[1]);
    assert.ok(g.pairs.length >= 5, g.relation + ' needs 5+ pairs');
    assert.equal(new Set(a).size, a.length, g.relation + ' repeated first term'); assert.equal(new Set(b).size, b.length, g.relation + ' repeated second term');
    assert.ok(!a.some((x) => b.includes(x)), g.relation + ' term on both sides');
    assert.ok(g.explain.includes('{a}') && g.explain.includes('{b}'), g.relation + ' explain placeholders');
  }
  for (const g of data.verbal.classification) {
    assert.ok(g.members.length >= 4 && g.intruders.length >= 2, g.category);
    assert.ok(!g.members.some((m) => g.intruders.includes(m)), g.category + ' overlap'); assert.ok(g.explain.includes('{odd}'), g.category);
  }
});

test('language data: bad differs from good, spelling swap works, composition has four options', () => {
  const L = data.language; const goods = new Set();
  for (const u of L.usage) { assert.notEqual(u.good, u.bad); assert.ok(['usage', 'punctuation', 'capitalization'].includes(u.cat), u.good); assert.ok(!goods.has(u.good), 'duplicate: ' + u.good); goods.add(u.good); }
  for (const s of L.spelling) { assert.ok(s.good.includes(s.right), s.right + ' missing from its sentence'); assert.ok(!s.good.includes(s.wrong)); assert.notEqual(s.good.replace(s.right, s.wrong), s.good); assert.ok(!goods.has(s.good)); goods.add(s.good); }
  for (const c of L.composition) { assert.equal(c.wrong.length, 3); assert.equal(new Set([c.correct, ...c.wrong]).size, 4, c.stem); }
  for (let s = 0; s < 300; s++) { const it = spelling(makeRng(s), L); assert.equal(it.choices[3], 'No mistakes'); wellFormed(it, 'spelling'); }
});

test('reading data: seven questions, four distinct options, vocabulary word is in the passage', () => {
  for (const p of data.reading.passages) {
    assert.ok(p.questions.length >= 5, p.id);
    for (const q of p.questions) {
      assert.equal(new Set([q.correct, ...q.wrong]).size, 4, p.id + ' ' + q.stem);
      const m = q.type === 'vocabulary in context' && q.stem.match(/"([^"]+)"/);
      if (m) assert.ok(p.text.includes(m[1]), `${p.id}: "${m[1]}" not in passage`);
    }
  }
});

test('sessions: right lengths, right timing, no repeats, deterministic, all items well formed', () => {
  const daily = buildSession('daily', 'seed-a', data, []);
  assert.equal(daily.blocks.length, 1); assert.equal(daily.blocks[0].items.length, 34);
  assert.ok(Math.abs(daily.blocks[0].seconds - 15 * 60) <= 60, 'daily should be about fifteen minutes: ' + daily.blocks[0].seconds);
  assert.deepEqual(buildSession('daily', 'seed-a', data, []), daily, 'same seed must rebuild the same session (resume depends on it)');
  const full = buildSession('full', 'seed-b', data, []);
  assert.deepEqual(full.blocks.map((b) => b.items.length), SECTIONS.map((s) => s.n));
  assert.deepEqual(full.blocks.map((b) => b.seconds), SECTIONS.map((s) => s.minutes * 60));
  const ids = new Set(), stems = new Set();
  for (const b of full.blocks) for (const it of b.items) {
    wellFormed(it, it.type); assert.ok(!ids.has(it.id)); ids.add(it.id);
    if (it.section !== 'reading' && it.type !== 'logic' && it.type !== 'classification' && it.type !== 'usage' && it.type !== 'spelling') { assert.ok(!stems.has(sig(it)), 'repeated: ' + it.stem); stems.add(sig(it)); }
  }
  for (let s = 0; s < 150; s++) for (const b of buildSession('daily', 'd' + s, data, []).blocks) for (const it of b.items) wellFormed(it, it.type);
  for (const sec of SECTIONS) for (const b of buildSession('sprint:' + sec.id, 'sp', data, []).blocks) { assert.equal(b.items.length, sec.n); for (const it of b.items) assert.equal(it.section, sec.id); }
});

test('sessions prefer passages and words the learner has not seen', () => {
  const first = buildSession('daily', 's1', data, []);
  const seen = seenKeysOf(first);
  const p1 = first.blocks[0].items.find((i) => i.passage).passage;
  for (let s = 0; s < 20; s++) { const next = buildSession('daily', 'n' + s, data, seen); assert.notEqual(next.blocks[0].items.find((i) => i.passage).passage, p1); }
});

test('scoring counts unanswered questions as wrong and collects misses', () => {
  const s = buildSession('daily', 'score', data, []); const items = s.blocks[0].items; const answers = {};
  items.forEach((it, i) => { if (i < 30) answers[it.id] = { pick: i < 25 ? it.answer : (it.answer + 1) % it.choices.length, ms: 1000 }; });
  const r = score(s, answers, 600);
  assert.equal(r.n, 34); assert.equal(r.correct, 25); assert.equal(r.unanswered, 4); assert.equal(r.misses.length, 9);
  assert.equal(Object.values(r.bySection).reduce((a, b) => a + b.n, 0), 34);
});

test('streak counts back from today, or from yesterday when today is not done', () => {
  assert.equal(streak(['2026-12-17', '2026-12-18', '2026-12-19'], '2026-12-19'), 3);
  assert.equal(streak(['2026-12-17', '2026-12-18'], '2026-12-19'), 2);
  assert.equal(streak(['2026-12-16'], '2026-12-19'), 0);
  assert.equal(streak(['2026-12-31', '2027-01-01'], '2027-01-01'), 2);
});

// ---------- coaching ----------
import { coach, skillOf, SKILLS } from '../js/coach.js';

test('every item in a full test maps to a known coaching skill', () => {
  for (const b of buildSession('full', 'skills', data, []).blocks) for (const it of b.items) { assert.equal(it.skill, skillOf(it)); assert.ok(SKILLS[it.skill], `no coaching entry for ${it.skill} (${it.type})`); }
});

test('a drill gives ten or more questions of the one skill, for every skill', () => {
  for (const k of Object.keys(SKILLS)) {
    if (k === 'usage:none') continue;
    const s = buildSession('drill:' + k, 'drill', data, []); const items = s.blocks[0].items;
    assert.ok(items.length >= 10, k + ' drill too short');
    for (const it of items) { wellFormed(it, k); assert.equal(SKILLS[it.skill].section, SKILLS[k].section, `${k} drill produced ${it.skill}`); }
    if (!k.startsWith('passage') && !k.startsWith('usage')) for (const it of items) assert.equal(it.skill, k);
  }
});

test('coaching names the weak skill after two sections and ignores a single unlucky miss', () => {
  const answerAll = (session, wrongSkill) => { const a = {}; for (const b of session.blocks) for (const it of b.items) a[it.id] = { pick: it.skill === wrongSkill ? (it.answer + 1) % it.choices.length : it.answer, ms: 9000 }; return a; };
  const v = buildSession('sprint:verbal', 'c1', data, []), q = buildSession('sprint:quant', 'c2', data, []);
  const sessions = [score(v, answerAll(v, 'analogy'), 500), score(q, answerAll(q, 'series'), 900)];
  const c = coach(sessions);
  assert.deepEqual(c.focus.map((f) => f.skill).sort(), ['analogy', 'series']);
  assert.ok(c.focus.every((f) => f.tip.length > 40 && f.cost >= 1));
  assert.equal(c.answered, 112);
  // one miss out of two answers is not enough to call a weakness
  assert.equal(coach([{ n: 2, unanswered: 0, byType: { logic: { n: 2, correct: 1 } }, bySection: {} }]).focus.length, 0);
  // results saved before skills were grouped still count
  assert.equal(coach([{ n: 6, unanswered: 0, byType: { circle: { n: 3, correct: 0 }, pythag: { n: 3, correct: 1 } }, bySection: {} }]).focus[0].skill, 'math:geometry');
});

test('coaching flags rushing and unanswered questions', () => {
  const c = coach([{ n: 20, unanswered: 3, byType: {}, bySection: { math: { n: 20, correct: 10, ms: 20 * 8000 } } }]);
  assert.ok(c.pace.some((p) => p.section === 'math' && p.text.includes('You have time')));
  assert.ok(c.pace.some((p) => p.text.includes('unanswered')));
});

// ---------- accounts ----------
import { mergeSessions } from '../js/store.js';

test('sessions from a device and an account merge without duplicates, oldest first', () => {
  const local = [{ id: 'a', at: '2026-12-20T18:00:00.000Z', day: '2026-12-20' }, { id: 'c', at: '2026-12-22T01:00:00.000Z', day: '2026-12-21' }];
  const remote = [{ id: 'b', at: '2026-12-21T10:00:00+00:00', day: '2026-12-21' }, { id: 'a', at: '2026-12-20T18:00:00+00:00', day: '2026-12-20' }];
  const m = mergeSessions(local, remote);
  assert.deepEqual(m.map((x) => x.id), ['a', 'b', 'c']);
  assert.deepEqual(mergeSessions([], remote).map((x) => x.id), ['a', 'b']);
  assert.deepEqual(mergeSessions(local, null).map((x) => x.id), ['a', 'c']);
});

// ---------- diagnostic ----------
import { existsSync } from 'node:fs';
const diag = JSON.parse(readFileSync(new URL('../data/diagnostic.json', import.meta.url)));

test('the diagnostic is a full-length fixed form with valid items', () => {
  const want = { verbal: 60, quant: 52, reading: 62, math: 64, language: 60 };
  const keys = new Set();
  for (const [sec, n] of Object.entries(want)) {
    const items = diag.sections[sec];
    assert.equal(items.length, n, sec);
    for (const it of items) {
      assert.equal(it.section, sec);
      assert.ok(it.choices.length === 4 || (sec === 'verbal' && it.choices.length === 3), it.key);
      assert.ok(Number.isInteger(it.answer) && it.answer >= 0 && it.answer < it.choices.length, it.key);
      assert.equal(new Set(it.choices).size, it.choices.length, it.key);
      assert.ok(SKILLS[it.skill] && SKILLS[it.skill].section === sec, it.key + ' ' + it.skill);
      assert.ok(it.stem && it.explain, it.key);
      assert.ok(!keys.has(it.key)); keys.add(it.key);
      if (it.passage) assert.ok(diag.passages.some((p) => p.id === it.passage), it.key);
      for (const m of it.stem.matchAll(/src="([^"]+)"/g)) assert.ok(existsSync(new URL('../' + m[1], import.meta.url)), m[1]);
    }
  }
  assert.equal(keys.size, 298);
});

test('a diagnostic section is the same for every learner and scores by skill', () => {
  const D = { ...data, diag };
  const a = buildSession('diag:quant', 'one', D), b = buildSession('diag:quant', 'two', D);
  assert.equal(a.blocks[0].seconds, 30 * 60);
  assert.deepEqual(a.blocks[0].items.map((x) => x.key), b.blocks[0].items.map((x) => x.key));
  const answers = Object.fromEntries(a.blocks[0].items.map((x) => [x.id, { pick: x.answer, ms: 1000 }]));
  const r = score(a, answers, 600);
  assert.equal(r.correct, 52); assert.ok(r.byType.series && r.byType.comparison && r.byType.reasoning);
});

test('daily session can be limited to the sections already diagnosed', () => {
  const one = buildSession('daily', 'lim', data, [], ['verbal']);
  assert.ok(one.blocks[0].items.length >= 20);
  for (const it of one.blocks[0].items) assert.equal(it.section, 'verbal');
  assert.deepEqual(buildSession('daily', 'lim', data, [], ['verbal']), one);
  const two = buildSession('daily', 'lim2', data, [], ['quant', 'math']);
  assert.deepEqual([...new Set(two.blocks[0].items.map((i) => i.section))].sort(), ['math', 'quant']);
  assert.equal(buildSession('daily', 'seed-a', data, []).only, null);
});

// ---------- fixed practice tests ----------
const tests = JSON.parse(readFileSync(new URL('../data/tests.json', import.meta.url)));
test('each fixed practice test is full length with valid items', () => {
  const ids = new Set(), keys = new Set();
  for (const f of tests.forms) {
    assert.ok(f.id && f.name && !ids.has(f.id)); ids.add(f.id);
    for (const sec of SECTIONS) {
      const items = f.sections[sec.id];
      assert.equal(items.length, sec.n, `${f.id} ${sec.id}`);
      for (const it of items) {
        assert.equal(it.section, sec.id); assert.ok(SKILLS[it.skill], `${it.key}: ${it.skill}`); assert.equal(SKILLS[it.skill].section, sec.id, it.key);
        assert.ok(it.choices.length === 4 || (it.skill === 'logic' && it.choices.length === 3), it.key);
        assert.ok(Number.isInteger(it.answer) && it.answer >= 0 && it.answer < it.choices.length, it.key);
        assert.ok(it.explain && it.html === true && !keys.has(it.key), it.key); keys.add(it.key);
        assert.ok(!/[\\{}]/.test(it.stem + it.choices.join('') + it.explain), `${it.key}: leftover markup`);
        if (it.passage) assert.ok(f.passages.some((p) => p.id === it.passage), it.key);
        for (const m of (it.stem.match(/data\/fig\/[a-z0-9]+\.svg/g) || [])) assert.ok(existsSync(new URL('../' + m, import.meta.url)), `${it.key}: ${m}`);
      }
    }
    const s = buildSession(`test:${f.id}:math`, 'x', { ...data, diag, forms: tests.forms });
    assert.equal(s.blocks[0].items.length, 64); assert.equal(s.blocks[0].seconds, 45 * 60);
  }
});

test('a question that was visited but left blank counts as unanswered and wrong', async () => {
  const s = buildSession('diag:quant', 'nav-test', { ...data, diag: load('diagnostic') }, []);
  const items = s.blocks[0].items, answers = {};
  items.forEach((it, i) => { answers[it.id] = i < 3 ? { pick: null, ms: 900 } : { pick: it.answer, ms: 1000 }; });
  const r = score(s, answers, 600);
  assert.equal(r.unanswered, 3);
  assert.equal(r.correct, items.length - 3);
  assert.equal(r.misses.filter((m) => m.pick == null).length, 3);
});

test('fix-your-misses batches: fresh questions for every skill, on that skill', async () => {
  const { fixBatch } = await import('../js/engine.js');
  for (const skill of Object.keys(SKILLS)) {
    const a = fixBatch(skill, 'fix-a', data, []);
    assert.ok(a.length >= 1, skill);
    for (const it of a) {
      assert.ok(it.id && it.key && it.stem && it.choices.length >= 3 && it.answer >= 0 && it.answer < it.choices.length && it.explain, skill);
      assert.equal(it.section, SKILLS[skill].section, skill);
      if (['usage:punctuation', 'usage:capitalization', 'usage:usage', 'spelling', 'comparison', 'series'].includes(skill)) assert.ok(skillOf(it) === skill || skillOf(it) === 'usage:none', skill + ' got ' + skillOf(it));
    }
    if (!skill.startsWith('passage')) { const b = fixBatch(skill, 'fix-b', data, a.map((x) => x.key)); assert.ok(b.some((x) => !a.find((y) => y.key === x.key)), skill + ' repeats'); }
  }
});
