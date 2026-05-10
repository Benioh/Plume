import { api } from "../../api/client";
import { ConfirmModal, toast } from "../ui";
import { useEditorStore } from "../../stores/editorStore";
import { useOverlayStore } from "../../stores/overlayStore";
import { useProjectStore } from "../../stores/projectStore";

export function ConfirmDeleteDialog() {
  const overlay = useOverlayStore((s) => s.current);
  const close = useOverlayStore((s) => s.close);
  const path = overlay?.kind === "confirm-delete" ? overlay.path : "";
  return (
    <ConfirmModal
      open={overlay?.kind === "confirm-delete"}
      title={`Delete ${path}?`}
      description="This action cannot be undone. Files removed are sent to the system trash by the server when supported."
      confirmLabel="Delete"
      destructive
      onClose={close}
      onConfirm={async () => {
        const project = useProjectStore.getState().project;
        if (!project) return;
        try {
          await api.deleteFile(project.id, path);
          await useProjectStore.getState().refreshTree();
          if (useEditorStore.getState().currentFile === path) {
            await useEditorStore.getState().closeTab(path);
          }
          toast.success(`Deleted ${path}`);
        } catch (e) {
          toast.error(`Delete failed: ${(e as Error).message}`);
        }
      }}
    />
  );
}
