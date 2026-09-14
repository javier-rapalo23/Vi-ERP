import { cn } from "@/shared/lib/cn";

export type Variant = "primary" | "secondary" | "ghost" | "danger" | "quiet";
export type Size = "sm" | "md" | "lg";

// CTA primario: sólido #111 sobre claro, invertido en oscuro. Sin sombra, sin gradiente.
const variants: Record<Variant, string> = {
  primary:
    "bg-ink text-canvas border border-ink hover:bg-ink-2 hover:border-ink-2 active:scale-[0.98]",
  secondary:
    "bg-surface text-ink border border-line hover:bg-surface-2 hover:border-line-strong active:scale-[0.98]",
  ghost:
    "bg-transparent text-ink-2 border border-transparent hover:bg-surface-2 hover:text-ink active:scale-[0.98]",
  quiet:
    "bg-transparent text-muted border border-transparent hover:text-ink hover:bg-surface-2",
  danger:
    "bg-transparent text-pale-red-fg border border-line hover:bg-pale-red-bg hover:border-pale-red-fg/30 active:scale-[0.98]",
};

const sizes: Record<Size, string> = {
  sm: "h-8 px-2.5 text-[13px] gap-1.5 rounded-sm",
  md: "h-9 px-3.5 text-sm gap-2 rounded-md",
  lg: "h-11 px-5 text-sm gap-2 rounded-md",
};

/**
 * Clases del botón, fuera del componente, para que un `<Link>` pueda parecer
 * un botón sin anidar un `<button>` dentro de un `<a>`.
 */
export function buttonClasses({
  variant = "secondary",
  size = "md",
  fullWidth,
  className,
}: {
  variant?: Variant;
  size?: Size;
  fullWidth?: boolean;
  className?: string;
} = {}) {
  return cn(
    "inline-flex items-center justify-center font-medium whitespace-nowrap",
    "transition-all duration-200 ease-editorial",
    "disabled:pointer-events-none disabled:opacity-40",
    variants[variant],
    sizes[size],
    fullWidth && "w-full",
    className
  );
}
