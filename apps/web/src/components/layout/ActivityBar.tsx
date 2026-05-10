import { Files, ListTree, Search } from "lucide-react";
import { Tooltip } from "../ui";
import { cn } from "../../lib/cn";
import { useUiStore, type SidebarView } from "../../stores/uiStore";

const ITEMS: Array<{ id: SidebarView; icon: React.ReactNode; label: string }> = [
  { id: "files", icon: <Files size={18} />, label: "Files" },
  { id: "search", icon: <Search size={18} />, label: "Search (⌘⇧F)" },
  { id: "outline", icon: <ListTree size={18} />, label: "Outline" }
];

export function ActivityBar() {
  const view = useUiStore((s) => s.view);
  const setView = useUiStore((s) => s.setView);
  return (
    <nav className="activitybar" aria-label="Activity">
      {ITEMS.map((item) => (
        <Tooltip key={item.id} content={item.label}>
          <button
            type="button"
            aria-label={item.label}
            className={cn("activitybar-btn", view === item.id && "is-active")}
            onClick={() => setView(item.id)}
          >
            {item.icon}
          </button>
        </Tooltip>
      ))}
    </nav>
  );
}
