import { forwardRef, useId } from "react";
import type { InputHTMLAttributes, ReactNode } from "react";
import { cn } from "@/shared/lib/cn";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  icon?: ReactNode;
  addon?: ReactNode;
}

const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, error, hint, icon, addon, className, id, ...props },
  ref
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const describedBy = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined;

  return (
    <div className="w-full">
      {label && (
        <label htmlFor={inputId} className="mb-1.5 block text-[13px] font-medium text-ink-2">
          {label}
        </label>
      )}

      <div className="relative flex items-center">
        {icon && (
          <span className="pointer-events-none absolute left-3 flex items-center text-faint">
            {icon}
          </span>
        )}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={describedBy}
          className={cn(
            "h-9 w-full rounded-md border bg-surface px-3 text-sm text-ink",
            "placeholder:text-faint",
            "transition-colors duration-200 ease-editorial",
            "focus:outline-none focus:ring-0 focus:border-ink",
            icon && "pl-9",
            addon && "pr-9",
            error ? "border-pale-red-fg/50" : "border-line hover:border-line-strong",
            className
          )}
          {...props}
        />
        {addon && <span className="absolute right-3 flex items-center text-faint">{addon}</span>}
      </div>

      {error ? (
        <p id={`${inputId}-error`} className="mt-1.5 text-[13px] text-pale-red-fg">
          {error}
        </p>
      ) : hint ? (
        <p id={`${inputId}-hint`} className="mt-1.5 text-[13px] text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
});

export default Input;
