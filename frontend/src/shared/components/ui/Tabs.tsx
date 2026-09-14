import type { ElementType } from "react";
import { cn } from "@/shared/lib/cn";

export interface TabItem<T extends string> {
  value: T;
  label: string;
  count?: number;
  icon?: ElementType;
}

/**
 * Pestañas de filtro. El activo se marca con tinta y una línea de 1px,
 * no con una pastilla de color: el subrayado es el único acento.
 */
export default function Tabs<T extends string>({
  items,
  value,
  onChange,
  className,
  ariaLabel,
}: {
  items: readonly TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  ariaLabel?: string;
}) {
  return (
    <div role="tablist" aria-label={ariaLabel} className={cn("flex gap-1 border-b border-line", className)}>
      {items.map(({ value: v, label, count, icon: Icon }) => {
        const active = v === value;
        return (
          <button
            key={v}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(v)}
            className={cn(
              "-mb-px inline-flex items-center gap-2 border-b-2 px-3 py-2.5 text-[13px] font-medium",
              "transition-colors duration-200 ease-editorial",
              active
                ? "border-ink text-ink"
                : "border-transparent text-muted hover:border-line-strong hover:text-ink"
            )}
          >
            {Icon && <Icon className="h-3.5 w-3.5" strokeWidth={2} />}
            {label}
            {count !== undefined && (
              <span className={cn("tabular text-[12px]", active ? "text-muted" : "text-faint")}>
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
