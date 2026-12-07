import api from "@/shared/api/axios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

/** Tipos de documento que se emiten con CAI (estándar fiscal §3.1). */
export const TIPOS_DOCUMENTO_CAI = [
  { value: "factura", label: "Factura" },
  { value: "nota_credito", label: "Nota de crédito" },
  { value: "nota_debito", label: "Nota de débito" },
  { value: "boleta_compra", label: "Boleta de compra" },
] as const;
export type TipoDocumentoCai = (typeof TIPOS_DOCUMENTO_CAI)[number]["value"];

export type ModoCai = "SISTEMA" | "TALONARIO";
export type EstadoCai = "activo" | "inactivo";

/** CAI con su evaluación del día (`evaluarCai`, calculada en el servidor en cada lectura). */
export type Cai = {
  id: number;
  tipoDocumento: TipoDocumentoCai;
  tipoDocumentoEtiqueta: string;
  codigo: string;
  codigoEstablecimiento: string;
  codigoPuntoEmision: string;
  codigoTipoDocumento: string;
  rangoDesde: number;
  rangoHasta: number;
  numeroDesde: string;
  numeroHasta: string;
  fechaLimite: string;
  modo: ModoCai;
  estado: EstadoCai;
  ultimoCorrelativo: number;
  alertaPorcentaje: number;
  alertaDiasPrevios: number;
  notas: string | null;
  documentos: number | null;
  hoy: string;
  proximoNumero: string | null;
  total: number;
  usados: number;
  disponibles: number;
  porcentaje: number;
  diasParaVencer: number;
  vencido: boolean;
  agotado: boolean;
  puedeEmitir: boolean;
  alertaRango: boolean;
  alertaVencimiento: boolean;
  siguienteCorrelativo: number | null;
  motivoNoEmision: string | null;
};

export type CaiAlta = {
  tipoDocumento: TipoDocumentoCai;
  codigo: string;
  codigoEstablecimiento: string;
  codigoPuntoEmision: string;
  codigoTipoDocumento: string;
  rangoDesde: number;
  rangoHasta: number;
  fechaLimite: string;
  modo: ModoCai;
  alertaPorcentaje: number;
  alertaDiasPrevios: number;
  notas?: string | null;
};

export type CaiCambio = Partial<Omit<CaiAlta, "tipoDocumento">> & { estado?: EstadoCai };

/** Estado del CAI activo de un tipo, para el punto de venta y la configuración. */
export type EstadoCaiActivo =
  | ({ configurado: true } & Cai)
  | { configurado: false; puedeEmitir: false; motivoNoEmision: string };

const CLAVES = {
  lista: ["fiscal-cais"] as const,
  estado: (tipo: TipoDocumentoCai) => ["fiscal-cai-estado", tipo] as const,
};

function invalidar(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: CLAVES.lista });
  queryClient.invalidateQueries({ queryKey: ["fiscal-cai-estado"] });
}

export function useCais() {
  return useQuery({
    queryKey: CLAVES.lista,
    queryFn: async () => (await api.get("/fiscal/cais")).data as Cai[],
  });
}

export function useEstadoCai(tipo: TipoDocumentoCai = "factura") {
  return useQuery({
    queryKey: CLAVES.estado(tipo),
    queryFn: async () => (await api.get("/fiscal/cais/estado", { params: { tipo } })).data as EstadoCaiActivo,
  });
}

export function useCrearCai() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (datos: CaiAlta) => (await api.post("/fiscal/cais", datos)).data as Cai,
    onSuccess: () => invalidar(queryClient),
  });
}

export function useActualizarCai() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, cambios }: { id: number; cambios: CaiCambio }) =>
      (await api.patch(`/fiscal/cais/${id}`, cambios)).data as Cai,
    onSuccess: () => invalidar(queryClient),
  });
}

export function useEliminarCai() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/fiscal/cais/${id}`);
    },
    onSuccess: () => invalidar(queryClient),
  });
}

/** FIS-NUM-01 / FIS-CAI-09: cómo quedará un número, para revisarlo antes de guardar. */
export function formatearNumeroFiscal(
  establecimiento: string,
  puntoEmision: string,
  tipoDocumento: string,
  correlativo: number
) {
  return [
    establecimiento.padStart(3, "0"),
    puntoEmision.padStart(3, "0"),
    tipoDocumento.padStart(2, "0"),
    String(correlativo).padStart(8, "0"),
  ].join("-");
}
