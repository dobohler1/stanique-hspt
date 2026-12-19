// Coaching: turns a learner's results into the few things most worth working on.
// Counted by code from their own answers. No AI, no guesses about the learner.

// weight = roughly how many of the real test's 298 questions are of this kind.
export const SKILLS = {
  synonym: { section: 'verbal', name: 'Synonyms', weight: 15, tip: 'Say what the word means in your own words before you look at the choices, then find the closest match. If you only half know the word, think of a sentence you have heard it in.' },
  antonym: { section: 'verbal', name: 'Antonyms', weight: 9, tip: 'Read the stem twice: it asks for the OPPOSITE. Decide what the word means first, then flip it. The most common miss is picking the synonym.' },
  analogy: { section: 'verbal', name: 'Analogies', weight: 10, tip: 'Turn the first pair into a short sentence ("A glove is worn on a hand"). Then put the second word into the same sentence. Only one choice will fit.' },
  classification: { section: 'verbal', name: 'Classification', weight: 16, tip: 'Name the group that three of the words share, out loud in your head ("these are all bones"). The answer is the one that does not fit that name. If two seem not to fit, your group name is too narrow.' },
  logic: { section: 'verbal', name: 'Logic', weight: 10, tip: 'Sketch the order on scratch paper (A > B > C). If the third statement compares two things the first two never connect, the answer is "uncertain". Do not use what seems likely in real life.' },
  series: { section: 'quant', name: 'Number series', weight: 18, tip: 'Write the difference between each pair of neighbors. If the differences are not steady, check for two patterns taking turns (look at every other number) or for multiplying.' },
  reasoning: { section: 'quant', name: 'Number reasoning', weight: 17, tip: 'Work from the end of the sentence backward. Find "1/3 of 27" first, then do what the start of the sentence says to it. Write each step down; these are missed by doing two steps at once.' },
  comparison: { section: 'quant', name: 'Comparisons', weight: 17, tip: 'Work out (A), (B) and (C) as plain numbers and write them next to the letters before reading any choice. Then test each choice against your three numbers.' },
  'passage:main': { section: 'reading', name: 'Reading: main idea and purpose', weight: 10, tip: 'The main idea covers the whole passage, not one paragraph. Cross out choices that are true but only about one part, and choices that go beyond what the passage says.' },
  'passage:detail': { section: 'reading', name: 'Reading: details', weight: 12, tip: 'The answer is stated in the passage. Go back and put your finger on the sentence before choosing. Do not answer detail questions from memory.' },
  'passage:inference': { section: 'reading', name: 'Reading: inference', weight: 12, tip: 'An inference is a small step from something the passage says. Find the sentence it comes from. If you cannot point to one, the choice is a guess from outside the passage.' },
  'passage:vocab': { section: 'reading', name: 'Reading: words in context', weight: 6, tip: 'Go back to the sentence, cover the word, and put each choice in its place. Pick the one that keeps the sentence meaning the same, even if it is not the most common meaning of the word.' },
  vocabulary: { section: 'reading', name: 'Reading: vocabulary', weight: 22, tip: 'Use the phrase. "A candid answer" tells you the word describes an answer. Rule out choices that could not describe that thing, then pick the closest meaning.' },
  'usage:usage': { section: 'language', name: 'Language: usage', weight: 20, tip: 'Read each sentence in your head and check three things: does the verb match its subject, is the pronoun the right one (I/me, who/whom, its/it\'s), and is it the right word of a pair (then/than, fewer/less)?' },
  'usage:punctuation': { section: 'language', name: 'Language: punctuation', weight: 10, tip: 'Check commas (lists, after an opening clause, before "and" or "but" joining two sentences), apostrophes (owner or missing letters, never a plain plural), and the end mark.' },
  'usage:capitalization': { section: 'language', name: 'Language: capitals', weight: 10, tip: 'Capitals go on names of specific people, places, days, months, holidays and languages. Seasons, school subjects like math, and directions like "drive south" stay lowercase.' },
  'usage:none': { section: 'language', name: 'Language: "No mistakes"', weight: 0, tip: 'About one question in six has no error. If you have checked verb, pronoun, capitals and punctuation in all three sentences and found nothing, trust it and choose "No mistakes".' },
  spelling: { section: 'language', name: 'Spelling', weight: 10, tip: 'Read each sentence word by word, not for meaning. Slow down on double letters (occurred, necessary), ie/ei (receive, believe) and endings (-ance/-ence, -able/-ible).' },
  composition: { section: 'language', name: 'Composition', weight: 10, tip: 'For joining words, decide the relationship first: same direction (also, therefore) or change of direction (however, nevertheless). For "clearest sentence", prefer the shortest choice that is complete and has the describing words next to what they describe.' },
  // generic entries, used for results saved before skills were split finer
  passage: { section: 'reading', name: 'Reading: passage questions', weight: 40, tip: 'Go back to the passage for every question and find the sentence that answers it. Detail questions are stated outright; inference questions are one small step from a sentence you can point to.' },
  usage: { section: 'language', name: 'Language: usage, punctuation, capitals', weight: 40, tip: 'Check each sentence for four things in order: verb matches subject, right pronoun, capitals on specific names only, and commas, apostrophes and end marks.' },
  'math:fractions': { section: 'math', name: 'Math: fractions and decimals', weight: 11, tip: 'Adding or subtracting fractions needs a common denominator first. Multiplying does not. Dividing means flip the second fraction and multiply. For decimals, line up the points to add; count decimal places to multiply.' },
  'math:percents': { section: 'math', name: 'Math: percents, ratios and rates', weight: 11, tip: 'Turn the percent into a decimal and multiply. For a sale price, find the discount and then subtract it. For "at the same rate" problems, find the cost or amount for ONE first.' },
  'math:algebra': { section: 'math', name: 'Math: algebra', weight: 10, tip: 'Undo the operations in reverse order, doing the same thing to both sides. When you put in a negative number, write it in parentheses so the sign does not get lost.' },
  'math:geometry': { section: 'math', name: 'Math: geometry', weight: 11, tip: 'Know these cold: rectangle area = length × width, perimeter = 2 × (length + width); triangle area = ½ × base × height; circle area = πr², circumference = πd; triangle angles add to 180°; right triangle a² + b² = c².' },
  'math:number': { section: 'math', name: 'Math: number sense', weight: 11, tip: 'Order of operations: parentheses, exponents, then multiply and divide left to right, then add and subtract. Two negatives multiplied make a positive. Subtracting a negative is adding.' },
  'math:data': { section: 'math', name: 'Math: averages, probability and units', weight: 10, tip: 'Mean = total ÷ how many. Median = the middle after you put the numbers in order. Probability = the ones you want ÷ all of them. For units, write the conversion (1 foot = 12 inches) before you multiply.' },
};

