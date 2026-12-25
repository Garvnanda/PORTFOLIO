import { Component, type ReactNode } from 'react';
import { liftLoader } from './loader';

/**
 * No WebGL, a lost chunk, a model that never arrived: whatever went wrong, the
 * visitor still came to see a portfolio, so the way out is the page that needs
 * none of it.
 */
export class SimBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    liftLoader(true);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="failed">
        <p>The simulator could not start on this device.</p>
        <a href="/portfolio">Open the portfolio instead</a>
      </main>
    );
  }
}
