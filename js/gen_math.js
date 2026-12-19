// HSPT Mathematics: concepts and problem solving. No calculator on the real test, so numbers stay friendly.
// Each generator returns { q, ans, traps, why } with string answers; wrong choices come from common errors.
import { mc, fr, frAdd, frSub, frMul, frDiv, frStr, gcd, lcm, num, money, commas } from './util.js';

const NAMES = ['Maya', 'Andre', 'Sofia', 'Kwame', 'Lena', 'Mateo', 'Priya', 'Jalen', 'Noor', 'Elijah', 'Amara', 'Diego', 'Hana', 'Marcus', 'Zoe', 'Tariq'];
const pi = 'π';

const G = {
  fracAdd(r) {
    const d1 = r.pick([2, 3, 4, 5, 6, 8]); let d2 = r.pick([2, 3, 4, 5, 6, 8, 10]); if (d2 === d1) d2 = d1 === 3 ? 4 : 3;
    const a = fr(r.int(1, d1 - 1), d1), b = fr(r.int(1, d2 - 1), d2); const sub = r.bool(0.4);
    let x = a, y = b; if (sub && x[0] * y[1] < y[0] * x[1]) [x, y] = [y, x];
    const res = sub ? frSub(x, y) : frAdd(x, y);
    if (res[0] === 0) return null;
    return { q: `${frStr(x)} ${sub ? '−' : '+'} ${frStr(y)} =`, ans: frStr(res),
      traps: [frStr(fr(sub ? Math.abs(x[0] - y[0]) || 1 : x[0] + y[0], sub ? Math.abs(x[1] - y[1]) || x[1] : x[1] + y[1])), frStr(fr(sub ? Math.abs(x[0] - y[0]) || 1 : x[0] + y[0], lcm(x[1], y[1]))), frStr(sub ? frAdd(x, y) : frMul(x, y))],
      why: `Use the common denominator ${lcm(x[1], y[1])}, then ${sub ? 'subtract' : 'add'} the numerators and simplify: ${frStr(res)}.`, fill: 'frac' };
  },
  fracMul(r) {
    const a = fr(r.int(1, 5), r.pick([2, 3, 4, 5, 6])), b = fr(r.int(1, 5), r.pick([2, 3, 4, 7, 8])); const div = r.bool(0.45);
    if (a[1] === 1 || b[1] === 1) return null;
    const res = div ? frDiv(a, b) : frMul(a, b);
    return { q: `${frStr(a)} ${div ? '÷' : '×'} ${frStr(b)} =`, ans: frStr(res), traps: [frStr(div ? frMul(a, b) : frDiv(a, b)), frStr(frAdd(a, b)), frStr(fr(a[0] * b[0], a[1] + b[1]))],
      why: div ? `Dividing by a fraction means multiplying by its reciprocal: ${frStr(a)} × ${b[1]}/${b[0]} = ${frStr(res)}.` : `Multiply the numerators and the denominators, then simplify: ${frStr(res)}.`, fill: 'frac' };
  },
  decimalMul(r) {
    const a = r.int(12, 95) / 10, b = r.pick([0.2, 0.3, 0.4, 0.5, 0.6, 0.8, 1.5, 2.5]); const ans = a * b;
    return { q: `${num(a)} × ${num(b)} =`, ans: num(ans), traps: [num(ans * 10), num(ans / 10), num(a + b)], why: `Multiply as whole numbers, then place the decimal point two places from the right: ${num(ans)}.`, fill: 'dec', val: ans };
  },
  decimalAdd(r) {
    const a = r.int(105, 990) / 100, b = r.int(12, 95) / 10; const sub = r.bool(0.5) && a > b; const ans = sub ? a - b : a + b;
    return { q: `${num(a)} ${sub ? '−' : '+'} ${num(b)} =`, ans: num(ans), traps: [num(sub ? a - b / 10 : a + b / 10), num(sub ? a + b : Math.abs(a - b)), num(ans + 0.1)], why: `Line up the decimal points first. The answer is ${num(ans)}.`, fill: 'dec', val: ans };
  },
  percentOf(r) {
    const p = r.pick([5, 15, 20, 25, 30, 40, 60, 75, 80, 120]); const n = r.pick([40, 60, 80, 120, 160, 200, 240, 300]); const ans = n * p / 100;
    return { q: `What is ${p}% of ${n}?`, ans: num(ans), traps: [num(n * p / 10), num(n / p * 10), num(n - p)], why: `${p}% = ${num(p / 100)}. ${num(p / 100)} × ${n} = ${num(ans)}.`, fill: 'int', val: ans };
  },
  percentChange(r) {
    const p = r.pick([10, 15, 20, 25, 30, 40]); const price = r.pick([20, 40, 60, 80, 120, 150, 200]); const sale = price * (100 - p) / 100; const who = r.pick(NAMES);
    if (r.bool()) return { q: `A jacket that costs ${money(price)} is on sale for ${p}% off. What is the sale price?`, ans: money(sale), traps: [money(price * p / 100), money(price - p), money(price * (100 + p) / 100)], why: `${p}% of ${money(price)} is ${money(price * p / 100)}. ${money(price)} − ${money(price * p / 100)} = ${money(sale)}.` };
    return { q: `${who} paid ${money(sale)} for a game that was marked down from ${money(price)}. What was the percent discount?`, ans: `${p}%`, traps: [`${num(100 - p)}%`, `${num(price - sale)}%`, `${num(p / 2)}%`], why: `The discount was ${money(price - sale)}. ${money(price - sale)} ÷ ${money(price)} = ${num(p / 100)} = ${p}%.` };
  },
  proportion(r) {
    const a = r.int(2, 6); const unit = r.pick([0.25, 0.4, 0.5, 0.75, 1.2, 1.5, 2.25]); let b = r.int(5, 12); if (b === a) b += 3; const thing = r.pick(['pencils', 'notebooks', 'apples', 'markers', 'granola bars']);
    return { q: `If ${a} ${thing} cost ${money(a * unit)}, how much do ${b} ${thing} cost at the same rate?`, ans: money(b * unit), traps: [money(a * unit + (b - a)), money(b * a * unit), money(b * unit + unit)], why: `One costs ${money(a * unit)} ÷ ${a} = ${money(unit)}. ${b} × ${money(unit)} = ${money(b * unit)}.` };
  },
  ratio(r) {
    const a = r.int(2, 5); let b = r.int(2, 7); if (gcd(a, b) !== 1) b = a + 1; const k = r.int(3, 8); const total = (a + b) * k;
    return { q: `The ratio of girls to boys in a club is ${a} to ${b}. If there are ${total} students in the club, how many are girls?`, ans: String(a * k), traps: [String(b * k), String(Math.round(total / a)), String(total - a)], why: `There are ${a} + ${b} = ${a + b} equal parts, and each part is ${total} ÷ ${a + b} = ${k} students. Girls: ${a} × ${k} = ${a * k}.`, fill: 'int', val: a * k };
  },
  average(r) {
    const n = r.pick([4, 5]); const mean = r.int(70, 92); const scores = []; let sum = 0;
    for (let i = 0; i < n - 1; i++) { const s = mean + r.int(-9, 9); scores.push(s); sum += s; }
    const last = mean * n - sum; const who = r.pick(NAMES);
    if (last < 50 || last > 100) return null;
    if (r.bool()) return { q: `${who}'s scores on ${n} quizzes were ${[...scores, last].join(', ')}. What was the average (mean) score?`, ans: String(mean), traps: [String([...scores, last].sort((x, y) => x - y)[Math.floor(n / 2)] === mean ? mean + 2 : [...scores, last].sort((x, y) => x - y)[Math.floor(n / 2)]), String(mean + 1), String(mean - 3)], why: `The scores add up to ${mean * n}. ${mean * n} ÷ ${n} = ${mean}.`, fill: 'int', val: mean };
    return { q: `${who} scored ${scores.join(', ')} on the first ${n - 1} tests. What score is needed on the next test for an average of exactly ${mean}?`, ans: String(last), traps: [String(mean), String(Math.round(sum / (n - 1))), String(last + n)], why: `An average of ${mean} on ${n} tests needs a total of ${mean * n}. The first ${n - 1} add up to ${sum}, so ${mean * n} − ${sum} = ${last}.`, fill: 'int', val: last };
  },
  orderOps(r) {
    const a = r.int(2, 9), b = r.int(2, 6), c = r.int(2, 6), d = r.int(1, 9);
    const forms = [
      { q: `${a} + ${b} × ${c} − ${d}`, ans: a + b * c - d, trap: (a + b) * c - d, why: `Multiply first: ${b} × ${c} = ${b * c}. Then ${a} + ${b * c} − ${d} = ${a + b * c - d}.` },
      { q: `${a * c} ÷ ${c} + ${b} × ${d}`, ans: a + b * d, trap: (a + b) * d, why: `Divide and multiply first: ${a * c} ÷ ${c} = ${a} and ${b} × ${d} = ${b * d}. Then ${a} + ${b * d} = ${a + b * d}.` },
      { q: `(${a} + ${b}) × ${c} − ${d}`, ans: (a + b) * c - d, trap: a + b * c - d, why: `Parentheses first: ${a} + ${b} = ${a + b}. Then ${a + b} × ${c} = ${(a + b) * c}, and ${(a + b) * c} − ${d} = ${(a + b) * c - d}.` },
      { q: `${a} + ${b}² × ${c}`, ans: a + b * b * c, trap: (a + b * b) * c, why: `Exponent first: ${b}² = ${b * b}. Then ${b * b} × ${c} = ${b * b * c}, and ${a} + ${b * b * c} = ${a + b * b * c}.` },
    ];
    const f = r.pick(forms);
    return { q: `${f.q} =`, ans: String(f.ans), traps: [String(f.trap), String(f.ans + c), String(f.ans - d - 1)], why: f.why, fill: 'int', val: f.ans };
  },
  integers(r) {
    const a = r.int(2, 12), b = r.int(2, 9), c = r.int(2, 6);
    const forms = [
      { q: `−${a} − (−${b})`, ans: -a + b, traps: [-a - b, a + b, a - b] },
      { q: `−${a} + ${b} × (−${c})`, ans: -a - b * c, traps: [(-a + b) * -c, -a + b * c, a + b * c] },
      { q: `(−${b}) × (−${c}) − ${a}`, ans: b * c - a, traps: [-b * c - a, b * c + a, -(b * c - a)] },
      { q: `(−${b})²`, ans: b * b, traps: [-b * b, -2 * b, 2 * b] },
    ];
    const f = r.pick(forms);
    return { q: `${f.q} =`, ans: String(f.ans), traps: f.traps.map(String), why: `Watch the signs: subtracting a negative adds, and a negative times a negative is positive. The answer is ${f.ans}.`, fill: 'int', val: f.ans, allowNeg: true };
  },
  exponents(r) {
    const forms = [
      () => { const b = r.pick([2, 3, 5, 10]), m = r.int(2, 4), n = r.int(2, 5); return { q: `${b}${sup(m)} × ${b}${sup(n)} =`, ans: `${b}${sup(m + n)}`, traps: [`${b}${sup(m * n)}`, `${b * b}${sup(m + n)}`, `${b * b}${sup(m * n)}`], why: `When the bases are the same, add the exponents: ${m} + ${n} = ${m + n}.` }; },
      () => { const n = r.int(4, 13); return { q: `√${n * n} =`, ans: String(n), traps: [String(n * n / 2), String(n + 1), String(n - 1)], why: `${n} × ${n} = ${n * n}, so the square root of ${n * n} is ${n}.` }; },
      () => { const b = r.pick([2, 3, 4, 5]), e = b === 2 ? r.int(3, 6) : r.int(2, 3); return { q: `${b}${sup(e)} =`, ans: String(b ** e), traps: [String(b * e), String(b ** e + b), String(b ** (e - 1))], why: `${b}${sup(e)} means ${Array(e).fill(b).join(' × ')} = ${b ** e}.` }; },
      () => { const a = r.int(2, 9), e = r.int(3, 6); return { q: `Which of these is ${a} × 10${sup(e)} written in standard form?`, ans: commas(a * 10 ** e), traps: [commas(a * 10 ** (e - 1)), commas(a * 10 ** (e + 1)), commas(a * e * 10)], why: `Multiplying by 10${sup(e)} moves the decimal point ${e} places to the right: ${commas(a * 10 ** e)}.` }; },
    ];
    return r.pick(forms)();
  },
  linearEq(r) {
    const a = r.int(2, 9), x = r.int(-4, 12), b = r.int(1, 15); const minus = r.bool(); const c = minus ? a * x - b : a * x + b;
    if (x === 0) return null;
    return { q: `If ${a}x ${minus ? '−' : '+'} ${b} = ${c}, then x =`, ans: String(x), traps: [String(minus ? (c - b) / a : (c + b) / a).includes('.') ? String(x + 2) : String(minus ? (c - b) / a : (c + b) / a), String(c - b - a), String(-x)], why: `${minus ? 'Add' : 'Subtract'} ${b} ${minus ? 'to' : 'from'} both sides: ${a}x = ${a * x}. Divide by ${a}: x = ${x}.`, fill: 'int', val: x, allowNeg: true };
  },
  evaluate(r) {
    const x = r.int(2, 6), y = r.int(-5, -1), a = r.int(2, 5), b = r.int(2, 4);
    const ans = a * x - b * y;
    return { q: `If x = ${x} and y = ${y}, what is the value of ${a}x − ${b}y?`, ans: String(ans), traps: [String(a * x + b * y), String(a + x - b + y), String(-(a * x) - b * y)], why: `${a}(${x}) − ${b}(${y}) = ${a * x} − (${b * y}) = ${a * x} + ${-b * y} = ${ans}.`, fill: 'int', val: ans, allowNeg: true };
  },
  inequality(r) {
    const a = r.int(2, 6), x = r.int(2, 9), b = r.int(1, 12); const c = a * x - b; const lt = r.bool();
    return { q: `Which of these describes all the values of x that make ${a}x − ${b} ${lt ? '<' : '>'} ${c} true?`, ans: `x ${lt ? '<' : '>'} ${x}`, traps: [`x ${lt ? '>' : '<'} ${x}`, `x ${lt ? '<' : '>'} ${c + b}`, `x ${lt ? '<' : '>'} ${x - 1 === 0 ? x + 2 : x - 1}`], why: `Add ${b} to both sides: ${a}x ${lt ? '<' : '>'} ${a * x}. Divide by ${a}: x ${lt ? '<' : '>'} ${x}.` };
  },
  rectangle(r) {
    const l = r.int(5, 15), w = r.int(2, 9); if (l === w) return null; const area = r.bool();
    return area
      ? { q: `A rectangle is ${l} cm long and ${w} cm wide. What is its area?`, ans: `${l * w} cm²`, traps: [`${2 * (l + w)} cm²`, `${l + w} cm²`, `${l * w * 2} cm²`], why: `Area = length × width = ${l} × ${w} = ${l * w} cm².` }
      : { q: `A rectangle is ${l} m long and ${w} m wide. What is its perimeter?`, ans: `${2 * (l + w)} m`, traps: [`${l * w} m`, `${l + w} m`, `${2 * l + w} m`], why: `Perimeter = 2 × (${l} + ${w}) = ${2 * (l + w)} m.` };
  },
  triangleArea(r) {
    const b = r.int(3, 12) * 2, h = r.int(3, 11); const a = b * h / 2;
    return { q: `What is the area of a triangle with a base of ${b} inches and a height of ${h} inches?`, ans: `${a} sq in`, traps: [`${b * h} sq in`, `${b + h} sq in`, `${a + b} sq in`], why: `Area = ½ × base × height = ½ × ${b} × ${h} = ${a} square inches.` };
  },
  circle(r) {
    const rad = r.int(2, 10); const area = r.bool();
    return area
      ? { q: `What is the area of a circle with a radius of ${rad} cm?`, ans: `${rad * rad}${pi} cm²`, traps: [`${2 * rad}${pi} cm²`, `${rad}${pi} cm²`, `${4 * rad * rad}${pi} cm²`], why: `Area = ${pi}r² = ${pi} × ${rad}² = ${rad * rad}${pi} cm².` }
      : { q: `What is the circumference of a circle with a diameter of ${2 * rad} m?`, ans: `${2 * rad}${pi} m`, traps: [`${rad}${pi} m`, `${rad * rad}${pi} m`, `${4 * rad}${pi} m`], why: `Circumference = ${pi} × diameter = ${2 * rad}${pi} m.` };
  },
  angles(r) {
    const a = r.int(25, 85), b = r.int(25, 80); const c = 180 - a - b; if (c < 15 || c === a || c === b) return null;
    return { q: `Two angles of a triangle measure ${a}° and ${b}°. What is the measure of the third angle?`, ans: `${c}°`, traps: [`${a + b}°`, `${360 - a - b}°`, `${90 - Math.min(a, b) > 0 ? 90 - Math.min(a, b) : c + 10}°`], why: `The angles of a triangle add up to 180°. 180 − ${a} − ${b} = ${c}°.` };
  },
  pythag(r) {
    const [a, b, c] = r.pick([[3, 4, 5], [5, 12, 13], [8, 15, 17], [6, 8, 10], [9, 12, 15]]); const k = r.pick([1, 1, 2]);
    return { q: `A right triangle has legs of ${a * k} ft and ${b * k} ft. How long is the hypotenuse?`, ans: `${c * k} ft`, traps: [`${(a + b) * k} ft`, `${(b - a) * k + c * k} ft`, `${c * k + 2} ft`], why: `a² + b² = c²: ${(a * k) ** 2} + ${(b * k) ** 2} = ${(c * k) ** 2}, and √${(c * k) ** 2} = ${c * k}.` };
  },
  volume(r) {
    const l = r.int(2, 9), w = r.int(2, 6), h = r.int(2, 5);
    return { q: `A box is ${l} in long, ${w} in wide, and ${h} in high. What is its volume?`, ans: `${l * w * h} cubic in`, traps: [`${l + w + h} cubic in`, `${2 * (l * w + l * h + w * h)} cubic in`, `${l * w + h} cubic in`], why: `Volume = length × width × height = ${l} × ${w} × ${h} = ${l * w * h} cubic inches.` };
  },
  units(r) {
    const forms = [
      () => { const f = r.int(3, 9), i = r.pick([3, 4, 6, 8, 9]); return { q: `How many inches are in ${f} feet ${i} inches?`, ans: String(f * 12 + i), traps: [String(f * 10 + i), String(f * 12), String((f + i) * 12)], why: `${f} feet = ${f} × 12 = ${f * 12} inches. ${f * 12} + ${i} = ${f * 12 + i}.`, val: f * 12 + i }; },
      () => { const h = r.int(2, 5), m = r.pick([15, 20, 30, 45]); return { q: `How many minutes are in ${h} hours ${m} minutes?`, ans: String(h * 60 + m), traps: [String(h * 100 + m), String(h * 60), String(h + m)], why: `${h} hours = ${h * 60} minutes. ${h * 60} + ${m} = ${h * 60 + m}.`, val: h * 60 + m }; },
      () => { const y = r.int(2, 9); return { q: `How many feet are in ${y} yards?`, ans: String(y * 3), traps: [String(y * 12), String(y * 36), String(y + 3)], why: `One yard is 3 feet. ${y} × 3 = ${y * 3}.`, val: y * 3 }; },
      () => { const m = r.int(2, 9) + r.pick([0.25, 0.5, 0.4]); return { q: `How many centimeters are in ${num(m)} meters?`, ans: num(m * 100), traps: [num(m * 10), num(m * 1000), num(m / 100)], why: `One meter is 100 centimeters. ${num(m)} × 100 = ${num(m * 100)}.`, val: m * 100 }; },
      () => { const p = r.int(2, 6), o = r.pick([4, 8, 12]); return { q: `How many ounces are in ${p} pounds ${o} ounces?`, ans: String(p * 16 + o), traps: [String(p * 12 + o), String(p * 10 + o), String(p * 16)], why: `One pound is 16 ounces. ${p} × 16 = ${p * 16}, and ${p * 16} + ${o} = ${p * 16 + o}.`, val: p * 16 + o }; },
    ];
    return { ...r.pick(forms)(), fill: 'int' };
  },
  rate(r) {
    const s = r.pick([30, 40, 45, 50, 55, 60]), t = r.pick([1.5, 2, 2.5, 3, 4]); const d = s * t; const who = r.pick(NAMES);
    if (r.bool()) return { q: `A train travels at a steady ${s} miles per hour. How far does it travel in ${num(t)} hours?`, ans: `${num(d)} miles`, traps: [`${num(s + t)} miles`, `${num(s / t)} miles`, `${num(d + s)} miles`], why: `Distance = rate × time = ${s} × ${num(t)} = ${num(d)} miles.` };
    return { q: `${who}'s family drove ${num(d)} miles in ${num(t)} hours. What was their average speed?`, ans: `${s} mph`, traps: [`${num(d * t)} mph`, `${num(d - t)} mph`, `${s + 5} mph`], why: `Rate = distance ÷ time = ${num(d)} ÷ ${num(t)} = ${s} miles per hour.` };
  },
  interest(r) {
    const p = r.pick([200, 400, 500, 800, 1000]), rate = r.pick([2, 3, 4, 5]), t = r.int(2, 4); const i = p * rate * t / 100;
    return { q: `How much simple interest is earned on ${money(p)} at ${rate}% per year for ${t} years?`, ans: money(i), traps: [money(p * rate / 100), money(p + i), money(p * rate * t / 10)], why: `Interest = principal × rate × time = ${money(p)} × ${num(rate / 100)} × ${t} = ${money(i)}.` };
  },
  taxTip(r) {
    const bill = r.pick([20, 30, 40, 50, 60, 80]), p = r.pick([5, 8, 10, 15, 20]); const who = r.pick(NAMES); const extra = bill * p / 100;
    return { q: `${who}'s meal costs ${money(bill)}. With a ${p}% tip added, what is the total?`, ans: money(bill + extra), traps: [money(extra), money(bill + p), money(bill - extra)], why: `${p}% of ${money(bill)} is ${money(extra)}. ${money(bill)} + ${money(extra)} = ${money(bill + extra)}.` };
  },
  rounding(r) {
    const n = r.int(12000, 98999) + r.int(100, 899) / 1000; const place = r.pick(['hundred', 'thousand', 'tenth', 'hundredth']);
    const f = { hundred: (v) => Math.round(v / 100) * 100, thousand: (v) => Math.round(v / 1000) * 1000, tenth: (v) => Math.round(v * 10) / 10, hundredth: (v) => Math.round(v * 100) / 100 };
    const fmt = (v) => commas(num(v, 3).split('.')[0]) + (num(v, 3).includes('.') ? '.' + num(v, 3).split('.')[1] : '');
    const ans = f[place](n); const others = Object.keys(f).filter((k) => k !== place).map((k) => fmt(f[k](n)));
    return { q: `What is ${fmt(n)} rounded to the nearest ${place}?`, ans: fmt(ans), traps: others, why: `Look at the digit to the right of the ${place}s place to decide whether to round up or down: ${fmt(ans)}.` };
  },
  gcfLcm(r) {
    const [a, b] = r.pick([[12, 18], [8, 12], [15, 20], [9, 12], [6, 10], [14, 21], [16, 24], [10, 15], [18, 24], [20, 30]]); const g = gcd(a, b), l = lcm(a, b);
    return r.bool()
      ? { q: `What is the greatest common factor of ${a} and ${b}?`, ans: String(g), traps: [String(l), String(a * b), String(g === 2 ? 4 : 2)], why: `The largest number that divides both ${a} and ${b} evenly is ${g}.`, fill: 'int', val: g }
      : { q: `What is the least common multiple of ${a} and ${b}?`, ans: String(l), traps: [String(g), String(a * b), String(l + a)], why: `The smallest number that both ${a} and ${b} divide into evenly is ${l}.`, fill: 'int', val: l };
  },
  primes(r) {
    const primes = [11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97];
    const comps = [21, 27, 33, 39, 49, 51, 57, 63, 69, 77, 81, 87, 91, 93, 99];
    const p = r.pick(primes); const c = r.sample(comps, 3);
    return { q: 'Which of these numbers is prime?', ans: String(p), traps: c.map(String), why: `${p} has no factors other than 1 and itself. ${c.map((x) => `${x} = ${smallFactor(x)} × ${x / smallFactor(x)}`).join('; ')}.` };
  },
  probability(r) {
    const colors = r.sample(['red', 'blue', 'green', 'yellow', 'white'], 3); const n = [r.int(2, 6), r.int(2, 6), r.int(2, 7)]; const tot = n[0] + n[1] + n[2];
    const ans = frStr(fr(n[0], tot));
    return { q: `A bag holds ${n[0]} ${colors[0]}, ${n[1]} ${colors[1]}, and ${n[2]} ${colors[2]} marbles. If one marble is drawn at random, what is the probability that it is ${colors[0]}?`, ans, traps: [frStr(fr(n[0], n[1] + n[2])), frStr(fr(1, 3)), frStr(fr(tot - n[0], tot)), frStr(fr(1, n[0]))], why: `There are ${tot} marbles and ${n[0]} are ${colors[0]}: ${n[0]}/${tot}${ans !== `${n[0]}/${tot}` ? ` = ${ans}` : ''}.`, fill: 'frac' };
  },
  median(r) {
    const n = r.pick([5, 7]); const arr = Array.from({ length: n }, () => r.int(3, 30)); const sorted = arr.slice().sort((a, b) => a - b);
    const med = sorted[(n - 1) / 2]; const mean = Math.round(arr.reduce((a, b) => a + b, 0) / n);
    return { q: `What is the median of this set of numbers?\n${arr.join(', ')}`, ans: String(med), traps: [String(arr[(n - 1) / 2]), String(mean), String(sorted[n - 1] - sorted[0])], why: `Put the numbers in order: ${sorted.join(', ')}. The middle number is ${med}.`, fill: 'int', val: med };
  },
  compareForms(r) {
    const sets = [
      { opts: [['0.6', 0.6], ['5/8', 0.625], ['62%', 0.62], ['7/12', 0.5833]], note: '5/8 = 0.625 and 7/12 is about 0.583' },
      { opts: [['0.7', 0.7], ['3/4', 0.75], ['72%', 0.72], ['2/3', 0.667]], note: '3/4 = 0.75 and 2/3 is about 0.667' },
      { opts: [['0.35', 0.35], ['3/8', 0.375], ['1/3', 0.333], ['36%', 0.36]], note: '3/8 = 0.375 and 1/3 is about 0.333' },
      { opts: [['0.8', 0.8], ['5/6', 0.833], ['82%', 0.82], ['7/9', 0.7778]], note: '5/6 is about 0.833 and 7/9 is about 0.778' },
      { opts: [['0.45', 0.45], ['4/9', 0.444], ['2/5', 0.4], ['48%', 0.48]], note: '4/9 is about 0.444 and 2/5 = 0.4' },
    ];
    const s = r.pick(sets); const most = r.bool(0.7); const sorted = s.opts.slice().sort((a, b) => a[1] - b[1]);
    const key = most ? sorted[3] : sorted[0];
    return { q: `Which of these has the ${most ? 'greatest' : 'least'} value?`, ans: key[0], traps: s.opts.filter((o) => o !== key).map((o) => o[0]), why: `Change each to a decimal to compare (${s.note}). The ${most ? 'greatest' : 'least'} is ${key[0]}.` };
  },
  placeValue(r) {
    const digits = r.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 6); const n = digits.slice(0, 4).join('') + '.' + digits.slice(4).join('');
    const places = ['thousands', 'hundreds', 'tens', 'ones', 'tenths', 'hundredths']; const i = r.int(0, 5);
    return { q: `In the number ${commas(digits.slice(0, 4).join(''))}.${digits.slice(4).join('')}, which digit is in the ${places[i]} place?`, ans: String(digits[i]), traps: [digits[(i + 1) % 6], digits[(i + 5) % 6], digits[(i + 3) % 6]].map(String), why: `Reading ${n} from the left: thousands, hundreds, tens, ones, then tenths and hundredths after the decimal point. The ${places[i]} digit is ${digits[i]}.` };
  },
  wordAge(r) {
    const who = r.sample(NAMES, 2); const y = r.int(6, 14), k = r.int(2, 4), d = r.int(1, 6); const older = k * y + d;
    return { q: `${who[0]} is ${d} years older than ${k} times ${who[1]}'s age. If ${who[1]} is ${y}, how old is ${who[0]}?`, ans: String(older), traps: [String(k * (y + d)), String(k * y - d), String(y + k + d)], why: `${k} × ${y} = ${k * y}, and ${k * y} + ${d} = ${older}.`, fill: 'int', val: older };
  },
  consecutive(r) {
    const n = r.int(8, 40); const sum = 3 * n;
    return { q: `The sum of three consecutive whole numbers is ${sum}. What is the largest of the three?`, ans: String(n + 1), traps: [String(n), String(n - 1), String(n + 2)], why: `The middle number is ${sum} ÷ 3 = ${n}, so the numbers are ${n - 1}, ${n}, and ${n + 1}.`, fill: 'int', val: n + 1 };
  },
};

