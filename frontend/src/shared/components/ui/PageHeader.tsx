import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";

/**
 * Encabezado de página: versalita de contexto, título serif y acción a la derecha.
 * La línea inferior es lo único que separa el encabezado del contenido.
 */
export default function PageHeader({
  eyebrow,
  title,
  description,
  action,
  className,
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <header
      className={cn(
        "flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5",
        className
      )}
    >
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h1 className="font-serif text-[1.875rem] leading-[1.08] tracking-[-0.028em] text-ink">
          {title}
        </h1>
        {description && (
          <p className="mt-2 max-w-prose text-[13px] leading-relaxed text-muted">{description}</p>
        )}
      </div>
      {action && <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div>}
    </header>
  );
}
