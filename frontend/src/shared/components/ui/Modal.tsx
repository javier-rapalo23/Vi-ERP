import { useEffect, useId, useRef } from "react";
import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";

/**
 * Diálogo modal. Sin barra de cabecera de color: el título vive sobre la
 * superficie y se separa con una línea de 1px, como el resto del sistema.
 */
export default function Modal({
  open,
  onClose,
  title,
  eyebrow,
  children,
  footer,
  size = "sm",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  eyebrow?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  const widths = { sm: "max-w-sm", md: "max-w-lg", lg: "max-w-2xl" };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/20 p-4 backdrop-blur-[2px] animate-fade-in"
      onMouseDown={(e) => {
        if (!panelRef.current?.contains(e.target as Node)) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          "w-full overflow-hidden rounded-xl border border-line bg-surface shadow-overlay animate-scale-in",
          widths[size]
        )}
      >
        <div className="border-b border-line px-5 py-4">
          {eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}
          <h2 id={titleId} className="text-heading font-semibold text-ink">
            {title}
          </h2>
        </div>

        <div className="px-5 py-4">{children}</div>

        {footer && <div className="flex gap-2 border-t border-line px-5 py-4">{footer}</div>}
      </div>
    </div>
  );
}
