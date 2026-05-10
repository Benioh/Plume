import { useEffect, useMemo, useState } from "react";
import { api } from "../../api/client";
import { assetAcceptValue, isAssetFile } from "../../lib/files";
import { Button, Field, Input, Modal, toast } from "../ui";
import { useOverlayStore } from "../../stores/overlayStore";
import { useProjectStore } from "../../stores/projectStore";

export function UploadAssetDialog() {
  const overlay = useOverlayStore((s) => s.current);
  const open = overlay?.kind === "upload-asset";
  const close = useOverlayStore((s) => s.close);
  const [files, setFiles] = useState<File[]>([]);
  const [targetDir, setTargetDir] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFiles([]);
    setTargetDir(overlay.kind === "upload-asset" ? overlay.defaultDir ?? "figures" : "figures");
  }, [open, overlay]);

  const invalidFiles = useMemo(() => files.filter((file) => !isAssetFile(file.name)), [files]);

  const submit = async () => {
    const project = useProjectStore.getState().project;
    if (!project) {
      toast.warning("Open a project first");
      return;
    }
    if (!files.length) {
      toast.warning("Pick one or more image files");
      return;
    }
    if (invalidFiles.length) {
      toast.error(`Unsupported file: ${invalidFiles[0].name}`);
      return;
    }

    setBusy(true);
    try {
      const uploaded = await api.uploadAssets(project.id, files, targetDir.trim());
      await useProjectStore.getState().refreshTree();
      toast.success(`Uploaded ${uploaded.length} file${uploaded.length === 1 ? "" : "s"}`);
      close();
      if (uploaded.length === 1) {
        useOverlayStore.getState().open({ kind: "asset-preview", path: uploaded[0].path });
      }
    } catch (e) {
      toast.error(`Upload failed: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title="Upload Images"
      size="md"
      footer={
        <>
          <Button onClick={close}>Cancel</Button>
          <Button variant="primary" onClick={() => void submit()} disabled={busy || !files.length || invalidFiles.length > 0}>
            Upload
          </Button>
        </>
      }
    >
      <Field label="Files" hint=".png, .jpg, .jpeg, .svg, .pdf, and .eps are supported.">
        <input
          type="file"
          multiple
          accept={assetAcceptValue()}
          onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
        />
      </Field>
      <Field label="Target folder" hint="Relative to the project root. Leave blank for the root folder.">
        <Input value={targetDir} onChange={(e) => setTargetDir(e.target.value)} placeholder="figures" />
      </Field>
      {invalidFiles.length > 0 && (
        <p className="field-error" style={{ margin: 0 }}>
          Unsupported: {invalidFiles.map((file) => file.name).join(", ")}
        </p>
      )}
    </Modal>
  );
}
