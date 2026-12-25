import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
import { defineConfig, loadEnv, type Plugin } from 'vite';

const csp = (server: string) => `default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; connect-src 'self' ${server}; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; manifest-src 'self'; frame-src https://platform.twitter.com https://www.youtube-nocookie.com; base-uri 'none'; form-action 'none'`;

/** Adds the security policy, and a service worker that knows every built file, so the app also opens offline. */
const finish = (server: string): Plugin => ({
  name: 'finish', apply: 'build', enforce: 'post',
  transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: csp(server) }, injectTo: 'head-prepend' }],
  generateBundle(_, bundle) {
    // The published site does not fetch the browser's own database ahead: about 10 MB that only those who try a role need.
    const own = (f: string) => !!server && (/\.(wasm|data|gz)$/.test(f) || /db\.worker|local-|pglite/.test(f));
    const files = Object.keys(bundle).filter((f) => /\.(js|css|wasm|data|woff2|webp|svg|gz)$/.test(f) && !own(f)).sort();
    const pictures = createHash('sha256'); for (const dir of ['public/photos', 'public/shop']) for (const f of readdirSync(dir).filter((x) => x.endsWith('.webp')).sort()) pictures.update(f).update(readFileSync(`${dir}/${f}`));
    const version = createHash('sha256').update(files.join() + JSON.stringify(bundle['index.html'] ?? '')).digest('hex').slice(0, 12);
    const source = readFileSync('src/sw.js', 'utf8').replace('__NAME__', process.env.SITE_NAME ?? 'tourguide-').replace('__VERSION__', version).replace('__PHOTOS__', pictures.digest('hex').slice(0, 12)).replace('__FILES__', JSON.stringify(files));
    this.emitFile({ type: 'asset', fileName: 'sw.js', source });
  },
});

/** `vite build --mode trial` makes the site, which talks to the shared server (see .env.trial). Without it: the version whose database lives in the browser, for development and tests. */
export default defineConfig(({ mode }) => {
 const server = loadEnv(mode, '.').VITE_SERVER_URL ?? '';
 return {
  base: './',
  plugins: [react(), tailwind(), finish(server)],
  worker: { format: 'es' },
  optimizeDeps: { exclude: ['@electric-sql/pglite'] },
  build: { target: 'es2022', assetsInlineLimit: 0, outDir: server ? 'dist-trial' : 'dist', chunkSizeWarningLimit: 1500 },
 };
});
