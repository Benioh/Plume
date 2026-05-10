import { useEffect } from "react";
import { useAiStore } from "./stores/aiStore";
import { useCompileStore } from "./stores/compileStore";
import { useEditorStore } from "./stores/editorStore";
import { useOverlayStore } from "./stores/overlayStore";
import { useUiStore } from "./stores/uiStore";

const isEditableTarget = (target: EventTarget | null): boolean => {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName.toLowerCase();
  return tag === "input" || tag === "textarea" || tag === "select";
};

export function useKeybindings(): void {
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      const cmd = event.metaKey || event.ctrlKey;
      const shift = event.shiftKey;
      const alt = event.altKey;
      const key = event.key.toLowerCase();
      const editableTarget = isEditableTarget(event.target);

      // ESC closes any palette/dialog (handled inside Modal/palette but keep as no-op)
      if (key === "escape") return;

      if (cmd && !shift && key === "p") {
        event.preventDefault();
        useOverlayStore.getState().open({ kind: "quick-open" });
        return;
      }
      if (cmd && shift && key === "p") {
        event.preventDefault();
        useOverlayStore.getState().open({ kind: "command-palette" });
        return;
      }
      if (cmd && key === "k") {
        event.preventDefault();
        useOverlayStore.getState().open({ kind: "command-palette" });
        return;
      }
      if (cmd && shift && key === "f") {
        event.preventDefault();
        useUiStore.getState().setView("search");
        return;
      }
      if (cmd && shift && key === "o") {
        event.preventDefault();
        useUiStore.getState().setView("outline");
        return;
      }
      if (cmd && key === "b" && !editableTarget) {
        event.preventDefault();
        useUiStore.getState().setView("files");
        return;
      }
      if (cmd && key === "j") {
        event.preventDefault();
        useUiStore.getState().toggleDrawer();
        return;
      }
      if (cmd && !shift && !alt && key === "s") {
        event.preventDefault();
        void useEditorStore.getState().save();
        return;
      }
      if (cmd && key === "enter") {
        event.preventDefault();
        void useCompileStore.getState().compile("manual");
        return;
      }
      if (cmd && alt && key === "p") {
        event.preventDefault();
        useUiStore.getState().togglePdf();
        return;
      }
      if (cmd && alt && key === "a") {
        event.preventDefault();
        useAiStore.getState().setOpen(!useAiStore.getState().open);
        return;
      }
      if (cmd && shift && key === "w") {
        event.preventDefault();
        const file = useEditorStore.getState().currentFile;
        if (file) void useEditorStore.getState().closeTab(file);
        return;
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);
}
