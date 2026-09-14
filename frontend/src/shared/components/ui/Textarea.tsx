import { forwardRef, useId } from "react";
import type { TextareaHTMLAttributes } from "react";
import { cn } from "@/shared/lib/cn";

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  hint?: string;
}

const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, error, hint, className, id, rows = 3, ...props },
  ref
) {
  const autoId = useId();
  const textareaId = id ?? autoId;
  const describedBy = error ? `${textareaId}-error` : hint ? `${textareaId}-hint` : undefined;

  return (
    <div className="w-full">
      {label && (
        <label htmlFor={textareaId} className="mb-1.5 block text-[13px] font-medium text-ink-2">
          {label}
        </label>
      )}

      <textarea
        ref={ref}
        id={textareaId}
        rows={rows}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={describedBy}
        className={cn(
          "w-full resize-y rounded-md border bg-surface px-3 py-2 text-sm leading-relaxed text-ink",
          "placeholder:text-faint",
          "transition-colors duration-200 ease-editorial",
          "focus:border-ink focus:outline-none focus:ring-0",
          error ? "border-pale-red-fg/50" : "border-line hover:border-line-strong",
          className
        )}
        {...props}
      />

      {error ? (
        <p id={`${textareaId}-error`} className="mt-1.5 text-[13px] text-pale-red-fg">
          {error}
        </p>
      ) : hint ? (
        <p id={`${textareaId}-hint`} className="mt-1.5 text-[13px] text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
});

export default Textarea;
