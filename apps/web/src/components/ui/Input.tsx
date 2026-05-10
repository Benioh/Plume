import { forwardRef, type InputHTMLAttributes } from "react";
import { cn } from "../../lib/cn";

type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  size?: "sm" | "md";
};

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { size = "md", className, ...rest },
  ref
) {
  return <input ref={ref} className={cn("input", size === "sm" && "input--sm", className)} {...rest} />;
});
