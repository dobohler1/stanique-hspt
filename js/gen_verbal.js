// HSPT Verbal Skills (synonyms, antonyms, analogies, classification, logic), Language, and Reading.
// Word, grammar and passage content comes from data/*.json; logic items are generated.
import { mc, cap, aAn } from './util.js';

// ---------- Verbal: from data/verbal.json ----------
function otherClusterWords(V, w, field) {
  // candidate wrong answers: first synonym of entries with the same part of speech whose
  // meaning family is neither this word's family nor its opposite family (and vice versa)
  return V.words.filter((o) => o.pos === w.pos && o.cluster !== w.cluster && o.cluster !== w.opp && o.opp !== w.cluster && o.syn && o.syn.length)
    .map((o) => o.syn[0]);
}

export function synonym(rng, V, word = null) {
  const w = word || rng.pick(V.words);
  const banned = new Set([w.w, ...(w.syn || []), ...(w.ant || [])]);
  const wrong = rng.shuffle(otherClusterWords(V, w)).filter((x) => !banned.has(x));
  const built = mc(rng, w.syn[0], wrong);
  return { section: 'verbal', type: 'synonym', stem: `${cap(w.w)} most nearly means`, choices: built.choices, answer: built.answer,
    explain: `${cap(w.w)} means ${w.syn.join(' or ')}, as in "${w.phrase}."`, key: 'w:' + w.w };
}

export function antonym(rng, V, word = null) {
  const pool = V.words.filter((x) => x.ant && x.ant.length);
  const w = word || rng.pick(pool);
  const banned = new Set([w.w, ...(w.syn || []), ...(w.ant || [])]);
  const wrong = rng.shuffle(otherClusterWords(V, w)).filter((x) => !banned.has(x));
  const built = mc(rng, w.ant[0], wrong);
  return { section: 'verbal', type: 'antonym', stem: `${cap(w.w)} means the opposite of`, choices: built.choices, answer: built.answer,
    explain: `${cap(w.w)} means ${w.syn[0]}, so its opposite is ${w.ant[0]}.`, key: 'w:' + w.w };
}

// "Arrows are to quiver", not "arrows is to quiver".
const isAre = (w) => (/[^su]s$/.test(w) && !/(ss|is)$/.test(w) ? 'are' : 'is');

export function analogy(rng, V) {
  const g = rng.pick(V.analogies);
  const [p1, p2, ...rest] = rng.shuffle(g.pairs);
  const built = mc(rng, p2[1], rest.map((p) => p[1]));
  const say = (p) => g.explain.replace('{a}', p[0]).replace('{b}', p[1]);
  return { section: 'verbal', type: 'analogy', stem: `${cap(p1[0])} ${isAre(p1[0])} to ${p1[1]} as ${p2[0]} ${isAre(p2[0])} to`, choices: built.choices, answer: built.answer,
    explain: `${cap(say(p1))} ${cap(say(p2))}`, key: 'a:' + g.relation };
}

export function classification(rng, V) {
  const g = rng.pick(V.classification);
  const odd = rng.pick(g.intruders);
  const built = mc(rng, odd, rng.sample(g.members, 3));
  return { section: 'verbal', type: 'classification', stem: 'Which word does not belong with the others?', choices: built.choices, answer: built.answer,
    explain: cap(g.explain.replace('{odd}', odd)), key: 'c:' + g.category };
}

// ---------- Verbal: logic (generated) ----------
const PEOPLE = ['Ana', 'Ben', 'Chloe', 'Dev', 'Emi', 'Farid', 'Grace', 'Hugo', 'Imani', 'Jun', 'Kira', 'Leo', 'Mina', 'Nico', 'Omar', 'Pia'];
const COMPARE = [
  ['is taller than', 'is taller than'], ['runs faster than', 'runs faster than'], ['is older than', 'is older than'],
  ['read more books than', 'read more books than'], ['lives farther from school than', 'lives farther from school than'],
  ['scored higher than', 'scored higher than'], ['arrived earlier than', 'arrived earlier than'], ['has more stamps than', 'has more stamps than'],
];
const GROUPS = [
  ['red boxes', 'heavy', 'Box K', 'is red', 'is heavy'], ['students in the choir', 'in the eighth grade', 'Rosa', 'is in the choir', 'is in the eighth grade'],
  ['maple trees on Elm Street', 'more than ten years old', 'the tree at the corner', 'is a maple tree on Elm Street', 'is more than ten years old'],
  ['books on the top shelf', 'mysteries', 'the green book', 'is on the top shelf', 'is a mystery'],
  ['players on the Comets', 'wearing blue', 'Dana', 'plays on the Comets', 'is wearing blue'],
];
const TFU = ['true', 'false', 'uncertain'];

