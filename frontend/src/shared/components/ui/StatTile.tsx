import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";

/**
 * Métrica de dashboard. La cifra domina; el icono es metadato, no protagonista.
 * Sin fondos de color saturado ni iconos gigantes de colores.
 */
export default function StatTile({
  label,
  value,
  meta,
  icon,
  tone = "neutral",
  className,
}: {
  label: string;
  value: ReactNode;
  meta?: ReactNode;
  icon?: ReactNode;
  tone?: "neutral" | "red" | "yellow" | "blue";
  className?: string;
}) {
  const valueTone =
    tone === "red" ? "text-pale-red-fg" : tone === "yellow" ? "text-pale-yellow-fg" : tone === "blue" ? "text-pale-blue-fg" : "text-ink";

  return (
    <div className={cn("rounded-xl border border-line bg-surface px-5 py-4", className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="eyebrow">{label}</p>
        {icon && <span className="shrink-0 text-faint">{icon}</span>}
      </div>
      <p className={cn("mt-3 text-[1.75rem] font-semibold leading-none tracking-[-0.025em] tabular", valueTone)}>
        {value}
      </p>
      {meta && <p className="mt-2 text-[13px] leading-snug text-muted">{meta}</p>}
    </div>
  );
}
