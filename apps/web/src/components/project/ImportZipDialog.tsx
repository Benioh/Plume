// Replaced by ../dialogs/ImportZipDialog.tsx in Phase 4. Kept as a compatibility shim.
import { Upload } from "lucide-react";
import { Button } from "../ui";
import { useOverlayStore } from "../../stores/overlayStore";

export function ImportZipDialog() {
  const open = useOverlayStore((s) => s.open);
  return (
    <Button leftIcon={<Upload size={13} />} onClick={() => open({ kind: "import-zip" })}>
      Zip
    </Button>
  );
}
