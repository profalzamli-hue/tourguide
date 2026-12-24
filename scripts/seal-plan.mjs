// Seals the project plan for the site: PLAN_CODE=.... node scripts/seal-plan.mjs /path/to/plan.json [out]. The plan and the code stay outside Git.
import { readFileSync, writeFileSync } from 'node:fs';
import { webcrypto as c } from 'node:crypto';
const [, , from, to = 'public/plan.sealed.json'] = process.argv, code = process.env.PLAN_CODE;
if (!from || !/^\d{4}$/.test(code ?? '')) throw new Error('usage: PLAN_CODE=<4 digits> node scripts/seal-plan.mjs plan.json');
const b64 = (x) => Buffer.from(x).toString('base64'), salt = c.getRandomValues(new Uint8Array(16)), iv = c.getRandomValues(new Uint8Array(12)), turns = 1_500_000;
const base = await c.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveKey']);
const key = await c.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: turns }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
const data = await c.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(JSON.parse(readFileSync(from, 'utf8')))));
writeFileSync(to, JSON.stringify({ salt: b64(salt), iv: b64(iv), turns, data: b64(data) }));
