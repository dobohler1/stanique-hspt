// Shared helpers: seeded random numbers, fractions, formatting, multiple-choice assembly.

export function hashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export function makeRng(seed) {
  let a = (typeof seed === 'string' ? hashSeed(seed) : seed) >>> 0;
  const next = () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const rng = {
    next,
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    bool: (p = 0.5) => next() < p,
    shuffle: (arr) => {
      const a2 = arr.slice();
      for (let i = a2.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [a2[i], a2[j]] = [a2[j], a2[i]]; }
      return a2;
    },
    sample: (arr, n) => rng.shuffle(arr).slice(0, n),
  };
  return rng;
}

export const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) { [a, b] = [b, a % b]; } return a || 1; };
export const lcm = (a, b) => Math.abs(a * b) / gcd(a, b);

// Fractions as [numerator, denominator], always reduced, denominator positive.
export function fr(n, d = 1) {
  if (d === 0) throw new Error('zero denominator');
  if (d < 0) { n = -n; d = -d; }
  const g = gcd(n, d);
  return [n / g, d / g];
}
export const frAdd = (a, b) => fr(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);
export const frSub = (a, b) => fr(a[0] * b[1] - b[0] * a[1], a[1] * b[1]);
export const frMul = (a, b) => fr(a[0] * b[0], a[1] * b[1]);
export const frDiv = (a, b) => fr(a[0] * b[1], a[1] * b[0]);
export const frVal = (a) => a[0] / a[1];
// "3/4", "2", "1 1/2", "-2/3"
export function frStr(a, { mixed = true } = {}) {
  const [n, d] = a;
  if (d === 1) return String(n);
  if (mixed && Math.abs(n) > d) {
    const whole = Math.trunc(n / d), rem = Math.abs(n) - Math.abs(whole) * d;
    return `${whole} ${rem}/${d}`;
  }
  return `${n}/${d}`;
}

// Decimal formatting without floating-point tails: num(0.1 + 0.2) -> "0.3"
export function num(x, maxDp = 4) {
  const r = Math.round(x * 10 ** maxDp) / 10 ** maxDp;
  let s = r.toFixed(maxDp);
  if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
  if (s === '-0') s = '0';
  return s;
}
export const money = (x) => '$' + (Math.round(x * 100) / 100).toFixed(2);
export const commas = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const aAn = (w) => (/^[aeiou]/i.test(w) ? 'an' : 'a');

/**
 * Build a multiple-choice item. `correct` is a string; `wrongs` is a list of candidate wrong
 * strings in order of preference. Duplicates and anything equal to the correct answer are
 * dropped; `fill` supplies more candidates when too few survive. Throws if it cannot reach
 * `n` choices, so a generator can never emit an item with two right answers or a short list.
 */
export function mc(rng, correct, wrongs, { n = 4, fill = null, shuffle = true } = {}) {
  const norm = (s) => String(s).trim().toLowerCase();
  const seen = new Set([norm(correct)]);
  const out = [];
  const take = (w) => {
    if (out.length >= n - 1) return;
    const k = norm(w);
    if (!k || seen.has(k)) return;
    seen.add(k); out.push(String(w));
  };
  wrongs.forEach(take);
  let guard = 0;
  while (out.length < n - 1 && fill && guard++ < 200) take(fill());
  if (out.length < n - 1) throw new Error('not enough distinct wrong choices for: ' + correct);
  let choices = [String(correct), ...out];
  let answer = 0;
  if (shuffle) {
    const order = rng.shuffle(choices.map((_, i) => i));
    choices = order.map((i) => choices[i]);
    answer = order.indexOf(0);
  }
  return { choices, answer };
}

// Wrong numeric answers near a correct integer, for use as `fill`.
export function nearInts(rng, x, spread = 6, { min = -Infinity } = {}) {
  return () => {
    let v = x;
    while (v === x || v < min) v = x + rng.int(-spread, spread);
    return String(v);
  };
}
