import { api } from "../../api/client";
import { toast } from "../ui";
import { PromptDialog } from "./PromptDialog";
import { useEditorStore } from "../../stores/editorStore";
import { useOverlayStore } from "../../stores/overlayStore";
import { useProjectStore } from "../../stores/projectStore";

export function NewFileDialog() {
  const overlay = useOverlayStore((s) => s.current);
  const close = useOverlayStore((s) => s.close);
  const open = overlay?.kind === "new-file";
  const defaultPath = overlay?.kind === "new-file" ? overlay.defaultPath ?? "sections/new-section.tex" : "";
  return (
    <PromptDialog
      open={open}
      title="New file"
      label="File path"
      hint="Relative to the project root."
      placeholder="sections/intro.tex"
      defaultValue={defaultPath}
      confirmLabel="Create"
      onConfirm={async (path) => {
        const project = useProjectStore.getState().project;
        if (!project) throw new Error("No project open");
        await api.createFile(project.id, { path, content: "" });
        await useProjectStore.getState().refreshTree();
        await useEditorStore.getState().openFile(path);
        toast.success(`Created ${path}`);
      }}
      onClose={close}
    />
  );
}
