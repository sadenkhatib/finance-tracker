import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './App';
import { LegalPage } from './components/landing/LegalPage';

const root = document.getElementById('root');
if (!root) throw new Error('Root element not found');

// /privacy and /terms are public pages (linked from Google's sign-in screen),
// shown whether or not someone is signed in.
const path = window.location.pathname.replace(/\/+$/, '');
const legal = path === '/privacy' ? 'privacy' : path === '/terms' ? 'terms' : null;

createRoot(root).render(
  <StrictMode>
    {legal ? <LegalPage doc={legal} /> : <App />}
  </StrictMode>
);
