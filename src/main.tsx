import '@fontsource/ibm-plex-sans-arabic/400.css';
import '@fontsource/ibm-plex-sans-arabic/500.css';
import '@fontsource/ibm-plex-sans-arabic/600.css';
import '@fontsource-variable/alexandria/index.css';
import './app.css';
import { createRoot } from 'react-dom/client';
import { App } from './app';
import { shared } from './db';

// A picture that cannot be fetched leaves its colour, not a broken sign. Its words stay for screen readers.
addEventListener('error', (e) => { if (e.target instanceof HTMLImageElement) e.target.style.opacity = '0'; }, true);
createRoot(document.getElementById('root')!).render(<App />);
// This address used to keep a whole database in the browser. Nothing reads it now, so free the space.
if (shared) try { indexedDB.deleteDatabase('/pglite/tourguide-1'); localStorage.removeItem('tourguide-user'); } catch { /* storage is off */ }
if (import.meta.env.PROD) navigator.serviceWorker?.register('sw.js').catch(() => {});
