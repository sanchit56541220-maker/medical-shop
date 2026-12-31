import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const rootEl = document.getElementById('root');

if (rootEl) {
  try {
    createRoot(rootEl).render(<App />);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    rootEl.innerHTML = `<div style="font-family:system-ui,sans-serif;padding:32px;max-width:560px;margin:48px auto;background:#fff;border:1px solid #d4e4dc;border-radius:16px;color:#0f261f"><h1 style="margin:0 0 8px;color:#072e23;font-size:20px">Unable to load page</h1><p style="margin:0;color:#466159;font-size:14px">${msg.replace(/</g, '&lt;')}</p></div>`;
  }
}