// Show negative numbers with a true minus sign, matching the operators in the stems.
const minus = (s) => String(s).replace(/(^|[\s(=])-(?=\d)/g, '$1−');
function sup(n) { return String(n).split('').map((c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+c]).join(''); }
function smallFactor(x) { for (let f = 2; f * f <= x; f++) if (x % f === 0) return f; return x; }

function filler(rng, g) {
  if (g.fill === 'int' && Number.isFinite(g.val)) {
    return () => { let v = g.val; while (v === g.val || (!g.allowNeg && v < 0)) v = g.val + rng.int(-9, 9); return num(v); };
  }
  if (g.fill === 'dec' && Number.isFinite(g.val)) {
    return () => num(Math.abs(g.val + rng.int(-9, 9) / 10 || 0.5));
  }
  if (g.fill === 'frac') {
    return () => { const d = rng.pick([3, 4, 5, 6, 8, 10, 12]); return frStr(fr(rng.int(1, d + 3), d)); };
  }
  return null;
}

export const MATH_TYPES = Object.keys(G);

export function mathItem(rng, type = null) {
  for (let tries = 0; tries < 60; tries++) {
    const t = type || rng.pick(MATH_TYPES);
    const g = G[t](rng);
    if (!g) continue;
    try {
      const fill = filler(rng, g);
      const built = mc(rng, minus(g.ans), g.traps.map(minus), { fill: fill && (() => minus(fill())) });
      return { section: 'math', type: t, stem: minus(g.q), choices: built.choices, answer: built.answer, explain: minus(g.why) };
    } catch (e) { /* too few distinct wrong answers for these numbers; draw again */ }
  }
  throw new Error('mathItem: could not build ' + type);
}
