import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";

type Tone = "neutral" | "red" | "blue" | "green" | "yellow";

// Pill solo para tags y estados — nunca para contenedores o botones.
const tones: Record<Tone, string> = {
  neutral: "bg-surface-2 text-muted border-line",
  red: "bg-pale-red-bg text-pale-red-fg border-pale-red-fg/15",
  blue: "bg-pale-blue-bg text-pale-blue-fg border-pale-blue-fg/15",
  green: "bg-pale-green-bg text-pale-green-fg border-pale-green-fg/15",
  yellow: "bg-pale-yellow-bg text-pale-yellow-fg border-pale-yellow-fg/15",
};

export default function Badge({
  tone = "neutral",
  children,
  className,
  icon,
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
  icon?: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5",
        "text-label font-medium uppercase",
        tones[tone],
        className
      )}
    >
      {icon}
      {children}
    </span>
  );
}
