// Replaced by ../dialogs/OpenPathDialog.tsx in Phase 4. Kept as a compatibility shim.
import { FolderOpen } from "lucide-react";
import { Button } from "../ui";
import { useOverlayStore } from "../../stores/overlayStore";

export function OpenPathDialog() {
  const open = useOverlayStore((s) => s.open);
  return (
    <Button leftIcon={<FolderOpen size={13} />} onClick={() => open({ kind: "open-path" })}>
      Open
    </Button>
  );
}
