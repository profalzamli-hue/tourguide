import '@fontsource/ibm-plex-sans-arabic/400.css';
import '@fontsource/ibm-plex-sans-arabic/500.css';
import '@fontsource/ibm-plex-sans-arabic/600.css';
import '@fontsource-variable/alexandria/index.css';
import '@fontsource-variable/reem-kufi/index.css';
import './app.css';
import { createRoot } from 'react-dom/client';
import { App } from './app';

// A picture that cannot be fetched leaves its colour, not a broken sign. Its words stay for screen readers.
addEventListener('error', (e) => { if (e.target instanceof HTMLImageElement) e.target.style.opacity = '0'; }, true);
createRoot(document.getElementById('root')!).render(<App />);
if (import.meta.env.PROD) navigator.serviceWorker?.register('sw.js').catch(() => {});
