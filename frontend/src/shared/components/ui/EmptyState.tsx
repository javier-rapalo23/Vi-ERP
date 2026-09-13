import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";

/** Un estado vacío es una oportunidad de orientar, no un hueco en blanco. */
export default function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-14 text-center", className)}>
      {icon && (
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg border border-line bg-surface-2 text-muted">
          {icon}
        </div>
      )}
      <p className="font-serif text-[1.35rem] leading-tight tracking-[-0.02em] text-ink">{title}</p>
      {description && <p className="mt-2 max-w-sm text-[13px] leading-relaxed text-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
