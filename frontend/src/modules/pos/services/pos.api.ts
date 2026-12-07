import api from "@/shared/api/axios";
import { useMutation } from "@tanstack/react-query";
import type { InvoiceSnapshot } from "@/shared/lib/invoicePrint";

type SaleMutationResponse = {
  message: string;
  data: {
    id: number;
    invoiceNumber: string;
    paymentMethod: "CASH" | "TRANSFER" | "CARD";
    total: number;
    date: string;
    invoiceSnapshot?: InvoiceSnapshot;
    fiscalDocument?: { id: number; numeroCompleto: string; estado: "emitido" | "anulado" } | null;
  };
};

export function useRegistrarVenta() {
  return useMutation({
    mutationFn: async (payload: {
      customerId: number;
      paymentMethod: "CASH" | "TRANSFER" | "CARD";
      products: { id: number; quantity: number; price: number }[];
      /** Solo con CAI de talonario (FIS-NUM-06). */
      numeroTalonario?: number;
    }) => {
      const response = await api.post("/ventas", payload);
      return response.data as SaleMutationResponse;
    },
  });
}
