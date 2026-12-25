import { createClient, isAuthRetryableFetchError } from '@supabase/supabase-js';
import { session as here, trying, type Home } from './db';
// From inside a private copy the server is asked only for the study's key; who the person is there is not its business.
const session = trying ? { get: () => null, set: () => {} } : here;

// The publishable key is meant to be public: it only says which project is meant. Rights come from the person's signed session.
const api = createClient(import.meta.env.VITE_SERVER_URL, import.meta.env.VITE_SERVER_KEY, { auth: { storageKey: 'tourguide-trial-session', detectSessionInUrl: false } });
const known = api.auth.getSession().then(({ data }) => session.set(data.session?.user.id ?? null));
api.auth.onAuthStateChange((_, s) => { setTimeout(() => session.set(s?.user.id ?? null)); });

const fail = (e: { message: string; name?: string }) => new Error(/failed to fetch|networkerror|load failed|fetch failed/i.test(e.message) || isAuthRetryableFetchError(e) ? 'offline' : e.message);
/** Usernames stand in for e-mail addresses, so the trial collects none. The domain cannot exist. */
const address = (username: string) => `${username.toLowerCase()}@trial.invalid`;
async function account(body: Record<string, unknown>) {
  const { data, error } = await api.functions.invoke('account', { body });
  if (error) { const why = await (error.context as Response | undefined)?.json?.().catch(() => null); throw new Error(why?.error ?? 'offline'); }
  return data;
}

export const home: Home = {
  async call(name, args) {
    await known;
    const { data, error } = await api.rpc(name, args);
    if (error) throw fail(error);
    return data;
  },
  async leave() { await api.auth.signOut({ scope: 'local' }); },
  async signIn(username, password) {
    const { data, error } = await api.auth.signInWithPassword({ email: address(username), password });
    if (error) throw error.code === 'invalid_credentials' ? new Error('wrong_login') : fail(error);
    session.set(data.user.id);
  },
  async signUp(v) { await account({ action: 'signup', ...v }); await home.signIn!(v.username, v.password); },
  async close() { await account({ action: 'close' }); },
  async enterDemo(id, code) {
    const { token_hash } = await account({ action: 'demo', id, code });
    const { data, error } = await api.auth.verifyOtp({ token_hash, type: 'magiclink' });
    if (error) throw fail(error);
    session.set(data.user?.id ?? null);
  },
};
