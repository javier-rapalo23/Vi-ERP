import type { ReactNode } from "react";

/** Atajo renderizado como tecla física. */
export default function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="kbd">{children}</kbd>;
}
