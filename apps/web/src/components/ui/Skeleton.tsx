import type { CSSProperties } from "react";
import { cn } from "../../lib/cn";

export function Skeleton({ width, height, className, style }: { width?: number | string; height?: number | string; className?: string; style?: CSSProperties }) {
  return <span className={cn("skeleton", className)} style={{ display: "inline-block", width, height, ...style }} aria-hidden />;
}
