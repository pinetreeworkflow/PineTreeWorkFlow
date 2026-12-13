import { Component, type ReactNode } from 'react';

/**
 * Some screens are downloaded the first time they're opened. If that happens
 * with no signal (before the app finished saving itself for offline use), show
 * a way back instead of a blank screen.
 */
export class ScreenLoadBoundary extends Component<{ children: ReactNode; fallback?: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    if (this.props.fallback !== undefined) return this.props.fallback;
    return (
      <main className="page center" style={{ paddingTop: 80 }}>
        <h2>This screen needs a connection once</h2>
        <p className="hint">It hasn’t been saved on this device yet. Connect to signal or Wi-Fi and try again. Your saved reports are safe.</p>
        <button type="button" className="btn" onClick={() => location.reload()}>Try again</button>
        <button type="button" className="btn alt" onClick={() => { history.replaceState(null, '', '/'); location.reload(); }}>Back to projects</button>
      </main>
    );
  }
}
