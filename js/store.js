// Everything a learner does is kept in the browser first, so the site works with no account
// and no network. Results leave the device only for a signed-in learner (see cloud.js and app.js).
import { CONFIG } from './config.js';

const KEY = 'stanique.hspt.v1';

export const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = (Math.random() * 16) | 0; return (c === 'x' ? r : (r & 3) | 8).toString(16); }));

export const blank = () => ({ v: 1, id: uuid(), nick: '', testDate: CONFIG.defaultTestDate, created: new Date().toISOString(), sessions: [], results: [], seen: [], run: null, paid: false, owner: null, coach: false });

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) { const s = JSON.parse(raw); if (s && s.v === 1) return { ...blank(), ...s }; }
  } catch (e) { /* unreadable storage: start clean */ }
  return blank();
}

export function save(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage full or blocked: keep going in memory */ }
}

export function recordResult(state, result, sessionId, seenKeys) {
  const day = localDay();
  const summary = { id: sessionId, day, at: new Date().toISOString(), kind: result.kind, n: result.n, correct: result.correct, unanswered: result.unanswered,
    secondsUsed: result.secondsUsed, secondsAllowed: result.secondsAllowed, bySection: result.bySection, byType: result.byType, away: result.away || { n: 0, seconds: 0 } };
  state.sessions.push(summary);
  state.results.push({ id: sessionId, day, ...result });
  if (state.results.length > 20) state.results = state.results.slice(-20);
  state.seen = [...new Set([...state.seen, ...seenKeys])];
  state.run = null;
  save(state);
  return summary;
}

export const hasAccess = (state) => CONFIG.openAccess || state.paid === true;

// Sessions from this device and from the account, one copy of each, oldest first.
export function mergeSessions(local, remote) {
  const by = new Map();
  for (const x of [...(remote || []), ...(local || [])]) if (x && x.id) by.set(x.id, x);
  const t = (x) => Date.parse(x.at) || Date.parse(x.day + 'T12:00:00') || 0;
  return [...by.values()].sort((a, b) => t(a) - t(b));
}
