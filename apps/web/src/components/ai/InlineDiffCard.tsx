import { Check, FileText, X } from "lucide-react";
import type { FileDiff } from "@plume/shared";
import { IconButton, toast } from "../ui";
import { cn } from "../../lib/cn";
import { useActiveConversation, useAiStore } from "../../stores/aiStore";
import { useEditorStore } from "../../stores/editorStore";

export function InlineDiffCard({ file }: { file: FileDiff }) {
  const conversation = useActiveConversation();
  const acceptFile = useAiStore((s) => s.acceptFile);
  const rejectFile = useAiStore((s) => s.rejectFile);

  const added = file.hunks.reduce((n, h) => n + h.lines.filter((l) => l.type === "add").length, 0);
  const removed = file.hunks.reduce((n, h) => n + h.lines.filter((l) => l.type === "delete").length, 0);

  const onAccept = async () => {
    if (!conversation) return;
    try {
      await acceptFile(conversation.id, file.path);
      toast.success(`Accepted ${file.path}`);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const onReject = async () => {
    if (!conversation) return;
    try {
      await rejectFile(conversation.id, file.path);
      toast.info(`Rejected ${file.path}`);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const onJump = async () => {
    const editor = useEditorStore.getState();
    try {
      if (editor.currentFile !== file.path) {
        await editor.openFile(file.path);
      }
      const firstHunk = file.hunks[0];
      if (firstHunk) {
        useEditorStore.getState().requestScroll(file.path, firstHunk.oldStart);
      }
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <div className={cn("ai-diff-card", file.conflict && "is-conflict")}>
      <div className="ai-diff-card__head">
        <button
          type="button"
          className="ai-diff-card__path"
          onClick={() => void onJump()}
          title="Open in editor"
        >
          <FileText size={12} />
          <span style={{ marginLeft: 4 }}>{file.path}</span>
        </button>
        <span className="ai-diff-card__stats">
          <span className="added">+{added}</span>
          <span className="removed">−{removed}</span>
        </span>
        <IconButton icon={<Check size={13} />} label="Accept" size="sm" onClick={() => void onAccept()} />
        <IconButton icon={<X size={13} />} label="Reject" size="sm" onClick={() => void onReject()} />
      </div>
    </div>
  );
}
