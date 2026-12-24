// Session assembly and scoring. Pure functions: no DOM, no storage, so everything here is testable in Node.
import { makeRng } from './util.js';
import { QUANT } from './gen_quant.js';
import { mathItem, MATH_TYPES } from './gen_math.js';
import { skillOf, SKILLS, mathTypesIn } from './coach.js';
import { synonym, antonym, analogy, classification, logic, usage, spelling, composition, passageItems, phraseVocab } from './gen_verbal.js';

// The real test: 298 questions in 141 minutes.
export const SECTIONS = [
  { id: 'verbal', name: 'Verbal Skills', n: 60, minutes: 16 },
  { id: 'quant', name: 'Quantitative Skills', n: 52, minutes: 30 },
  { id: 'reading', name: 'Reading', n: 62, minutes: 25 },
  { id: 'math', name: 'Mathematics', n: 64, minutes: 45 },
  { id: 'language', name: 'Language', n: 60, minutes: 25 },
];
export const SECTION = Object.fromEntries(SECTIONS.map((s) => [s.id, s]));
export const secondsPer = (id) => (SECTION[id].minutes * 60) / SECTION[id].n;

export const TYPE_NAMES = {
  synonym: 'Synonyms', antonym: 'Antonyms', analogy: 'Analogies', classification: 'Classification', logic: 'Logic',
  series: 'Number series', reasoning: 'Number reasoning', comparison: 'Comparisons',
  passage: 'Passage questions', vocabulary: 'Vocabulary',
  usage: 'Usage, punctuation, capitals', spelling: 'Spelling', composition: 'Composition',
};

// How each section's questions split by type on the real test (approximate), as weights.
const MIX = {
  verbal: [['synonym', 15], ['classification', 16], ['analogy', 10], ['logic', 10], ['antonym', 9]],
  quant: [['series', 18], ['comparison', 17], ['reasoning', 17]],
  language: [['usage', 40], ['spelling', 10], ['composition', 10]],
};

function split(mix, n) {
  const total = mix.reduce((s, [, w]) => s + w, 0);
  const out = mix.map(([t, w]) => [t, Math.floor((n * w) / total)]);
  let left = n - out.reduce((s, [, c]) => s + c, 0);
  for (let i = 0; left > 0; i = (i + 1) % out.length, left--) out[i][1]++;
  return out;
}

// Two generated items are the same question only if the stem and the set of choices both match.
export const sig = (it) => it.stem + '|' + it.choices.slice().sort().join('|');

// Draw one item, preferring content the learner has not seen and never repeating within a session.
function fresh(make, used, seen, tries = 40) {
  let fallback = null;
  for (let i = 0; i < tries; i++) {
    const it = make();
    const k = it.key || sig(it);
    if (used.has(k)) continue;
    if (!fallback) fallback = it;
    if (!seen.has(k)) { used.add(k); return it; }
  }
  if (fallback) { used.add(fallback.key || sig(fallback)); return fallback; }
  return make();
}

function buildSection(id, n, rng, data, seen, used) {
  const { verbal: V, language: L, reading: R } = data;
  const items = [];
  if (id === 'verbal') {
    const makers = { synonym: () => synonym(rng, V), antonym: () => antonym(rng, V), analogy: () => analogy(rng, V), classification: () => classification(rng, V), logic: () => logic(rng) };
    for (const [t, c] of split(MIX.verbal, n)) for (let i = 0; i < c; i++) items.push(fresh(makers[t], used, seen));
    return rng.shuffle(items);
  }
  if (id === 'quant') {
    for (const [t, c] of split(MIX.quant, n)) for (let i = 0; i < c; i++) items.push(fresh(() => QUANT[t](rng), used, seen));
    return rng.shuffle(items);
  }
  if (id === 'math') {
    let types = [];
    while (types.length < n) types = types.concat(rng.shuffle(MATH_TYPES));
    for (const t of types.slice(0, n)) items.push(fresh(() => mathItem(rng, t), used, seen));
    return items;
  }
  if (id === 'language') {
    const makers = { usage: () => usage(rng, L), spelling: () => spelling(rng, L), composition: () => composition(rng, L) };
    // grouped by type, the way the real section runs
    for (const [t, c] of split(MIX.language, n)) for (let i = 0; i < c; i++) items.push(fresh(makers[t], used, seen));
    return items;
  }
  if (id === 'reading') {
    // about two thirds passage questions, then vocabulary
    const perPassage = R.passages[0].questions.length;
    let nPass = Math.max(n >= 5 ? 1 : 0, Math.round((n * 40) / 62 / perPassage));
    nPass = Math.min(nPass, R.passages.length);
    const order = rng.shuffle(R.passages);
    const unseen = order.filter((p) => !seen.has('p:' + p.id) && !used.has('p:' + p.id));
    const rest = order.filter((p) => !unseen.includes(p) && !used.has('p:' + p.id));
    for (const p of [...unseen, ...rest].slice(0, nPass)) {
      used.add('p:' + p.id);
      const qs = passageItems(rng, p);
      for (const q of qs) { if (items.length < n) items.push({ ...q, key: 'p:' + p.id }); }
    }
    while (items.length < n) items.push(fresh(() => phraseVocab(rng, V), used, seen));
    return items;
  }
  throw new Error('unknown section ' + id);
}

