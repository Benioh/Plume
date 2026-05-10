import { ListTree } from "lucide-react";
import type { SectionNode } from "@plume/shared";
import { EmptyState } from "../ui";
import { useProjectStore } from "../../stores/projectStore";
import { useEditorStore } from "../../stores/editorStore";

export function OutlineView() {
  const project = useProjectStore((s) => s.project);
  const outline = useProjectStore((s) => s.outline);

  return (
    <div className="sidebar">
      <header className="sidebar-header">Outline</header>
      <div className="sidebar-body">
        {!project ? (
          <EmptyState title="No project" />
        ) : !outline?.sections.length ? (
          <EmptyState icon={<ListTree size={20} />} title="No sections" description="Add sections like \\section{Title} to populate this outline." />
        ) : (
          <div className="tree">
            {outline.sections.map((section) => (
              <SectionRow key={`${section.filePath}:${section.line}`} section={section} depth={0} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function SectionRow({ section, depth }: { section: SectionNode; depth: number }) {
  const openFile = useEditorStore((s) => s.openFile);
  const setCursor = useEditorStore((s) => s.setCursor);
  return (
    <>
      <div
        className="tree-row"
        style={{ paddingLeft: 8 + depth * 14 }}
        onClick={async () => {
          await openFile(section.filePath);
          setCursor(section.line, 1);
        }}
        title={`${section.filePath}:${section.line}`}
      >
        <span className="tree-chevron" />
        <span className="tree-name">
          <span style={{ color: "var(--color-text-soft)", marginRight: 6 }}>§</span>
          {section.title}
        </span>
      </div>
      {section.children.map((child) => (
        <SectionRow key={`${child.filePath}:${child.line}`} section={child} depth={depth + 1} />
      ))}
    </>
  );
}
