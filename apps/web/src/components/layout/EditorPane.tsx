import { LatexEditor } from "../editor/LatexEditor";
import { EditorToolbar } from "../editor/EditorToolbar";
import { EditorTabs } from "../editor/EditorTabs";
import { DiffBanner } from "../editor/DiffBanner";

export function EditorPane() {
  return (
    <div className="editor-region">
      <EditorTabs />
      <EditorToolbar />
      <DiffBanner />
      <div className="editor-host">
        <LatexEditor />
      </div>
    </div>
  );
}
