// Accounts and saved progress. Loaded only when someone signs in (or is already signed in),
// so the site still works with no account and no network.
import { CONFIG } from './config.js';

let client = null, loading = null;

export const cloudOn = () => !!(CONFIG.cloudUrl && CONFIG.cloudKey);

async function sb() {
  if (!cloudOn()) return null;
  if (client) return client;
  if (!loading) {
    loading = import(CONFIG.cloudLib).then(({ createClient }) => {
      // Own storage key: other sites on this address must not share or clear this sign-in.
      client = createClient(CONFIG.cloudUrl, CONFIG.cloudKey, { auth: { storageKey: 'stanique-hspt-auth', flowType: 'pkce', detectSessionInUrl: true, persistSession: true, autoRefreshToken: true } });
      return client;
    }).catch(() => null);
  }
  return loading;
}

export async function currentUser() {
  const c = await sb();
  if (!c) return null;
  const { data } = await c.auth.getSession();
  return data && data.session ? data.session.user : null;
}

export async function signIn() {
  const c = await sb();
  if (!c) throw new Error('offline');
  const { error } = await c.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: 'select_account' } } });
  if (error) throw error;
}

export async function signOut() {
  const c = await sb();
  if (c) await c.auth.signOut({ scope: 'local' });
}

export async function rpc(name, args) {
  const c = await sb();
  if (!c) throw new Error('offline');
  const { data, error } = await c.rpc(name, args);
  if (error) throw error;
  return data;
}

// The first name from the sign-in, used once as a starting nickname. Nothing else is read from it.
export function firstName(user) {
  const m = (user && user.user_metadata) || {};
  return String(m.given_name || m.full_name || m.name || '').trim().split(/\s+/)[0].slice(0, 20);
}
