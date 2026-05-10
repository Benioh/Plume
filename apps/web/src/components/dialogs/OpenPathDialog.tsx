import { useEffect, useState } from "react";
import { api } from "../../api/client";
import { Button, Field, Input, Modal, toast } from "../ui";
import { useEditorStore } from "../../stores/editorStore";
import { useOverlayStore } from "../../stores/overlayStore";
import { useProjectStore } from "../../stores/projectStore";

export function OpenPathDialog() {
  const overlay = useOverlayStore((s) => s.current);
  const open = overlay?.kind === "open-path";
  const close = useOverlayStore((s) => s.close);
  const setProject = useProjectStore((s) => s.setProject);
  const [path, setPath] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setPath("");
      setName("");
    }
  }, [open]);

  const submit = async () => {
    if (!path.trim() || !name.trim()) {
      toast.warning("Project name and path are required");
      return;
    }
    setBusy(true);
    try {
      const project = await api.openPath({ path, name });
      await setProject(project);
      await useEditorStore.getState().openFile(project.rootFile);
      toast.success(`Opened ${project.name}`);
      close();
    } catch (error) {
      toast.error(`Open failed: ${(error as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title="Open server path"
      size="md"
      footer={
        <>
          <Button onClick={close}>Cancel</Button>
          <Button variant="primary" onClick={() => void submit()} disabled={busy}>Open</Button>
        </>
      }
    >
      <Field label="Project name">
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="my-paper" autoFocus />
      </Field>
      <Field label="Project folder or .tex file" hint="Absolute path on the server.">
        <Input value={path} onChange={(e) => setPath(e.target.value)} placeholder="/home/user/papers/my-paper" />
      </Field>
    </Modal>
  );
}
