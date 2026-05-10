import { api } from "../../api/client";
import { toast } from "../ui";
import { PromptDialog } from "./PromptDialog";
import { useOverlayStore } from "../../stores/overlayStore";
import { useProjectStore } from "../../stores/projectStore";

export function NewFolderDialog() {
  const overlay = useOverlayStore((s) => s.current);
  const close = useOverlayStore((s) => s.close);
  const open = overlay?.kind === "new-folder";
  const defaultPath = overlay?.kind === "new-folder" ? overlay.defaultPath ?? "sections" : "";
  return (
    <PromptDialog
      open={open}
      title="New folder"
      label="Folder path"
      placeholder="sections"
      defaultValue={defaultPath}
      confirmLabel="Create"
      onConfirm={async (path) => {
        const project = useProjectStore.getState().project;
        if (!project) throw new Error("No project open");
        await api.createFile(project.id, { path, kind: "directory" });
        await useProjectStore.getState().refreshTree();
        toast.success(`Created folder ${path}`);
      }}
      onClose={close}
    />
  );
}
