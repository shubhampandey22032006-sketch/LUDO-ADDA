import { Component } from 'react';

export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error, info) {
    console.error('Ludo Mahal crashed:', error, info);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="wrap">
        <section className="card stack">
          <h2>Kuch gadbad ho gayi</h2>
          <p className="muted">Page dobara load karo. Tumhara room aur game server par save hain.</p>
          <div><button onClick={() => location.reload()}>Reload karo</button></div>
        </section>
      </div>
    );
  }
}