export function logic(rng) {
  let s1, s2, s3, ans, why;
  if (rng.bool(0.7)) {
    const [A, B, C] = rng.sample(PEOPLE, 3); const rel = rng.pick(COMPARE)[0];
    const form = rng.pick(['true', 'false', 'unc1', 'unc2', 'true2', 'false2']);
    if (form === 'true') { s1 = `${A} ${rel} ${B}.`; s2 = `${B} ${rel} ${C}.`; s3 = `${A} ${rel} ${C}.`; ans = 0; why = `Put them in order: ${A}, then ${B}, then ${C}. So the third statement must be true.`; }
    else if (form === 'false') { s1 = `${A} ${rel} ${B}.`; s2 = `${B} ${rel} ${C}.`; s3 = `${C} ${rel} ${A}.`; ans = 1; why = `Put them in order: ${A}, then ${B}, then ${C}. ${C} is last, so the third statement must be false.`; }
    else if (form === 'unc1') { s1 = `${A} ${rel} ${B}.`; s2 = `${A} ${rel} ${C}.`; s3 = `${B} ${rel} ${C}.`; ans = 2; why = `${A} is ahead of both ${B} and ${C}, but nothing compares ${B} and ${C} with each other. It cannot be decided.`; }
    else if (form === 'unc2') { s1 = `${A} ${rel} ${C}.`; s2 = `${B} ${rel} ${C}.`; s3 = `${A} ${rel} ${B}.`; ans = 2; why = `Both ${A} and ${B} are ahead of ${C}, but nothing compares ${A} and ${B} with each other. It cannot be decided.`; }
    else if (form === 'true2') { s1 = `${B} ${rel} ${C}.`; s2 = `${A} ${rel} ${B}.`; s3 = `${A} ${rel} ${C}.`; ans = 0; why = `Put them in order: ${A}, then ${B}, then ${C}. So the third statement must be true.`; }
    else { s1 = `${B} ${rel} ${C}.`; s2 = `${A} ${rel} ${B}.`; s3 = `${C} ${rel} ${A}.`; ans = 1; why = `Put them in order: ${A}, then ${B}, then ${C}. ${C} is last, so the third statement must be false.`; }
  } else {
    const [grp, prop, thing, isGrp, isProp] = rng.pick(GROUPS); const form = rng.pick(['true', 'unc', 'false']);
    if (form === 'true') { s1 = `All of the ${grp} are ${prop}.`; s2 = `${cap(thing)} ${isGrp}.`; s3 = `${cap(thing)} ${isProp}.`; ans = 0; why = `Everything in the group has the property, and ${thing} is in the group. So the third statement must be true.`; }
    else if (form === 'unc') { s1 = `All of the ${grp} are ${prop}.`; s2 = `${cap(thing)} ${isProp}.`; s3 = `${cap(thing)} ${isGrp}.`; ans = 2; why = `Everything in the group has the property, but other things could have it too. Having the property does not prove ${thing} is in the group.`; }
    else { s1 = `None of the ${grp} are ${prop}.`; s2 = `${cap(thing)} ${isGrp}.`; s3 = `${cap(thing)} ${isProp}.`; ans = 1; why = `Nothing in the group has the property, and ${thing} is in the group. So the third statement must be false.`; }
  }
  return { section: 'verbal', type: 'logic', stem: `${s1} ${s2} ${s3}\nIf the first two statements are true, the third is`, choices: TFU.slice(), answer: ans, explain: why };
}

// ---------- Language: from data/language.json ----------
const NO_MISTAKES = 'No mistakes';

// One sentence with an error among two correct ones, or three correct ones (answer: No mistakes).
function findTheError(rng, pool, type, makeBad, stemText) {
  const none = rng.bool(0.18);
  const picks = rng.sample(pool, 3);
  let sentences, answer, explain, key;
  if (none) {
    sentences = picks.map((p) => p.good); answer = 3; key = null;
    explain = 'All three sentences are correct.';
  } else {
    const bad = picks[0];
    const order = rng.shuffle([0, 1, 2]);
    const raw = [makeBad(bad), picks[1].good, picks[2].good];
    sentences = order.map((i) => raw[i]); answer = order.indexOf(0);
    explain = bad.explain + ` Correct: "${bad.good}"`; key = bad.good;
  }
  return { section: 'language', type, stem: stemText, choices: [...sentences, NO_MISTAKES], answer, explain, key: key ? 'l:' + key : null, cat: none ? 'none' : (picks[0].cat || null), fixedOrder: true };
}

export function usage(rng, L, cat = null) {
  const pool = cat ? L.usage.filter((u) => u.cat === cat) : L.usage;
  const it = findTheError(rng, pool, 'usage', (e) => e.bad, 'Which sentence has an error in capitalization, punctuation, or usage? If there is no error, choose "No mistakes."');
  return it;
}

export function spelling(rng, L) {
  return findTheError(rng, L.spelling, 'spelling', (e) => e.good.replace(e.right, e.wrong), 'Which sentence has a spelling error? If there is no error, choose "No mistakes."');
}

export function composition(rng, L, entry = null) {
  const c = entry || rng.pick(L.composition);
  const built = mc(rng, c.correct, c.wrong);
  return { section: 'language', type: 'composition', stem: c.stem, choices: built.choices, answer: built.answer, explain: c.explain, key: 'k:' + c.stem };
}

// ---------- Reading: from data/reading.json and the word list ----------
export function passageItems(rng, passage) {
  return passage.questions.map((q) => {
    const built = mc(rng, q.correct, q.wrong);
    return { section: 'reading', type: 'passage', subtype: q.type, passage: passage.id, stem: q.stem, choices: built.choices, answer: built.answer, explain: q.explain };
  });
}

// HSPT Reading ends with vocabulary: a short phrase with one word marked; pick the meaning.
export function phraseVocab(rng, V, word = null) {
  const w = word || rng.pick(V.words);
  const banned = new Set([w.w, ...(w.syn || []), ...(w.ant || [])]);
  const wrong = rng.shuffle(otherClusterWords(V, w)).filter((x) => !banned.has(x));
  const built = mc(rng, w.syn[0], wrong);
  return { section: 'reading', type: 'vocabulary', stem: `Choose the word that means the same, or about the same, as the marked word.\n${w.phrase.replace(new RegExp(`\\b${w.w}\\b`), `[[${w.w}]]`)}`,
    choices: built.choices, answer: built.answer, explain: `${cap(w.w)} means ${w.syn.join(' or ')}.`, key: 'w:' + w.w };
}

export const _aAn = aAn;
