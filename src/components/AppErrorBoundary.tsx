import { Component, type ErrorInfo, type ReactNode } from "react";

interface State {
  error: Error | null;
}

export class AppErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("Factorio AI Optimizer recovered from a UI error", error, info);
  }

  render(): ReactNode {
    if (!this.state.error) return this.props.children;
    return (
      <main className="recovery-screen" role="alert">
        <span className="eyebrow">RECOVERABLE UI ERROR</span>
        <h1>The companion protected the page from going blank.</h1>
        <p>{this.state.error.message}</p>
        <button onClick={() => this.setState({ error: null })}>Return to a safe planner</button>
      </main>
    );
  }
}
