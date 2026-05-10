// Replaced by ../dialogs/CreateProjectDialog.tsx in Phase 4. Kept as a compatibility shim.
import { Plus } from "lucide-react";
import { Button } from "../ui";
import { useOverlayStore } from "../../stores/overlayStore";

export function NewProjectDialog() {
  const open = useOverlayStore((s) => s.open);
  return (
    <Button leftIcon={<Plus size={13} />} onClick={() => open({ kind: "create-project" })}>
      New
    </Button>
  );
}
