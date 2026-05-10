import type { ReactNode } from "react";

type TooltipProps = {
  content: ReactNode;
  children: ReactNode;
};

export function Tooltip({ content, children }: TooltipProps) {
  if (!content) return <>{children}</>;
  return (
    <span className="tooltip">
      {children}
      <span className="tooltip-content" role="tooltip">{content}</span>
    </span>
  );
}
