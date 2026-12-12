import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import { isNative } from './lib/platform';
import './styles.css';

// Installable web app: cache the app so it opens with no signal, and update it
// quietly in the background. The phone apps carry their files with them.
if (!isNative && 'serviceWorker' in navigator) registerSW({ immediate: true });

// Ask the browser not to clear saved-but-unsent reports and photos when space runs low.
void navigator.storage?.persist?.();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
