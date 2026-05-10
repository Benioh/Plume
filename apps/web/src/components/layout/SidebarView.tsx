import { FileTree } from "../sidebar/FileTree";
import { SearchView } from "../sidebar/SearchView";
import { OutlineView } from "../sidebar/OutlineView";
import { useUiStore } from "../../stores/uiStore";

export function SidebarView() {
  const view = useUiStore((s) => s.view);
  if (view === "search") return <SearchView />;
  if (view === "outline") return <OutlineView />;
  return <FileTree />;
}