const MATH_GROUP = {
  fracAdd: 'fractions', fracMul: 'fractions', decimalMul: 'fractions', decimalAdd: 'fractions', compareForms: 'fractions',
  percentOf: 'percents', percentChange: 'percents', proportion: 'percents', ratio: 'percents', interest: 'percents', taxTip: 'percents', rate: 'percents',
  linearEq: 'algebra', evaluate: 'algebra', inequality: 'algebra', wordAge: 'algebra', consecutive: 'algebra',
  rectangle: 'geometry', triangleArea: 'geometry', circle: 'geometry', angles: 'geometry', pythag: 'geometry', volume: 'geometry',
  orderOps: 'number', integers: 'number', exponents: 'number', rounding: 'number', gcfLcm: 'number', primes: 'number', placeValue: 'number',
  average: 'data', median: 'data', probability: 'data', units: 'data',
};
const PASSAGE_GROUP = { 'main idea': 'main', 'best title': 'main', "author's purpose": 'main', tone: 'main', detail: 'detail', sequence: 'detail', inference: 'inference', 'vocabulary in context': 'vocab' };

export const mathTypesIn = (group) => Object.keys(MATH_GROUP).filter((t) => MATH_GROUP[t] === group);

// The coaching skill an item belongs to.
export function skillOf(it) {
  if (it.section === 'math') return 'math:' + (MATH_GROUP[it.type] || 'number');
  if (it.type === 'passage') return 'passage:' + (PASSAGE_GROUP[it.subtype] || 'detail');
  if (it.type === 'usage') return 'usage:' + (it.cat || 'usage');
  return it.type;
}

