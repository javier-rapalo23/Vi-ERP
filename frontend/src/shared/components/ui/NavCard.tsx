import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import type { ElementType } from "react";
import { cn } from "@/shared/lib/cn";

/**
 * Tarjeta de entrada a un submódulo. El icono es metadato en gris, no un
 * cuadrado de color: lo que guía es el título y la flecha al pasar el cursor.
 */
export default function NavCard({
  to,
  title,
  description,
  icon: Icon,
  className,
}: {
  to: string;
  title: string;
  description: string;
  icon: ElementType;
  className?: string;
}) {
  return (
    <Link
      to={to}
      className={cn(
        "group flex flex-col justify-between gap-6 rounded-xl border border-line bg-surface px-5 py-5",
        "transition-all duration-200 ease-editorial hover:border-line-strong hover:shadow-lift",
        className
      )}
    >
      <Icon className="h-5 w-5 text-faint transition-colors duration-200 ease-editorial group-hover:text-ink" strokeWidth={2} />
      <div>
        <h3 className="text-heading font-semibold text-ink">{title}</h3>
        <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{description}</p>
      </div>
      <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-2">
        Abrir
        <ArrowRight
          className="h-3.5 w-3.5 transition-transform duration-200 ease-editorial group-hover:translate-x-0.5"
          strokeWidth={2}
        />
      </span>
    </Link>
  );
}
