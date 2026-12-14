import React from 'react';
import ReactDOM from 'react-dom/client';
import './App.css';

// Limpia service workers y cachés de versiones antiguas del Tamaguchi clásico.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.getRegistrations()
      .then((registrations) => registrations.forEach((registration) => registration.unregister()))
      .catch(() => {});
    if ('caches' in window) {
      caches.keys()
        .then((keys) => keys.forEach((key) => caches.delete(key)))
        .catch(() => {});
    }
  });
}

async function bootstrap(): Promise<void> {
  const root = document.getElementById('root');
  const { default: App } = await import('./App');
  ReactDOM.createRoot(root!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
  // Simulación local: persistencia en localStorage/IndexedDB, sin backend.
}

const rootEl = document.getElementById('root');
if (rootEl) rootEl.textContent = 'LOADING...';
void bootstrap();