import { cn } from "@/lib/utils";
import { forwardRef, type InputHTMLAttributes } from "react";

type InputProps = InputHTMLAttributes<HTMLInputElement> & { label?: string; error?: string };

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, id, ...props }, ref) => (
    <div className="space-y-1.5">
      {label && <label htmlFor={id} className="block text-sm font-medium">{label}</label>}
      <input
        id={id}
        ref={ref}
        className={cn(
          "w-full rounded-lg border bg-surface p-3 text-sm outline-none transition-colors placeholder:text-text-tertiary",
          error ? "border-danger" : "border-border focus:border-primary",
          className
        )}
        {...props}
      />
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  )
);
Input.displayName = "Input";
