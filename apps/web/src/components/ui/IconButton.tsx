import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "../../lib/cn";
import { Tooltip } from "./Tooltip";

type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  icon: ReactNode;
  label: string;
  active?: boolean;
  size?: "sm" | "md";
  hideTooltip?: boolean;
};

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { icon, label, active, size = "md", hideTooltip, className, type = "button", ...rest },
  ref
) {
  const button = (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={hideTooltip ? label : undefined}
      className={cn("btn", "btn--icon", size === "sm" && "btn--icon-sm", active && "is-active", className)}
      {...rest}
    >
      {icon}
    </button>
  );
  if (hideTooltip) return button;
  return <Tooltip content={label}>{button}</Tooltip>;
});
