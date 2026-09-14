import { forwardRef, useId } from "react";
import type { InputHTMLAttributes, ReactNode } from "react";
import { cn } from "@/shared/lib/cn";

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: ReactNode;
  description?: ReactNode;
  /** Encierra la opción en una caja seleccionable — para listas de permisos o roles. */
  boxed?: boolean;
}

/**
 * La marca es tinta, no color de marca: `accent-ink` mantiene el monocromo
 * y evita el azul del sistema operativo.
 */
const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  { label, description, boxed, className, id, ...props },
  ref
) {
  const autoId = useId();
  const inputId = id ?? autoId;

  return (
    <label
      htmlFor={inputId}
      className={cn(
        "flex cursor-pointer items-start gap-2.5",
        boxed &&
          "rounded-md border border-line px-3 py-2.5 transition-colors duration-200 ease-editorial hover:border-line-strong hover:bg-surface-2",
        className
      )}
    >
      <input
        ref={ref}
        id={inputId}
        type="checkbox"
        className="mt-0.5 h-3.5 w-3.5 shrink-0 cursor-pointer rounded-sm border-line-strong accent-ink"
        {...props}
      />
      <span className="min-w-0">
        <span className="block text-[13px] font-medium leading-snug text-ink">{label}</span>
        {description && (
          <span className="mt-0.5 block text-[12px] leading-snug text-muted">{description}</span>
        )}
      </span>
    </label>
  );
});

export default Checkbox;
