import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("[ErrorBoundary]", error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <div
          className="flex h-screen flex-col items-center justify-center gap-4 px-8"
          style={{ background: "var(--bg-primary)", color: "var(--text-primary)" }}
        >
          <div className="font-extended text-sm text-jexxxus-pink">
            JEXXXUS Desktop encountered an error
          </div>
          <div
            className="max-w-lg rounded-lg border px-4 py-3 text-xs"
            style={{
              background: "var(--bg-surface)",
              borderColor: "var(--border-color)",
              color: "var(--text-muted)",
            }}
          >
            {this.state.error.message}
          </div>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-full bg-jexxxus-pink px-6 py-2 text-sm font-medium text-white hover:bg-jexxxus-pink/90"
          >
            Reload app
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}