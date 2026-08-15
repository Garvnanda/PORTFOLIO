import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.tsx';
import { HeliDemo } from './ui/HeliDemo.tsx';

/**
 * `?demo=heli` swaps the sim for the helicopter asset viewer.
 *
 * A query param rather than a router: the viewer is a temporary fixture for
 * judging the pivot before `sim/` is rewritten, and it should cost one line to
 * delete. See ui/HeliDemo.tsx.
 */
const isHeliDemo = new URLSearchParams(window.location.search).get('demo') === 'heli';

createRoot(document.getElementById('root')!).render(
  <StrictMode>{isHeliDemo ? <HeliDemo /> : <App />}</StrictMode>,
);