// Ten questions on one coaching skill.
function drillItems(skill, n, rng, data, seen, used) {
  const { verbal: V, language: L, reading: R } = data;
  if (!SKILLS[skill]) throw new Error('unknown skill ' + skill);
  const many = (make) => Array.from({ length: n }, () => fresh(make, used, seen));
  if (skill.startsWith('math:')) { const types = mathTypesIn(skill.slice(5)); return many(() => mathItem(rng, rng.pick(types))); }
  if (skill.startsWith('passage') ) {
    // passage skills are practised on whole passages: two the learner has not seen, if any are left
    const order = rng.shuffle(R.passages); const unseen = order.filter((p) => !seen.has('p:' + p.id));
    return [...unseen, ...order.filter((p) => !unseen.includes(p))].slice(0, 2).flatMap((p) => passageItems(rng, p).map((q) => ({ ...q, key: 'p:' + p.id })));
  }
  if (skill.startsWith('usage')) { const cat = skill.split(':')[1]; return many(() => usage(rng, L, ['usage', 'punctuation', 'capitalization'].includes(cat) ? cat : null)); }
  const makers = { synonym: () => synonym(rng, V), antonym: () => antonym(rng, V), analogy: () => analogy(rng, V), classification: () => classification(rng, V), logic: () => logic(rng),
    series: () => QUANT.series(rng), reasoning: () => QUANT.reasoning(rng), comparison: () => QUANT.comparison(rng),
    vocabulary: () => phraseVocab(rng, V), spelling: () => spelling(rng, L), composition: () => composition(rng, L) };
  return many(makers[skill]);
}

// A few fresh questions on one skill, for the fix-your-misses loop. Passage skills come as one
// passage with its questions of that kind (or all of them, if it has none of that kind).
export function fixBatch(skill, seed, data, seenKeys = []) {
  const rng = makeRng(String(seed)), seen = new Set(seenKeys), used = new Set();
  const isPassage = skill.startsWith('passage');
  let items = drillItems(skill, isPassage ? 1 : 5, rng, data, seen, used);
  if (isPassage) {
    items = items.filter((x) => x.passage === items[0].passage);
    const own = items.filter((x) => skillOf(x) === skill);
    if (own.length) items = own;
  }
  return items.map((it, i) => ({ ...it, id: `${seed}#${i}`, key: it.key || sig(it) }));
}

const DAILY = { verbal: 8, quant: 6, reading: 8, math: 6, language: 6 };

/**
 * kind: 'daily' | 'sprint:<section>' | 'full'
 * Returns { kind, seed, blocks: [{ section, name, seconds, items }] }.
 * A block is timed as a unit, like a section of the real test.
 */
