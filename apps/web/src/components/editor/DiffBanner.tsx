import { useMemo } from "react";
import { ArrowDown, ArrowUp, Check, X } from "lucide-react";
import type { FileDiff } from "@plume/shared";
import { Button, toast } from "../ui";
import { useActiveConversation, useAiStore } from "../../stores/aiStore";
import { useEditorStore } from "../../stores/editorStore";

function countChanges(file: FileDiff): { added: number; removed: number } {
  let added = 0;
  let removed = 0;
  for (const hunk of file.hunks) {
    for (const line of hunk.lines) {
      if (line.type === "add") added += 1;
      else if (line.type === "delete") removed += 1;
    }
  }
  return { added, removed };
}

export function DiffBanner() {
  const currentFile = useEditorStore((s) => s.currentFile);
  const cursorLine = useEditorStore((s) => s.cursorLine);
  const requestScroll = useEditorStore((s) => s.requestScroll);
  const conversation = useActiveConversation();
  const diff = conversation?.diff;
  const acceptFile = useAiStore((s) => s.acceptFile);
  const rejectFile = useAiStore((s) => s.rejectFile);

  const fileDiff = useMemo(() => {
    if (!currentFile) return undefined;
    return diff?.files.find((f) => f.path === currentFile);
  }, [diff, currentFile]);

  if (!fileDiff || fileDiff.hunks.length === 0 || !conversation) return null;

  const { added, removed } = countChanges(fileDiff);
  const conflict = !!fileDiff.conflict;

  const jumpToHunk = (direction: "next" | "prev") => {
    if (!currentFile) return;
    const lines = fileDiff.hunks.map((h) => h.oldStart);
    if (lines.length === 0) return;
    let target: number | undefined;
    if (direction === "next") {
      target = lines.find((ln) => ln > cursorLine) ?? lines[0];
    } else {
      const candidates = lines.filter((ln) => ln < cursorLine);
      target = candidates.length ? candidates[candidates.length - 1] : lines[lines.length - 1];
    }
    if (target !== undefined) requestScroll(currentFile, target);
  };

  const onAccept = async () => {
    try {
      await acceptFile(conversation.id, fileDiff.path);
      toast.success(`Accepted ${fileDiff.path}`);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const onReject = async () => {
    try {
      await rejectFile(conversation.id, fileDiff.path);
      toast.info(`Rejected ${fileDiff.path}`);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <div className={`diff-banner${conflict ? " diff-banner--conflict" : ""}`}>
      <span className="diff-banner__count">
        {fileDiff.hunks.length} pending change{fileDiff.hunks.length === 1 ? "" : "s"}
      </span>
      <span className="diff-banner__stats">
        <span className="added">+{added}</span>
        <span className="removed">−{removed}</span>
      </span>
      {conflict && <span className="diff-banner__conflict">Conflict — resolve manually</span>}
      <span style={{ flex: 1 }} />
      <Button
        size="sm"
        variant="ghost"
        leftIcon={<ArrowUp size={12} />}
        onClick={() => jumpToHunk("prev")}
        title="Previous change"
      >
        Prev
      </Button>
      <Button
        size="sm"
        variant="ghost"
        leftIcon={<ArrowDown size={12} />}
        onClick={() => jumpToHunk("next")}
        title="Next change"
      >
        Next
      </Button>
      <Button
        size="sm"
        variant="primary"
        leftIcon={<Check size={12} />}
        onClick={() => void onAccept()}
        disabled={conflict}
      >
        Accept all
      </Button>
      <Button
        size="sm"
        variant="ghost"
        leftIcon={<X size={12} />}
        onClick={() => void onReject()}
      >
        Reject all
      </Button>
    </div>
  );
}
