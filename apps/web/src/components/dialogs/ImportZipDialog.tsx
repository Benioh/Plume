import { useEffect, useState } from "react";
import { api } from "../../api/client";
import { Button, Field, Input, Modal, toast } from "../ui";
import { useEditorStore } from "../../stores/editorStore";
import { useOverlayStore } from "../../stores/overlayStore";
import { useProjectStore } from "../../stores/projectStore";

export function ImportZipDialog() {
  const overlay = useOverlayStore((s) => s.current);
  const open = overlay?.kind === "import-zip";
  const close = useOverlayStore((s) => s.close);
  const setProject = useProjectStore((s) => s.setProject);
  const [file, setFile] = useState<File | null>(null);
  const [parent, setParent] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setFile(null);
      setParent("");
      setName("");
    }
  }, [open]);

  const submit = async () => {
    if (!file) {
      toast.warning("Pick a .zip archive");
      return;
    }
    if (!name.trim()) {
      toast.warning("Project name is required");
      return;
    }
    setBusy(true);
    try {
      const project = await api.importZip(file, parent, name);
      await setProject(project);
      await useEditorStore.getState().openFile(project.rootFile);
      toast.success(`Imported ${project.name}`);
      close();
    } catch (e) {
      toast.error(`Import failed: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title="Import ZIP"
      size="md"
      footer={
        <>
          <Button onClick={close}>Cancel</Button>
          <Button variant="primary" onClick={() => void submit()} disabled={busy || !file}>Import</Button>
        </>
      }
    >
      <Field label="ZIP file">
        <input
          type="file"
          accept=".zip"
          onChange={(e) => {
            const nextFile = e.target.files?.[0] ?? null;
            setFile(nextFile);
            if (nextFile && !name.trim()) {
              setName(nextFile.name.replace(/\.zip$/i, ""));
            }
          }}
        />
      </Field>
      <Field label="Project name">
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="my-paper" />
      </Field>
      <Field label="Target parent directory" hint="Leave blank to use Plume's project folder.">
        <Input value={parent} onChange={(e) => setParent(e.target.value)} placeholder="/home/user/papers" />
      </Field>
    </Modal>
  );
}
