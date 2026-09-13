import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/shared/lib/cn";

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** Eleva sutilmente al pasar el cursor. Solo para tarjetas accionables. */
  interactive?: boolean;
  /** Superficie apagada en lugar de blanca. */
  muted?: boolean;
}

// Regla estructural: 1px solid line, radio nítido, padding generoso, sin sombra en reposo.
export function Card({ interactive, muted, className, children, ...props }: CardProps) {
  return (
    <div
      className={cn(
        "rounded-xl border border-line",
        muted ? "bg-surface-2" : "bg-surface",
        interactive &&
          "transition-shadow duration-200 ease-editorial hover:shadow-lift hover:border-line-strong",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  eyebrow,
  action,
  className,
}: {
  title: ReactNode;
  eyebrow?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-start justify-between gap-4 border-b border-line px-5 py-4", className)}>
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}
        <h3 className="text-heading font-semibold text-ink">{title}</h3>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function CardBody({ className, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("px-5 py-4", className)} {...props}>
      {children}
    </div>
  );
}

export default Card;
