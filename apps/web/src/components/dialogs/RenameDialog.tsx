import { api } from "../../api/client";
import { toast } from "../ui";
import { PromptDialog } from "./PromptDialog";
import { useOverlayStore } from "../../stores/overlayStore";
import { useProjectStore } from "../../stores/projectStore";

export function RenameDialog() {
  const overlay = useOverlayStore((s) => s.current);
  const close = useOverlayStore((s) => s.close);
  const oldPath = overlay?.kind === "rename" ? overlay.oldPath : "";
  return (
    <PromptDialog
      open={overlay?.kind === "rename"}
      title="Rename"
      label="New path"
      placeholder="sections/intro.tex"
      defaultValue={oldPath}
      confirmLabel="Rename"
      validate={(value) => (value === oldPath ? "Pick a different path" : null)}
      onConfirm={async (newPath) => {
        const project = useProjectStore.getState().project;
        if (!project) throw new Error("No project open");
        await api.renameFile(project.id, { oldPath, newPath });
        await useProjectStore.getState().refreshTree();
        toast.success(`Renamed to ${newPath}`);
      }}
      onClose={close}
    />
  );
}
