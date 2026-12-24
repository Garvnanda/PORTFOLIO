import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { SimBoundary } from './ui/SimBoundary';

/**
 * Two routes, no router. Each is its own chunk, and that is the point: the skip
 * page must never pull Three into its bundle, because the person who asked for it
 * is in a hurry.
 *
 *   /portfolio    the plain page
 *   anything else the simulator
 */
// Set in index.html, before first paint, so the two routes never flash each
// other's background.
const isPage = document.documentElement.dataset.route === 'page';

const Route = isPage ? lazy(() => import('./ui/SkipPage')) : lazy(() => import('./App'));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SimBoundary>
      <Suspense fallback={null}>
        <Route />
      </Suspense>
    </SimBoundary>
  </StrictMode>,
);
