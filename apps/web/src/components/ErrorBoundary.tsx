import { Component, type ReactNode } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "./ui";

type State = { error: Error | null };

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: unknown): void {
    console.error("Plume error boundary caught", error, info);
  }

  reset = () => {
    this.setState({ error: null });
  };

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div
        style={{
          height: "100vh",
          display: "grid",
          placeItems: "center",
          padding: 32,
          background: "var(--color-bg-subtle)"
        }}
      >
        <div
          style={{
            display: "grid",
            gap: 12,
            maxWidth: 480,
            padding: 24,
            background: "var(--color-surface)",
            border: "1px solid var(--color-border)",
            borderRadius: "var(--radius-lg)",
            boxShadow: "var(--shadow-2)"
          }}
        >
          <div style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
            <span
              style={{
                display: "grid",
                placeItems: "center",
                width: 32,
                height: 32,
                borderRadius: "50%",
                background: "var(--color-danger-soft)",
                color: "var(--color-danger)"
              }}
            >
              <AlertTriangle size={18} />
            </span>
            <h2 style={{ margin: 0, fontSize: "var(--fs-lg)", fontWeight: 600 }}>Something went wrong</h2>
          </div>
          <pre
            style={{
              margin: 0,
              padding: 12,
              background: "var(--color-bg-subtle)",
              border: "1px solid var(--color-border)",
              borderRadius: "var(--radius-md)",
              fontSize: "var(--fs-sm)",
              maxHeight: 240,
              overflow: "auto"
            }}
          >
            {this.state.error.message}
          </pre>
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <Button onClick={() => location.reload()} leftIcon={<RefreshCw size={13} />}>Reload</Button>
            <Button variant="primary" onClick={this.reset}>Dismiss</Button>
          </div>
        </div>
      </div>
    );
  }
}
