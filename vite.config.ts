import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
import { defineConfig, loadEnv, type Plugin } from 'vite';

const csp = (server: string) => `default-src 'none'; script-src 'self'${server ? '' : " 'wasm-unsafe-eval'"}; worker-src 'self' blob:; connect-src 'self' ${server}; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'`;

/** Adds the security policy, and a service worker that knows every built file, so the app also opens offline. */
const finish = (server: string, mode: string): Plugin => ({
  name: 'finish', apply: 'build', enforce: 'post',
  transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: csp(server) }, injectTo: 'head-prepend' }],
  generateBundle(_, bundle) {
    const files = Object.keys(bundle).filter((f) => /\.(js|css|wasm|data|woff2|webp|gz)$/.test(f)).sort().concat(readdirSync('public/photos').map((f) => `photos/${f}`));
    const version = createHash('sha256').update(files.join() + JSON.stringify(bundle['index.html'] ?? '')).digest('hex').slice(0, 12);
    const source = readFileSync('src/sw.js', 'utf8').replace('__NAME__', mode === 'design' ? 'tgdesign-' : server ? 'tgtrial-' : 'tourguide-').replace('__VERSION__', version).replace('__FILES__', JSON.stringify(files));
    this.emitFile({ type: 'asset', fileName: 'sw.js', source });
  },
});

/** `vite build --mode trial` makes the version that talks to the shared server (see .env.trial). */
export default defineConfig(({ mode }) => {
 const server = loadEnv(mode, '.').VITE_SERVER_URL ?? '';
 return {
  base: './',
  plugins: [react(), tailwind(), finish(server, mode)],
  worker: { format: 'es' },
  optimizeDeps: { exclude: ['@electric-sql/pglite'] },
  build: { target: 'es2022', assetsInlineLimit: 0, outDir: mode === 'design' ? 'dist-design' : server ? 'dist-trial' : 'dist', chunkSizeWarningLimit: 1500 },
 };
});
