import type { Shift } from "../services/shifts.api";
import { Clock, TriangleAlert } from "lucide-react";
import Button from "@/shared/components/ui/Button";
import Badge from "@/shared/components/ui/Badge";
import Skeleton from "@/shared/components/ui/Skeleton";
import { formatMoney } from "@/shared/lib/format";

interface ShiftStatusCardProps {
  shift: Shift | null | undefined;
  isLoading?: boolean;
  onOpenClick?: () => void;
  onCloseClick?: () => void;
  currencySymbol?: string;
}

export default function ShiftStatusCard({
  shift,
  isLoading = false,
  onOpenClick,
  onCloseClick,
  currencySymbol = "$",
}: ShiftStatusCardProps) {
  if (isLoading) {
    return (
      <div className="rounded-xl border border-line bg-surface px-5 py-4">
        <Skeleton className="mb-2 h-3 w-28" />
        <Skeleton className="h-6 w-40" />
      </div>
    );
  }

  // Sin turno: la acción es lo urgente, así que domina la fila.
  if (!shift) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-pale-yellow-fg/20 bg-pale-yellow-bg px-5 py-4">
        <div className="flex items-start gap-3">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-pale-yellow-fg" strokeWidth={2} />
          <div>
            <p className="text-sm font-medium text-pale-yellow-fg">No hay turno abierto</p>
            <p className="mt-0.5 text-[13px] text-pale-yellow-fg/80">
              Abre la caja para poder registrar ventas.
            </p>
          </div>
        </div>
        <Button variant="primary" onClick={onOpenClick}>
          Abrir caja
        </Button>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-line bg-surface px-5 py-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full rounded-full bg-accent opacity-60" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-accent" />
          </span>
          <Badge tone="green">Turno abierto</Badge>
          {shift.user?.name && (
            <span className="text-[13px] text-muted">{shift.user.name}</span>
          )}
        </div>
        <Button variant="danger" size="sm" onClick={onCloseClick}>
          Cerrar caja
        </Button>
      </div>

      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 border-t border-line pt-4 sm:grid-cols-3">
        <div>
          <dt className="eyebrow mb-1">Monto de apertura</dt>
          <dd className="tabular text-lg font-semibold leading-none tracking-[-0.02em] text-ink">
            {formatMoney(shift.openingAmount, currencySymbol)}
          </dd>
        </div>
        <div>
          <dt className="eyebrow mb-1">Hora de inicio</dt>
          <dd className="tabular flex items-center gap-1.5 text-lg font-semibold leading-none tracking-[-0.02em] text-ink">
            <Clock className="h-3.5 w-3.5 text-faint" strokeWidth={2} />
            {new Date(shift.openedAt).toLocaleTimeString("es-HN", {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </dd>
        </div>
        <div>
          <dt className="eyebrow mb-1">Ventas del turno</dt>
          <dd className="tabular text-lg font-semibold leading-none tracking-[-0.02em] text-ink">
            {shift.sales?.length ?? 0}
          </dd>
        </div>
      </dl>
    </div>
  );
}
