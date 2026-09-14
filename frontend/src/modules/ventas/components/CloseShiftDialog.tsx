import { useState } from "react";
import { useCloseShift, type Shift } from "../services/shifts.api";
import { toast } from "sonner";
import { CheckCircle, TrendingUp, TrendingDown } from "lucide-react";
import { formatMoney } from "@/shared/lib/format";
import Modal from "@/shared/components/ui/Modal";
import Button from "@/shared/components/ui/Button";
import Input from "@/shared/components/ui/Input";
import Textarea from "@/shared/components/ui/Textarea";

interface CloseShiftDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  shift: Shift | null;
  currencySymbol?: string;
}

export default function CloseShiftDialog({
  isOpen,
  onOpenChange,
  shift,
  currencySymbol = "$",
}: CloseShiftDialogProps) {
  const [closingAmount, setClosingAmount] = useState("");
  const [notes, setNotes] = useState("");
  const { mutate: closeShift, isPending } = useCloseShift();

  if (!shift || !isOpen) return null;

  const fmt = (n: number) => formatMoney(n, currencySymbol);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(closingAmount);

    if (isNaN(amount) || amount < 0) {
      toast.error("Ingresa un monto válido");
      return;
    }

    closeShift(
      {
        shiftId: shift.id,
        closingAmount: amount,
        notes: notes || undefined,
      },
      {
        onSuccess: () => {
          toast.success("Turno cerrado exitosamente");
          setClosingAmount("");
          setNotes("");
          onOpenChange(false);
        },
        onError: (error: any) => {
          toast.error(error?.response?.data?.error || "Error al cerrar el turno");
        },
      }
    );
  };

  // El monto esperado se deriva de las ventas ya registradas en el turno
  const totalSales = shift.sales?.reduce((acc, sale) => acc + Number(sale.total || 0), 0) || 0;
  const expectedAmount = shift.openingAmount + totalSales;
  const closingAmountNum = parseFloat(closingAmount) || 0;
  const variance = closingAmountNum - expectedAmount;

  const varianceView =
    variance === 0
      ? {
          label: "Cuadratura perfecta",
          Icon: CheckCircle,
          box: "border-pale-green-fg/20 bg-pale-green-bg",
          fg: "text-pale-green-fg",
        }
      : variance > 0
        ? {
            label: "Sobrante",
            Icon: TrendingUp,
            box: "border-pale-yellow-fg/20 bg-pale-yellow-bg",
            fg: "text-pale-yellow-fg",
          }
        : {
            label: "Faltante",
            Icon: TrendingDown,
            box: "border-pale-red-fg/20 bg-pale-red-bg",
            fg: "text-pale-red-fg",
          };

  return (
    <Modal
      open={isOpen}
      onClose={() => onOpenChange(false)}
      eyebrow="Caja"
      title="Cerrar turno"
      size="md"
      footer={
        <>
          <Button
            variant="primary"
            onClick={handleSubmit}
            disabled={isPending || closingAmountNum === 0}
          >
            {isPending ? "Cerrando…" : "Cerrar turno"}
          </Button>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={isPending}>
            Cancelar
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <dl className="grid grid-cols-3 divide-x divide-line rounded-lg border border-line bg-surface-2">
          <div className="px-4 py-3">
            <dt className="eyebrow">Apertura</dt>
            <dd className="tabular mt-1.5 text-[15px] font-semibold leading-none text-ink">
              {fmt(shift.openingAmount)}
            </dd>
          </div>
          <div className="px-4 py-3">
            <dt className="eyebrow">Ventas</dt>
            <dd className="tabular mt-1.5 text-[15px] font-semibold leading-none text-ink">
              {fmt(totalSales)}
            </dd>
          </div>
          <div className="px-4 py-3">
            <dt className="eyebrow">Esperado</dt>
            <dd className="tabular mt-1.5 text-[15px] font-semibold leading-none text-ink">
              {fmt(expectedAmount)}
            </dd>
          </div>
        </dl>

        <Input
          label="Monto recaudado en caja"
          type="number"
          min="0"
          step="0.01"
          value={closingAmount}
          onChange={(e) => setClosingAmount(e.target.value)}
          placeholder="0.00"
          autoFocus
          disabled={isPending}
          icon={<span className="text-[15px] font-medium text-ink-2">{currencySymbol}</span>}
          className="tabular h-12 text-[1.5rem] font-semibold tracking-[-0.02em]"
        />

        {closingAmountNum > 0 && (
          <div
            className={`flex items-start gap-3 rounded-lg border p-4 animate-fade-in ${varianceView.box}`}
          >
            <varianceView.Icon
              className={`mt-0.5 h-4 w-4 shrink-0 ${varianceView.fg}`}
              strokeWidth={2}
            />
            <div>
              <p className={`text-[13px] font-medium ${varianceView.fg}`}>{varianceView.label}</p>
              <p
                className={`tabular mt-1 text-[1.5rem] font-semibold leading-none tracking-[-0.025em] ${varianceView.fg}`}
              >
                {fmt(Math.abs(variance))}
              </p>
            </div>
          </div>
        )}

        <Textarea
          label="Notas (opcional)"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Ej: diferencia por vuelto, transacción pendiente…"
          disabled={isPending}
          rows={3}
        />
      </form>
    </Modal>
  );
}
