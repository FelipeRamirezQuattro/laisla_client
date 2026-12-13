import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Toaster } from 'react-hot-toast';
import App from './App';
import { registerWebMcpTools } from './agent/webmcp';
import { preloadFor } from './api/preload';
import './index.css';

registerWebMcpTools();

const container = document.getElementById('root')!;
const mount = () => createRoot(container).render(
  <StrictMode>
    <App />
    <Toaster
      position="top-right"
      toastOptions={{
        style: {
          fontFamily: 'DM Sans, system-ui, sans-serif',
          background: 'var(--color-island-dark)',
          color: '#FFFFFF',
          borderRadius: '10px',
        },
        success: {
          iconTheme: { primary: 'var(--color-success)', secondary: '#FFFFFF' },
        },
        error: {
          iconTheme: { primary: 'var(--color-error)', secondary: '#FFFFFF' },
        },
      }}
    />
  </StrictMode>
);

// Con HTML pregenerado se espera a los datos (máximo 4 s) antes de reemplazarlo.
if (container.hasChildNodes()) {
  const timeout = new Promise((resolve) => setTimeout(resolve, 4000));
  Promise.race([preloadFor(window.location.pathname), timeout]).catch(() => {}).finally(mount);
} else {
  mount();
}
