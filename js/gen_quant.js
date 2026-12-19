// HSPT Quantitative Skills: number series, number reasoning, comparisons.
// Every item is computed, so the keyed answer is correct by construction; tests re-derive it.
import { mc, nearInts, fr, frMul, frStr, frVal, num } from './util.js';

const FRACS = [[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [4, 5], [1, 6], [5, 6], [1, 8], [3, 8]];
const fracWord = (f) => `${f[0]}/${f[1]}`;

function item(type, stem, built, explain, extra = {}) {
  return { section: 'quant', type, stem, choices: built.choices, answer: built.answer, explain, ...extra };
}

// ---------- number series ----------
const SERIES = [
  // constant step
  (r) => {
    const k = r.pick([2, 3, 4, 5, 6, 7, 8, 9, 11, 12]) * (r.bool(0.35) ? -1 : 1);
    const s = k > 0 ? r.int(1, 30) : r.int(70, 120);
    const t = Array.from({ length: 6 }, (_, i) => s + i * k);
    return { t, rule: `Each number is ${Math.abs(k)} ${k > 0 ? 'more' : 'less'} than the one before it.`, traps: [t[5] + 1, t[5] - k, t[4] + k + k] };
  },
  // multiply
  (r) => {
    const k = r.pick([2, 2, 3]); const s = r.int(1, 5);
    const t = Array.from({ length: 6 }, (_, i) => s * k ** i);
    return { t, rule: `Each number is ${k} times the one before it.`, traps: [t[4] + (t[4] - t[3]), t[4] + k, t[5] - k] };
  },
  // halving or dividing by 3
  (r) => {
    const k = r.pick([2, 2, 3]); const end = r.int(1, 4);
    const t = Array.from({ length: 6 }, (_, i) => end * k ** (5 - i));
    return { t, rule: `Each number is the one before it divided by ${k}.`, traps: [t[4] - (t[3] - t[4]), t[4] - k, 0] };
  },
  // alternating +a, -b
  (r) => {
    const a = r.int(3, 9); let b = r.int(1, 5); if (b === a) b += 1;
    const s = r.int(4, 25); const t = [s];
    for (let i = 1; i < 7; i++) t.push(t[i - 1] + (i % 2 ? a : -b));
    return { t, show: 6, rule: `The pattern alternates: add ${a}, then subtract ${b}.`, traps: [t[5] + a, t[5] - a, t[5] + b] };
  },
  // growing step +1, +2, +3 ... or +2, +4, +6 ...
  (r) => {
    const m = r.pick([1, 2, 3]); const s = r.int(1, 12); const t = [s];
    for (let i = 1; i < 7; i++) t.push(t[i - 1] + m * i);
    return { t, show: 6, rule: `The amount added grows each time: +${m}, +${2 * m}, +${3 * m}, and so on.`, traps: [t[5] + m * 5, t[5] + m * 6 + m, t[5] + m * 6 - 1] };
  },
  // two interleaved series
  (r) => {
    const a = r.int(2, 6), b = r.pick([-3, -2, 2, 3, 5]); const s1 = r.int(1, 12), s2 = r.int(30, 50);
    const t = [];
    for (let i = 0; i < 4; i++) { t.push(s1 + i * a); t.push(s2 + i * b); }
    // show 6 terms (three of each); the next is the 4th term of the first series
    return { t: [...t.slice(0, 6), t[6]], show: 6, rule: `Two patterns take turns. The 1st, 3rd and 5th numbers go up by ${a}; the 2nd, 4th and 6th ${b > 0 ? 'go up' : 'go down'} by ${Math.abs(b)}.`, traps: [t[5] + b, t[5] + a, t[4] + b] };
  },
  // alternating x2, -c
  (r) => {
    const c = r.int(1, 4); const s = r.int(3, 6); const t = [s];
    for (let i = 1; i < 7; i++) t.push(i % 2 ? t[i - 1] * 2 : t[i - 1] - c);
    return { t, show: 6, rule: `The pattern alternates: multiply by 2, then subtract ${c}.`, traps: [t[5] * 2, t[5] + c, t[5] - c - 1] };
  },
  // perfect squares (optionally shifted)
  (r) => {
    const c = r.pick([0, 0, 1, -1, 2]); const s = r.int(1, 4);
    const t = Array.from({ length: 6 }, (_, i) => (s + i) ** 2 + c);
    return { t, rule: c === 0 ? 'These are perfect squares in order.' : `Each number is a perfect square ${c > 0 ? 'plus' : 'minus'} ${Math.abs(c)}.`, traps: [t[4] + (t[4] - t[3]), t[5] + 1, t[5] - 2] };
  },
];

function series(rng) {
  const g = rng.pick(SERIES)(rng);
  const show = g.show ?? 5;
  const shown = g.t.slice(0, show), ans = g.t[show];
  const blank = rng.bool(0.25) && !g.show; // sometimes ask for a middle term of a simple series
  if (blank) {
    const i = rng.int(2, 3); const full = g.t.slice(0, 6); const a2 = full[i];
    const disp = full.map((v, j) => (j === i ? '___' : v)).join(', ');
    const built = mc(rng, String(a2), [full[i - 1] + 1, full[i + 1] - 1, Math.round((full[i - 1] + full[i + 1]) / 2) + 1].map(String), { fill: nearInts(rng, a2, 5) });
    return item('series', `What number belongs in the blank?\n${disp}`, built, g.rule + ` The missing number is ${a2}.`);
  }
  const built = mc(rng, String(ans), g.traps.map(String), { fill: nearInts(rng, ans, 6) });
  return item('series', `What number should come next in this series?\n${shown.join(', ')}, …`, built, g.rule + ` The next number is ${ans}.`);
}

// ---------- number reasoning ----------
const REASON = [
  (r) => { // k more/less than frac of n
    const f = r.pick(FRACS); const n = f[1] * r.int(2, 9); const part = n * f[0] / f[1];
    const k = r.int(2, 9); const more = r.bool(); const ans = more ? part + k : part - k;
    return { q: `What number is ${k} ${more ? 'more' : 'less'} than ${fracWord(f)} of ${n}?`, ans,
      why: `${fracWord(f)} of ${n} is ${part}. ${part} ${more ? '+' : '−'} ${k} = ${ans}.`, traps: [more ? part - k : part + k, part, n / f[1] + (more ? k : -k)] };
  },
  (r) => { // percent of n, plus/minus
    const p = r.pick([10, 20, 25, 40, 50, 75]); const n = r.pick([20, 40, 60, 80, 120, 200]); const part = n * p / 100;
    const k = r.int(2, 8); const ans = part + k;
    return { q: `What number is ${k} more than ${p}% of ${n}?`, ans, why: `${p}% of ${n} is ${part}. ${part} + ${k} = ${ans}.`, traps: [part - k, part, p + k] };
  },
  (r) => { // frac of what number is a x b
    const f = r.pick(FRACS.filter((x) => x[0] === 1)); const a = r.int(2, 6), b = r.int(2, 5); const ans = a * b * f[1];
    return { q: `${fracWord(f)} of what number is ${a} times ${b}?`, ans, why: `${a} × ${b} = ${a * b}. If ${fracWord(f)} of the number is ${a * b}, the number is ${a * b} × ${f[1]} = ${ans}.`, traps: [a * b, (a * b) / f[1], a * b + f[1]] };
  },
  (r) => { // what number subtracted from N leaves k more than frac of n
    const f = r.pick(FRACS); const n = f[1] * r.int(2, 6); const part = n * f[0] / f[1]; const k = r.int(1, 6);
    const ans = r.int(3, 20); const N = ans + part + k;
    return { q: `What number subtracted from ${N} leaves ${k} more than ${fracWord(f)} of ${n}?`, ans,
      why: `${fracWord(f)} of ${n} is ${part}, and ${k} more is ${part + k}. ${N} − ${part + k} = ${ans}.`, traps: [part + k, N - part, N - part + k] };
  },
  (r) => { // what number divided by d is frac of n
    const f = r.pick(FRACS); const n = f[1] * r.int(2, 6); const part = n * f[0] / f[1]; const d = r.int(2, 6); const ans = part * d;
    return { q: `What number divided by ${d} is ${fracWord(f)} of ${n}?`, ans, why: `${fracWord(f)} of ${n} is ${part}. The number divided by ${d} is ${part}, so the number is ${part} × ${d} = ${ans}.`, traps: [part, part + d, n * d] };
  },
  (r) => { // sum of a and what number equals product
    const b = r.int(3, 9), c = r.int(3, 8); const a = r.int(4, b * c - 3); const ans = b * c - a;
    return { q: `The sum of ${a} and what number equals the product of ${b} and ${c}?`, ans, why: `${b} × ${c} = ${b * c}. ${b * c} − ${a} = ${ans}.`, traps: [b * c + a, b + c - a, b * c] };
  },
  (r) => { // m times frac of n
    const f = r.pick(FRACS); const n = f[1] * r.int(2, 6); const part = n * f[0] / f[1]; const m = r.int(2, 6); const ans = m * part;
    return { q: `What number is ${m} times ${fracWord(f)} of ${n}?`, ans, why: `${fracWord(f)} of ${n} is ${part}. ${m} × ${part} = ${ans}.`, traps: [part, m + part, m * n] };
  },
  (r) => { // k less than the square of a
    const a = r.int(3, 12), k = r.int(2, 9); const ans = a * a - k;
    return { q: `What number is ${k} less than the square of ${a}?`, ans, why: `The square of ${a} is ${a * a}. ${a * a} − ${k} = ${ans}.`, traps: [2 * a - k, a * a + k, a * a] };
  },
  (r) => { // average of three, then add
    const m = r.int(4, 15); const d = r.int(1, 3); const k = r.int(2, 6); const ans = m + k;
    return { q: `What number is ${k} more than the average of ${m - d}, ${m}, and ${m + d}?`, ans, why: `The average of ${m - d}, ${m}, and ${m + d} is ${m}. ${m} + ${k} = ${ans}.`, traps: [3 * m + k, m, m - k] };
  },
];

function reasoning(rng) {
  const g = rng.pick(REASON)(rng);
  const built = mc(rng, String(g.ans), g.traps.filter((v) => Number.isInteger(v) && v > 0).map(String), { fill: nearInts(rng, g.ans, 8, { min: 1 }) });
  return item('reasoning', g.q, built, g.why);
}

// ---------- comparisons ----------
// Each expression has display text and an exact value.
function expr(rng, target = null) {
  const kinds = ['frac', 'pct', 'prod', 'sq', 'diff', 'sum'];
  for (let tries = 0; tries < 300; tries++) {
    const k = rng.pick(kinds); let text, val;
    if (k === 'frac') { const f = rng.pick(FRACS); const n = f[1] * rng.int(2, 12); text = `${fracWord(f)} of ${n}`; val = n * f[0] / f[1]; }
    else if (k === 'pct') { const p = rng.pick([10, 20, 25, 50, 75]); const n = rng.pick([20, 40, 60, 80, 100, 120]); text = `${p}% of ${n}`; val = n * p / 100; }
    else if (k === 'prod') { const a = rng.int(2, 9), b = rng.int(2, 9); text = `${a} × ${b}`; val = a * b; }
    else if (k === 'sq') { const a = rng.int(2, 8); text = `${a}²`; val = a * a; }
    else if (k === 'diff') { const b = rng.int(5, 30), v = rng.int(4, 40); text = `${v + b} − ${b}`; val = v; }
    else { const a = rng.int(3, 25), b = rng.int(3, 25); text = `${a} + ${b}`; val = a + b; }
    if (target === null || val === target) return { text, val };
  }
  return null;
}

function compare(rng) {
  for (let attempt = 0; attempt < 50; attempt++) {
    const mode = rng.pick(['distinct', 'distinct', 'pair', 'pair', 'all']);
    const A = expr(rng); if (!A) continue;
    let B, C;
    if (mode === 'all') { B = expr(rng, A.val); C = expr(rng, A.val); }
    else if (mode === 'pair') { B = expr(rng, A.val); C = expr(rng); }
    else { B = expr(rng); C = expr(rng); }
    if (!B || !C) continue;
    let E = [A, B, C];
    if (new Set(E.map((e) => e.text)).size < 3) continue;
    if (mode !== 'all' && Math.max(...E.map((e) => e.val)) - Math.min(...E.map((e) => e.val)) > 40) continue;
    E = rng.shuffle(E);
    const L = ['A', 'B', 'C'], v = E.map((e) => e.val);
    const pool = [];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      if (i === j) continue;
      if (i < j) pool.push({ s: `(${L[i]}) is equal to (${L[j]})`, t: v[i] === v[j] });
      pool.push({ s: `(${L[i]}) is greater than (${L[j]})`, t: v[i] > v[j] });
    }
    pool.push({ s: '(A), (B), and (C) are all equal', t: v[0] === v[1] && v[1] === v[2] });
    for (let i = 0; i < 3; i++) {
      const o = [0, 1, 2].filter((x) => x !== i);
      pool.push({ s: `(${L[i]}) is greater than both (${L[o[0]]}) and (${L[o[1]]})`, t: v[i] > v[o[0]] && v[i] > v[o[1]] });
      pool.push({ s: `(${L[i]}) is less than both (${L[o[0]]}) and (${L[o[1]]})`, t: v[i] < v[o[0]] && v[i] < v[o[1]] });
    }
    const trues = pool.filter((p) => p.t), falses = pool.filter((p) => !p.t);
    if (!trues.length || falses.length < 3) continue;
    // When all three are equal, the only fair key is the "all equal" statement.
    const key = mode === 'all' ? trues.find((p) => p.s.includes('all equal')) : rng.pick(trues.filter((p) => !p.s.includes('all equal')));
    if (!key) continue;
    const wrong = rng.sample(falses, 3).map((p) => p.s);
    const built = mc(rng, key.s, wrong);
    const stem = `Examine (A), (B), and (C) and choose the best answer.\n(A) ${E[0].text}\n(B) ${E[1].text}\n(C) ${E[2].text}`;
    const why = `(A) = ${num(v[0])}, (B) = ${num(v[1])}, (C) = ${num(v[2])}. So ${key.s}.`;
    return item('comparison', stem, built, why, { values: v });
  }
  throw new Error('compare: could not build');
}

export const QUANT = { series, reasoning, comparison: compare };
export const _internal = { fr, frMul, frStr, frVal };
