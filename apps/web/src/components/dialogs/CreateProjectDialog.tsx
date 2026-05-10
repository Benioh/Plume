import { useEffect, useState } from "react";
import { api } from "../../api/client";
import { Button, Field, Input, Modal, toast } from "../ui";
import { useEditorStore } from "../../stores/editorStore";
import { useOverlayStore } from "../../stores/overlayStore";
import { useProjectStore } from "../../stores/projectStore";

export function CreateProjectDialog() {
  const overlay = useOverlayStore((s) => s.current);
  const open = overlay?.kind === "create-project";
  const close = useOverlayStore((s) => s.close);
  const setProject = useProjectStore((s) => s.setProject);
  const [parentPath, setParentPath] = useState("");
  const [name, setName] = useState("my-paper");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setParentPath("");
      setName("my-paper");
    }
  }, [open]);

  const submit = async () => {
    if (!parentPath.trim() || !name.trim()) {
      toast.warning("Both fields are required");
      return;
    }
    setBusy(true);
    try {
      const project = await api.createProject({ parentPath, name, template: "basic-latex" });
      await setProject(project);
      await useEditorStore.getState().openFile(project.rootFile);
      toast.success(`Created ${project.name}`);
      close();
    } catch (e) {
      toast.error(`Create failed: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title="Create new project"
      size="md"
      footer={
        <>
          <Button onClick={close}>Cancel</Button>
          <Button variant="primary" onClick={() => void submit()} disabled={busy}>Create</Button>
        </>
      }
    >
      <Field label="Parent directory" hint="Absolute server path where the project folder will be created.">
        <Input value={parentPath} onChange={(e) => setParentPath(e.target.value)} placeholder="/home/user/papers" autoFocus />
      </Field>
      <Field label="Project name">
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="my-paper" />
      </Field>
    </Modal>
  );
}
