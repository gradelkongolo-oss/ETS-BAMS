import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Enregistrement du Service Worker PWA uniquement hors Electron et sur HTTP(S)
if (
  typeof window !== 'undefined' &&
  !window.etsBamAPI &&
  'serviceWorker' in navigator &&
  (window.location.protocol === 'https:' ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1')
) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Silencieux en environnement restreint ou aperçu iframe
    });
  });
}

createRoot(document.getElementById('root')!).render(<App />);