export function buildSession(kind, seed, data, seenKeys = [], only = null) {
  const rng = makeRng(String(seed));
  const seen = new Set(seenKeys), used = new Set();
  const blocks = [];
  if (kind === 'daily') {
    let items = [], seconds = 0;
    // `only` limits the session to some sections (those already diagnosed), scaled up to a useful length.
    const secs = only && only.length ? SECTIONS.filter((s) => only.includes(s.id)) : SECTIONS;
    const base = secs.reduce((t, s) => t + DAILY[s.id], 0), k = Math.min(3, 34 / base);
    for (const s of secs) {
      const part = buildSection(s.id, Math.min(s.n, Math.round(DAILY[s.id] * k)), rng, data, seen, used);
      items = items.concat(part); seconds += part.length * secondsPer(s.id);
    }
    blocks.push({ section: 'mixed', name: "Today's session", seconds: Math.round(seconds / 30) * 30, items });
  } else if (kind.startsWith('sprint:')) {
    const s = SECTION[kind.slice(7)];
    blocks.push({ section: s.id, name: s.name, seconds: s.minutes * 60, items: buildSection(s.id, s.n, rng, data, seen, used) });
  } else if (kind === 'full') {
    for (const s of SECTIONS) blocks.push({ section: s.id, name: s.name, seconds: s.minutes * 60, items: buildSection(s.id, s.n, rng, data, seen, used) });
  } else if (kind.startsWith('drill:')) {
    const skill = kind.slice(6), items = drillItems(skill, 10, rng, data, seen, used);
    const sec = SKILLS[skill].section;
    blocks.push({ section: sec, name: SKILLS[skill].name, seconds: Math.ceil((items.length * secondsPer(sec)) / 30) * 30, items });
  } else if (kind.startsWith('diag:')) {
    // The diagnostic is a fixed form: the same questions in the same order for everyone.
    const s = SECTION[kind.slice(5)];
    blocks.push({ section: s.id, name: s.name, seconds: s.minutes * 60, items: data.diag.sections[s.id].map((it) => ({ ...it, choices: [...it.choices] })) });
  } else if (kind.startsWith('test:')) {
    // A fixed practice test, one section at a time: 'test:<form id>:<section id>'.
    const [, fid, sid] = kind.split(':'), s = SECTION[sid], form = (data.forms || []).find((f) => f.id === fid);
    if (!form || !s) throw new Error('unknown practice test ' + kind);
    blocks.push({ section: s.id, name: s.name, seconds: s.minutes * 60, items: form.sections[s.id].map((it) => ({ ...it, choices: [...it.choices] })) });
  } else throw new Error('unknown session kind ' + kind);
  let i = 0;
  for (const b of blocks) for (const it of b.items) { it.id = `${seed}#${i++}`; it.skill = it.skill || skillOf(it); }
  return { kind, seed: String(seed), only: only && only.length ? [...only] : null, blocks };
}

/**
 * answers: { [itemId]: { pick: index | null, ms: number } }
 * Unanswered items (time ran out) count as wrong, as on the real test.
 */
export function score(session, answers, secondsUsed) {
  const bySection = {}, byType = {}, misses = [];
  let n = 0, correct = 0, unanswered = 0, limit = 0;
  for (const b of session.blocks) {
    limit += b.seconds;
    for (const it of b.items) {
      const a = answers[it.id];
      const ok = !!a && a.pick === it.answer;
      n++; if (ok) correct++; if (!a || a.pick == null) unanswered++;
      const S = (bySection[it.section] ||= { n: 0, correct: 0, ms: 0 });
      S.n++; if (ok) S.correct++; S.ms += a ? a.ms || 0 : 0;
      const T = (byType[it.skill || it.type] ||= { n: 0, correct: 0, section: it.section });
      T.n++; if (ok) T.correct++;
      if (!ok) misses.push({ id: it.id, section: it.section, type: it.type, skill: it.skill || it.type, passage: it.passage || null, stem: it.stem, choices: it.choices, answer: it.answer, pick: a ? a.pick : null, explain: it.explain, html: !!it.html });
    }
  }
  return { kind: session.kind, n, correct, unanswered, secondsUsed: Math.round(secondsUsed), secondsAllowed: limit, bySection, byType, misses };
}

export function seenKeysOf(session) {
  const out = [];
  for (const b of session.blocks) for (const it of b.items) if (it.key) out.push(it.key);
  return [...new Set(out)];
}

// Days in a row with a finished daily session, counting back from today (or from yesterday if
// today's is not done yet, so a streak is not shown as broken at breakfast).
export function streak(days, today) {
  const set = new Set(days);
  const step = (d, k) => { const t = new Date(d + 'T12:00:00'); t.setDate(t.getDate() + k); return t.toISOString().slice(0, 10); };
  let d = set.has(today) ? today : step(today, -1), n = 0;
  while (set.has(d)) { n++; d = step(d, -1); }
  return n;
}
