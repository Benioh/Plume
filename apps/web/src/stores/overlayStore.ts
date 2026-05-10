import { create } from "zustand";

export type Overlay =
  | { kind: "command-palette" }
  | { kind: "quick-open" }
  | { kind: "new-file"; defaultPath?: string }
  | { kind: "new-folder"; defaultPath?: string }
  | { kind: "rename"; oldPath: string }
  | { kind: "confirm-delete"; path: string }
  | { kind: "project-settings" }
  | { kind: "project-picker" }
  | { kind: "create-project" }
  | { kind: "open-path" }
  | { kind: "import-zip" }
  | { kind: "upload-asset"; defaultDir?: string }
  | { kind: "asset-preview"; path: string };

type OverlayState = {
  current: Overlay | null;
  open(overlay: Overlay): void;
  close(): void;
};

export const useOverlayStore = create<OverlayState>((set) => ({
  current: null,
  open(overlay) {
    set({ current: overlay });
  },
  close() {
    set({ current: null });
  }
}));
