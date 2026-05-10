import { ArrowRightLeft, Sparkles } from "lucide-react";
import { Button, IconButton, toast } from "../ui";
import { api } from "../../api/client";
import { useAiStore } from "../../stores/aiStore";
import { useEditorStore } from "../../stores/editorStore";
import { useProjectStore } from "../../stores/projectStore";
import { usePdfStore } from "../pdf/pdfState";

export function EditorToolbar() {
  const file = useEditorStore((s) => s.currentFile);
  const cursorLine = useEditorStore((s) => s.cursorLine);
  const cursorColumn = useEditorStore((s) => s.cursorColumn);
  const project = useProjectStore((s) => s.project);

  const forwardSync = async () => {
    if (!project || !file) return;
    try {
      const result = await api.synctexForward(project.id, { sourceFile: file, line: cursorLine, column: cursorColumn });
      if (result.ok) {
        usePdfStore.getState().setPage(result.page);
        usePdfStore.getState().setHighlight(result);
        toast.info(`Jumped to page ${result.page}`);
      } else {
        toast.warning("SyncTeX result unavailable; recompile to refresh.");
      }
    } catch (e) {
      toast.error(`SyncTeX failed: ${(e as Error).message}`);
    }
  };

  return (
    <div className="editor-toolbar">
      <span className="toolbar-label" title={file}>{file ?? "No file"}</span>
      <span className="toolbar-spacer" />
      <IconButton icon={<ArrowRightLeft size={14} />} label="Source → PDF" onClick={forwardSync} disabled={!file} />
      <Button size="sm" leftIcon={<Sparkles size={13} />} onClick={() => useAiStore.getState().setOpen(true)}>
        AI Edit
      </Button>
    </div>
  );
}
