import { useEffect } from "react";
import { AppShell } from "../components/layout/AppShell";
import { ErrorBoundary } from "../components/ErrorBoundary";
import { ToastHost } from "../components/ui";
import { OverlayHost } from "../components/dialogs/OverlayHost";
import { useKeybindings } from "../keybindings";
import { connectEvents } from "../api/ws";
import { useCompileStore } from "../stores/compileStore";
import { useAiStore } from "../stores/aiStore";
import { useEditorStore } from "../stores/editorStore";

export function App() {
  useKeybindings();

  useEffect(() => {
    return connectEvents((event) => {
      if (event.type.startsWith("compile:")) {
        useCompileStore.getState().handleEvent(event);
      }
      if (event.type.startsWith("agent:")) {
        useAiStore.getState().handleEvent(event);
      }
    });
  }, []);

  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (useEditorStore.getState().dirty) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, []);

  return (
    <ErrorBoundary>
      <AppShell />
      <OverlayHost />
      <ToastHost />
    </ErrorBoundary>
  );
}
