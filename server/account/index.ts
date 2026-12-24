import { createClient } from 'npm:@supabase/supabase-js@2';

// Opens and closes accounts, and lets holders of the trial code in as the ready-made demo people.
// The service key stays here, on the server. JWT checking is off at the gate because people without an account call this; `close` checks the session itself.
const url = Deno.env.get('SUPABASE_URL')!;
const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } });
const origins = ['https://profalzamli-hue.github.io', 'http://localhost:4173'];
const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const hash = async (s: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
const same = async (a: string, b: string) => { const [x, y] = await Promise.all([hash(a), hash(b)]); let d = 0; x.forEach((v, i) => { d |= v ^ y[i]; }); return d === 0; };
class Refused extends Error {}
async function db(name: string, args: Record<string, unknown>) {
  const { data, error } = await admin.rpc(name, args);
  if (error) throw /^(not_authorized|has_bookings)$/.test(error.message) ? new Refused(error.message) : new Error(error.message);
  return data;
}
const limit = async (bucket: string, max: number, minutes: number) => { if (!(await db('may_try', { p_bucket: bucket, p_max: max, p_minutes: minutes }))) throw new Refused('too_many_tries'); };

async function handle(req: Request) {
  const v = await req.json().catch(() => ({}));
  // Only a short hash of the network address is kept, for two days, to count attempts.
  const from = hex(await hash(`${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!.slice(-20)}${(req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim()}`)).slice(0, 16);
  if (v.action === 'signup') {
    const name = String(v.name ?? '').trim(), username = String(v.username ?? '').toLowerCase(), password = String(v.password ?? '');
    if (!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(username) || name.length < 2 || name.length > 80 || password.length < 10 || password.length > 72 || !['ar', 'en'].includes(v.lang)) throw new Refused('check');
    await limit(`signup:${from}`, 10, 60); await limit('signup:all', 200, 60);
    const { data, error } = await admin.auth.admin.createUser({ email: `${username}@trial.invalid`, password, email_confirm: true });
    if (error) { if (error.code === 'email_exists') throw new Refused('username_taken'); if (error.code === 'weak_password') throw new Refused('weak_password'); throw error; }
    try { await db('open_account', { p_id: data.user.id, p_name: name, p_lang: v.lang }); } catch (e) { await admin.auth.admin.deleteUser(data.user.id); throw e; }
    return { ok: true };
  }
  if (v.action === 'demo') {
    const code = Deno.env.get('TRIAL_CODE');
    if (!code || code.length < 8) throw new Refused('demo_closed');
    await limit(`demo:${from}`, 30, 60); await limit('demo:all', 300, 60);
    if (!(await same(String(v.code ?? ''), code))) throw new Refused('wrong_code');
    if (!uuid.test(v.id) || !(await db('is_demo_account', { p_id: v.id }))) throw new Refused('not_authorized');
    const email = `demo-${v.id}@trial.invalid`;
    const { error: made } = await admin.auth.admin.createUser({ id: v.id, email, email_confirm: true } as never);
    if (made && made.code !== 'email_exists') throw made;
    const { data, error } = await admin.auth.admin.generateLink({ type: 'magiclink', email });
    if (error) throw error;
    if (data.user.id !== v.id) throw new Error('demo account mismatch');
    return { token_hash: data.properties.hashed_token };
  }
  if (v.action === 'close') {
    const { data } = await admin.auth.getUser((req.headers.get('authorization') ?? '').replace(/^Bearer /i, ''));
    if (!data.user) throw new Refused('not_authorized');
    await db('close_account', { p_id: data.user.id });
    const { error } = await admin.auth.admin.deleteUser(data.user.id);
    if (error) throw error;
    return { ok: true };
  }
  throw new Refused('not_found');
}

Deno.serve(async (req) => {
  const origin = req.headers.get('origin') ?? '';
  const headers = { 'content-type': 'application/json', vary: 'origin', 'access-control-allow-origin': origins.includes(origin) ? origin : origins[0], 'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type', 'access-control-allow-methods': 'POST' };
  if (req.method === 'OPTIONS') return new Response(null, { headers });
  try { return new Response(JSON.stringify(await handle(req)), { headers }); } catch (e) {
    if (e instanceof Refused) return new Response(JSON.stringify({ error: e.message }), { status: 400, headers });
    console.error(e); return new Response(JSON.stringify({ error: 'unexpected' }), { status: 500, headers });
  }
});
