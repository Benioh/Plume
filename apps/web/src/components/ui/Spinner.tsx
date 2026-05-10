import { cn } from "../../lib/cn";

export function Spinner({ size = "md", className }: { size?: "sm" | "md" | "lg"; className?: string }) {
  return <span className={cn("spinner", size === "lg" && "spinner--lg", className)} role="status" aria-label="Loading" />;
}
