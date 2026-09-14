import { useState } from "react";
import { useOpenShift } from "../services/shifts.api";
import { toast } from "sonner";
import { DollarSign } from "lucide-react";
import Modal from "@/shared/components/ui/Modal";
import Button from "@/shared/components/ui/Button";
import Input from "@/shared/components/ui/Input";

interface OpenShiftDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  currencySymbol?: string;
}

export default function OpenShiftDialog({
  isOpen,
  onOpenChange,
  currencySymbol = "$",
}: OpenShiftDialogProps) {
  const [openingAmount, setOpeningAmount] = useState("0");
  const { mutate: openShift, isPending } = useOpenShift();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(openingAmount);

    if (isNaN(amount) || amount < 0) {
      toast.error("Ingresa un monto válido");
      return;
    }

    openShift(amount, {
      onSuccess: () => {
        toast.success("Turno abierto exitosamente");
        setOpeningAmount("0");
        onOpenChange(false);
      },
      onError: (error: any) => {
        toast.error(error?.response?.data?.error || "Error al abrir el turno");
      },
    });
  };

  return (
    <Modal
      open={isOpen}
      onClose={() => onOpenChange(false)}
      eyebrow="Caja"
      title="Abrir turno"
      footer={
        <>
          <Button
            variant="primary"
            onClick={handleSubmit}
            disabled={isPending}
            icon={<DollarSign className="h-4 w-4" strokeWidth={2} />}
          >
            {isPending ? "Abriendo…" : "Abrir caja"}
          </Button>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={isPending}>
            Cancelar
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit}>
        <p className="eyebrow mb-2">Monto inicial de caja</p>
        <Input
          type="number"
          min="0"
          step="0.01"
          value={openingAmount}
          onChange={(e) => setOpeningAmount(e.target.value)}
          placeholder="0.00"
          aria-label="Monto inicial de caja"
          autoFocus
          disabled={isPending}
          icon={<span className="text-[15px] font-medium text-ink-2">{currencySymbol}</span>}
          className="tabular h-12 text-[1.5rem] font-semibold tracking-[-0.02em]"
          hint="Es el efectivo con el que arranca el turno; se usa para calcular la diferencia al cierre."
        />
      </form>
    </Modal>
  );
}
