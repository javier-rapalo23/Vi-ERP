import { forwardRef, useId } from "react";
import type { SelectHTMLAttributes } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/shared/lib/cn";

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  hint?: string;
}

// Gemelo de Input: misma altura, mismo borde, misma regla de foco.
const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { label, error, hint, className, id, children, ...props },
  ref
) {
  const autoId = useId();
  const selectId = id ?? autoId;
  const describedBy = error ? `${selectId}-error` : hint ? `${selectId}-hint` : undefined;

  return (
    <div className="w-full">
      {label && (
        <label htmlFor={selectId} className="mb-1.5 block text-[13px] font-medium text-ink-2">
          {label}
        </label>
      )}

      <div className="relative flex items-center">
        <select
          ref={ref}
          id={selectId}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={describedBy}
          className={cn(
            "h-9 w-full appearance-none rounded-md border bg-surface pl-3 pr-9 text-sm text-ink",
            "transition-colors duration-200 ease-editorial",
            "focus:border-ink focus:outline-none focus:ring-0",
            error ? "border-pale-red-fg/50" : "border-line hover:border-line-strong",
            className
          )}
          {...props}
        >
          {children}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-3 h-3.5 w-3.5 text-faint"
          strokeWidth={2}
          aria-hidden="true"
        />
      </div>

      {error ? (
        <p id={`${selectId}-error`} className="mt-1.5 text-[13px] text-pale-red-fg">
          {error}
        </p>
      ) : hint ? (
        <p id={`${selectId}-hint`} className="mt-1.5 text-[13px] text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
});

export default Select;
