import { Download } from "lucide-react";
import { assetUrl } from "../../api/client";
import { isImageFile } from "../../lib/files";
import { Button, Modal } from "../ui";
import { useOverlayStore } from "../../stores/overlayStore";
import { useProjectStore } from "../../stores/projectStore";

export function AssetPreviewDialog() {
  const overlay = useOverlayStore((s) => s.current);
  const close = useOverlayStore((s) => s.close);
  const project = useProjectStore((s) => s.project);
  const open = overlay?.kind === "asset-preview" && !!project;
  const filePath = overlay?.kind === "asset-preview" ? overlay.path : "";
  const url = project && filePath ? assetUrl(project.id, filePath) : "";
  const isPdf = filePath.toLowerCase().endsWith(".pdf");
  const isImage = isImageFile(filePath);

  return (
    <Modal
      open={open}
      onClose={close}
      title={filePath || "Preview"}
      size="lg"
      footer={
        <>
          <Button onClick={close}>Close</Button>
          {url && (
            <a className="btn btn--primary" href={url} download>
              <Download size={14} />
              Download
            </a>
          )}
        </>
      }
    >
      {isImage && (
        <div style={{ display: "grid", placeItems: "center", maxHeight: "70vh", overflow: "auto", background: "var(--color-bg-subtle)", border: "1px solid var(--color-border)" }}>
          <img src={url} alt={filePath} style={{ maxWidth: "100%", height: "auto", display: "block" }} />
        </div>
      )}
      {isPdf && (
        <iframe
          title={filePath}
          src={url}
          style={{ width: "100%", height: "70vh", border: "1px solid var(--color-border)", background: "var(--color-bg-subtle)" }}
        />
      )}
      {!isImage && !isPdf && (
        <p className="muted" style={{ margin: 0 }}>
          Browser preview is not available for this asset type. Use Download to inspect it locally.
        </p>
      )}
    </Modal>
  );
}
