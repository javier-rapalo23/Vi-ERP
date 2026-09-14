import type { Purchase } from "../services/purchases.api";

type Tone = "neutral" | "red" | "blue" | "green" | "yellow";

/** Estados de compra y método de pago: una sola fuente para lista y detalle. */
export const PURCHASE_STATUS: Record<Purchase["status"], { label: string; tone: Tone }> = {
  PENDING: { label: "Pendiente", tone: "yellow" },
  PARTIAL: { label: "Parcial", tone: "blue" },
  PAID: { label: "Pagado", tone: "green" },
  CANCELLED: { label: "Cancelado", tone: "red" },
};

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  CASH: "Efectivo",
  TRANSFER: "Transferencia",
  CARD: "Tarjeta",
  CHECK: "Cheque",
};
