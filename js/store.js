// Everything a learner does is kept in the browser first, so the site works with no account
// and no network. sync() is the single place where results leave the device (off until configured).
import { CONFIG } from './config.js';

const KEY = 'stanique.hspt.v1';

export const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = (Math.random() * 16) | 0; return (c === 'x' ? r : (r & 3) | 8).toString(16); }));

const blank = () => ({ v: 1, id: uuid(), nick: '', testDate: CONFIG.defaultTestDate, created: new Date().toISOString(), sessions: [], results: [], seen: [], run: null, paid: false });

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
    secondsUsed: result.secondsUsed, secondsAllowed: result.secondsAllowed, bySection: result.bySection, byType: result.byType };
  state.sessions.push(summary);
  state.results.push({ id: sessionId, day, ...result });
  if (state.results.length > 20) state.results = state.results.slice(-20);
  state.seen = [...new Set([...state.seen, ...seenKeys])];
  state.run = null;
  save(state);
  sync(state, summary);
  return summary;
}

export const hasAccess = (state) => CONFIG.openAccess || state.paid === true;

// Results leave the device only here. Until a backend is configured this does nothing.
export async function sync(state, summary) {
  if (!CONFIG.syncUrl) return;
  try {
    await fetch(CONFIG.syncUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(CONFIG.syncKey ? { apikey: CONFIG.syncKey, Authorization: 'Bearer ' + CONFIG.syncKey } : {}) },
      body: JSON.stringify({ p_learner: state.id, p_nick: state.nick, p_group: state.group || null, p_summary: summary }) });
  } catch (e) { /* offline: the result is still saved on this device */ }
}
