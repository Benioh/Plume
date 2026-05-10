import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "../../lib/cn";

export type ContextMenuItem =
  | { type: "separator" }
  | {
      type?: "item";
      label: ReactNode;
      icon?: ReactNode;
      shortcut?: string;
      disabled?: boolean;
      destructive?: boolean;
      onSelect(): void;
    };

type ContextMenuProps = {
  x: number;
  y: number;
  items: ContextMenuItem[];
  onClose: () => void;
};

export function ContextMenu({ x, y, items, onClose }: ContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (!ref.current) return;
      if (!ref.current.contains(event.target as Node)) onClose();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("mousedown", close);
    window.addEventListener("keydown", onKey);
    window.addEventListener("blur", onClose);
    return () => {
      window.removeEventListener("mousedown", close);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("blur", onClose);
    };
  }, [onClose]);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    let nx = x;
    let ny = y;
    if (x + rect.width > window.innerWidth) nx = window.innerWidth - rect.width - 6;
    if (y + rect.height > window.innerHeight) ny = window.innerHeight - rect.height - 6;
    node.style.left = `${Math.max(4, nx)}px`;
    node.style.top = `${Math.max(4, ny)}px`;
  }, [x, y]);

  return createPortal(
    <div ref={ref} className="context-menu" role="menu">
      {items.map((item, i) => {
        if (item.type === "separator") return <div key={`sep-${i}`} className="context-menu-separator" />;
        return (
          <button
            key={i}
            role="menuitem"
            disabled={item.disabled}
            className={cn("context-menu-item", item.destructive && "context-menu-item--danger")}
            onClick={() => {
              if (!item.disabled) {
                item.onSelect();
                onClose();
              }
            }}
          >
            {item.icon && <span style={{ display: "inline-flex", width: 14 }}>{item.icon}</span>}
            <span style={{ flex: 1 }}>{item.label}</span>
            {item.shortcut && <span className="kbd">{item.shortcut}</span>}
          </button>
        );
      })}
    </div>,
    document.body
  );
}
