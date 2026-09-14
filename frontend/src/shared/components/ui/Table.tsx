import type { HTMLAttributes, ReactNode, TdHTMLAttributes, ThHTMLAttributes } from "react";
import { cn } from "@/shared/lib/cn";

/**
 * Tabla de datos. Sin cebrado ni cabecera de color: la jerarquía la dan la
 * versalita del encabezado, la línea de 1px y las cifras en tabular-nums.
 */
export function Table({
  children,
  className,
  containerClassName,
  ...props
}: HTMLAttributes<HTMLTableElement> & { containerClassName?: string }) {
  return (
    <div className={cn("overflow-x-auto rounded-xl border border-line bg-surface", containerClassName)}>
      <table className={cn("w-full min-w-max text-sm", className)} {...props}>
        {children}
      </table>
    </div>
  );
}

export function THead({ children, className, ...props }: HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <thead className={cn("border-b border-line bg-surface-2", className)} {...props}>
      {children}
    </thead>
  );
}

export function TBody({ children, className, ...props }: HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <tbody className={cn("divide-y divide-line", className)} {...props}>
      {children}
    </tbody>
  );
}

export function TFoot({ children, className, ...props }: HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <tfoot className={cn("border-t border-line-strong bg-surface-2", className)} {...props}>
      {children}
    </tfoot>
  );
}

export function Tr({
  children,
  className,
  interactive,
  ...props
}: HTMLAttributes<HTMLTableRowElement> & { interactive?: boolean }) {
  return (
    <tr
      className={cn(
        interactive && "transition-colors duration-200 ease-editorial hover:bg-surface-2",
        className
      )}
      {...props}
    >
      {children}
    </tr>
  );
}

type Align = "left" | "right" | "center";

const alignClass: Record<Align, string> = {
  left: "text-left",
  right: "text-right",
  center: "text-center",
};

export function Th({
  children,
  className,
  align = "left",
  ...props
}: Omit<ThHTMLAttributes<HTMLTableCellElement>, "align"> & { align?: Align }) {
  return (
    <th
      scope="col"
      className={cn("eyebrow whitespace-nowrap px-4 py-2.5", alignClass[align], className)}
      {...props}
    >
      {children}
    </th>
  );
}

export function Td({
  children,
  className,
  align = "left",
  numeric,
  strong,
  muted,
  ...props
}: Omit<TdHTMLAttributes<HTMLTableCellElement>, "align"> & {
  align?: Align;
  /** Cifras alineadas a la derecha en tabular-nums. */
  numeric?: boolean;
  /** Celda de identidad de la fila. */
  strong?: boolean;
  muted?: boolean;
}) {
  return (
    <td
      className={cn(
        "px-4 py-3 align-middle",
        numeric ? "tabular text-right" : alignClass[align],
        strong ? "font-medium text-ink" : muted ? "text-muted" : "text-ink-2",
        className
      )}
      {...props}
    >
      {children}
    </td>
  );
}

/** Fila de estado vacío, alineada al ancho de la tabla. */
export function TableEmpty({ colSpan, children }: { colSpan: number; children: ReactNode }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-4 py-12 text-center text-[13px] text-muted">
        {children}
      </td>
    </tr>
  );
}

export default Table;
