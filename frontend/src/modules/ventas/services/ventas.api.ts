import api from "@/shared/api/axios";
import { useQuery } from "@tanstack/react-query";
import type { InvoiceSnapshot } from "@/shared/lib/invoicePrint";

export type VentasHistoryFilters = {
  dateFrom?: string;
  dateTo?: string;
  customer?: string;
  status?: string;
  minAmount?: string;
  maxAmount?: string;
  page?: number;
};

export type VentaHistorial = {
  id: number;
  /** Correlativo interno (`V-000123`); en ventas anteriores al estándar, el número `FAC-…`. */
  invoiceNumber: string;
  /** Documento fiscal emitido: su número es el que vale ante el SAR. */
  fiscalDocument?: { id: number; numeroCompleto: string; estado: "emitido" | "anulado" } | null;
  customerId: number;
  paymentMethod: "CASH" | "TRANSFER" | "CARD";
  total: number;
  status: string;
  date: string;
  customer: {
    id: number;
    name: string;
    phone?: string | null;
    email?: string | null;
  };
  details: {
    id: number;
    productId: number;
    quantity: number;
    unitPrice: number;
    product: {
      id: number;
      name: string;
      code: string;
    };
  }[];
};

export type VentasHistoryResponse = {
  data: VentaHistorial[];
  summary: {
    totalSales: number;
    totalAmount: number;
    totalItemsSold: number;
  };
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
};

export type StoredInvoiceResponse = {
  saleId: number;
  invoiceNumber: string;
  invoice: InvoiceSnapshot;
};

export type PeriodTotals = {
  today: { count: number; total: number };
  thisWeek: { count: number; total: number };
  thisMonth: { count: number; total: number };
};

export const VENTAS_PAGE_LIMIT = 20;

export function useVentasHistorial(filters: VentasHistoryFilters) {
  return useQuery({
    queryKey: ["ventas-historial", filters],
    queryFn: async () => {
      const response = await api.get("/ventas", {
        params: {
          dateFrom: filters.dateFrom || undefined,
          dateTo: filters.dateTo || undefined,
          customer: filters.customer || undefined,
          status: filters.status || undefined,
          minAmount: filters.minAmount || undefined,
          maxAmount: filters.maxAmount || undefined,
          page: filters.page ?? 1,
          limit: VENTAS_PAGE_LIMIT,
        },
      });
      return response.data as VentasHistoryResponse;
    },
  });
}

export async function getVentaFactura(ventaId: number) {
  const response = await api.get(`/ventas/${ventaId}/invoice`);
  return response.data as StoredInvoiceResponse;
}

export function useSalesTotalsByPeriod() {
  return useQuery({
    queryKey: ["ventas-totales-periodo"],
    queryFn: async () => {
      const response = await api.get("/ventas/totales-periodo");
      return response.data as PeriodTotals;
    },
  });
}
