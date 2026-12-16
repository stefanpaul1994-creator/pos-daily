import { Component, type ReactNode } from 'react';

/** Prinde erorile de randare și oferă o cale de recuperare fără pierderea datelor (care rămân în IndexedDB). */
export class ErrorBoundary extends Component<{ children: ReactNode }, { err: Error | null }> {
  state = { err: null as Error | null };
  static getDerivedStateFromError(err: Error) { return { err }; }
  componentDidCatch(err: Error) { console.error(err); }
  render() {
    if (!this.state.err) return this.props.children;
    return (
      <div style={{ padding: 24, paddingTop: 'max(env(safe-area-inset-top), 24px)', color: '#F5F5F7', fontFamily: 'system-ui' }}>
        <h1 style={{ fontSize: 22, fontWeight: 700 }}>A apărut o eroare</h1>
        <p style={{ color: '#8E8E93', margin: '8px 0 16px' }}>Datele tale sunt în siguranță, salvate local. Reîncearcă sau revino la ecranul principal.</p>
        <pre style={{ fontSize: 12, color: '#FF453A', whiteSpace: 'pre-wrap', background: '#15171B', padding: 12, borderRadius: 16 }}>{String(this.state.err.message)}</pre>
        <button onClick={() => { window.location.hash = '/daily'; this.setState({ err: null }); }} style={{ marginTop: 16, height: 44, padding: '0 18px', borderRadius: 16, background: '#FF6B00', color: '#000', fontWeight: 600, border: 0 }}>Înapoi la Daily</button>
      </div>
    );
  }
}