export const skillName = (k) => (SKILLS[k] ? SKILLS[k].name : k);

// Seconds per question the real test allows, by section.
const PACE = { verbal: 16, quant: 35, reading: 24, math: 42, language: 25 };
const SECTION_NAME = { verbal: 'Verbal Skills', quant: 'Quantitative Skills', reading: 'Reading', math: 'Mathematics', language: 'Language' };

/**
 * sessions: stored summaries ({ byType: { skill: { n, correct } }, bySection: { id: { n, correct, ms } }, unanswered }).
 * Returns { focus: [top skills to work on], all: [every skill seen], pace: [notes], answered }.
 * A skill needs `min` answered questions before it is judged, so one unlucky miss is not called a weakness.
 */
export function coach(sessions, { min = 3, top = 3 } = {}) {
  const tally = {}, sec = {};
  let answered = 0, unanswered = 0;
  for (const s of sessions) {
    for (const [k0, v] of Object.entries(s.byType || {})) { const k = MATH_GROUP[k0] ? 'math:' + MATH_GROUP[k0] : k0; if (!SKILLS[k]) continue; const t = (tally[k] ||= { n: 0, correct: 0 }); t.n += v.n; t.correct += v.correct; }
    for (const [k, v] of Object.entries(s.bySection || {})) { const t = (sec[k] ||= { n: 0, correct: 0, ms: 0 }); t.n += v.n; t.correct += v.correct; t.ms += v.ms || 0; }
    answered += s.n - (s.unanswered || 0); unanswered += s.unanswered || 0;
  }
  const all = Object.entries(tally).map(([k, t]) => {
    const acc = t.correct / t.n;
    return { skill: k, name: SKILLS[k].name, section: SKILLS[k].section, n: t.n, correct: t.correct, accuracy: acc, tip: SKILLS[k].tip,
      // about how many real-test questions this is costing at the current rate
      cost: Math.round((1 - acc) * SKILLS[k].weight) };
  }).sort((a, b) => b.cost - a.cost || a.accuracy - b.accuracy);
  const focus = all.filter((s) => s.n >= min && s.accuracy < 0.8 && s.cost >= 1).slice(0, top);
  const pace = [];
  for (const [id, t] of Object.entries(sec)) {
    if (t.n < 6 || !t.ms) continue;
    const per = t.ms / 1000 / t.n, acc = t.correct / t.n, allowed = PACE[id];
    if (per < allowed * 0.5 && acc < 0.85) pace.push({ section: id, text: `${SECTION_NAME[id]}: you are answering in about ${Math.round(per)} seconds each and the test allows ${allowed}. You have time. Use it to check each answer before moving on.` });
    else if (per > allowed * 1.05) pace.push({ section: id, text: `${SECTION_NAME[id]}: about ${Math.round(per)} seconds each, and the test allows ${allowed}. When a question stalls you, pick your best guess and move on; every question is worth the same.` });
  }
  if (unanswered > 0) pace.push({ section: 'all', text: `${unanswered} ${unanswered === 1 ? 'question was' : 'questions were'} left unanswered when time ran out. A blank is always wrong and a guess is right one time in four, so fill in every answer before the clock ends.` });
  return { focus, all, pace, answered };
}
