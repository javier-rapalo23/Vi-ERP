/**
 * Snapshot de lo impreso (estándar fiscal §6.3). Función pura.
 *
 * FIS-SNP-05: la vista previa y la emisión arman el documento con `construirSnapshotVenta`, así lo
 * que se ve antes de guardar es lo que se imprime. La única diferencia es la numeración: en la
 * vista previa es la **próxima** (FIS-PRV-02); sin CAI que emita no hay numeración y el papel dice
 * que es un comprobante interno (FIS-IMP-01).
 */

import {
  ETIQUETA_TIPO_DOCUMENTO,
  desgloseIsv,
  formatearNumeroFiscal,
  r2,
  type ClasificacionIsv,
  type DesgloseFiscal,
  type TipoDocumento,
} from "./fiscal";

/** Versión del formato del snapshot (FIS-SNP-04). La 1 es la anterior al estándar fiscal. */
export const SNAPSHOT_FORMATO_VERSION = 2;

export type CaiImpreso = {
  codigo: string;
  codigoEstablecimiento: string;
  codigoPuntoEmision: string;
  codigoTipoDocumento: string;
  rangoDesde: number;
  rangoHasta: number;
  /** `YYYY-MM-DD` */
  fechaLimite: string;
};

export type NumeracionDocumento = {
  correlativo: number;
  numeroFiscal: string;
  /** `true` en la vista previa: el número es el próximo, no uno asignado. */
  esVistaPrevia: boolean;
  /** El CAI vigente al emitir (FIS-IMP-03). */
  cai: CaiImpreso;
};

export type LineaVenta = {
  id?: number | null;
  productId: number;
  nombre: string;
  codigo: string;
  cantidad: number;
  precioUnitario: number;
  clasificacionFiscal: ClasificacionIsv;
  isvIncluido: boolean;
};

export type DatosDocumentoVenta = {
  tipoDocumento: TipoDocumento;
  saleId: number | null;
  /** Correlativo interno (`V-000123`), rotulado aparte del número fiscal (FIS-NUM-11). */
  controlInterno: string | null;
  /** Instante de la operación (ISO o `Date`). */
  instante: Date | string;
  /** `YYYY-MM-DD`, fecha de negocio. */
  fechaEmision: string;
  fechaOperacion: string;
  paymentMethod: string;
  cliente: {
    id: number | null;
    nombre: string;
    rtn: string | null;
    direccion: string | null;
    telefono: string | null;
    email: string | null;
  };
  empresa: { nombre: string; rtn: string; direccion: string; telefono: string; email: string };
  formato: "TICKET" | "PDF";
  moneda: { nombre: string; simbolo: string };
  impuesto: { nombre: string; tasa: number };
  lineas: LineaVenta[];
};

/** Importe de cada línea y desglose del documento (§7.1). */
export function calcularImportesVenta(lineas: ReadonlyArray<LineaVenta>) {
  const conTotal = lineas.map((l) => ({ ...l, lineTotal: r2(l.cantidad * l.precioUnitario) }));
  const desglose = desgloseIsv(
    conTotal.map((l) => ({ monto: l.lineTotal, clasificacionFiscal: l.clasificacionFiscal, isvIncluido: l.isvIncluido }))
  );
  const subtotal = r2(conTotal.reduce((acc, l) => acc + l.lineTotal, 0));
  return { lineas: conTotal, desglose, subtotal };
}

/** Moneda que se guarda en el documento: la elegida en la configuración (decisión D-5). */
export function monedaDelDocumento(moneda: { nombre: string; simbolo: string }): string {
  return moneda.nombre.trim() || moneda.simbolo.trim() || "HNL";
}

/**
 * Arma el snapshot (FIS-SNP-01). Conserva los nombres de campo de la versión 1 (`invoiceNumber`,
 * `tax`, `fiscal.validUntil`…) para que las lecturas existentes sigan funcionando.
 */
export function construirSnapshotVenta(
  datos: DatosDocumentoVenta,
  numeracion: NumeracionDocumento | null
): { snapshot: Record<string, unknown>; desglose: DesgloseFiscal; subtotal: number } {
  const { lineas, desglose, subtotal } = calcularImportesVenta(datos.lineas);
  const cai = numeracion?.cai ?? null;
  const formatoRango = (n: number) =>
    cai ? formatearNumeroFiscal(cai.codigoEstablecimiento, cai.codigoPuntoEmision, cai.codigoTipoDocumento, n) : null;

  const snapshot: Record<string, unknown> = {
    formatoVersion: SNAPSHOT_FORMATO_VERSION,
    tipoDocumento: datos.tipoDocumento,
    tipoDocumentoEtiqueta: ETIQUETA_TIPO_DOCUMENTO[datos.tipoDocumento],
    esVistaPrevia: numeracion?.esVistaPrevia ?? false,
    saleId: datos.saleId,
    invoiceNumber: numeracion?.numeroFiscal ?? datos.controlInterno ?? "",
    numeroFiscal: numeracion?.numeroFiscal ?? null,
    correlativo: numeracion?.correlativo ?? null,
    date: datos.instante instanceof Date ? datos.instante.toISOString() : datos.instante,
    fechaEmision: datos.fechaEmision,
    fechaOperacion: datos.fechaOperacion,
    controlInterno: datos.controlInterno,
    paymentMethod: datos.paymentMethod,
    customer: {
      id: datos.cliente.id,
      name: datos.cliente.nombre,
      rtn: datos.cliente.rtn,
      address: datos.cliente.direccion,
      phone: datos.cliente.telefono,
      email: datos.cliente.email,
    },
    company: {
      name: datos.empresa.nombre,
      rtn: datos.empresa.rtn,
      address: datos.empresa.direccion,
      phone: datos.empresa.telefono,
      email: datos.empresa.email,
    },
    fiscal: cai
      ? {
          cai: cai.codigo,
          rangoDesde: formatoRango(cai.rangoDesde),
          rangoHasta: formatoRango(cai.rangoHasta),
          fechaLimite: cai.fechaLimite,
          rangeStart: cai.rangoDesde,
          rangeEnd: cai.rangoHasta,
          validUntil: cai.fechaLimite,
        }
      : null,
    format: datos.formato,
    currency: { symbol: datos.moneda.simbolo, name: datos.moneda.nombre },
    tax: { name: datos.impuesto.nombre, rate: datos.impuesto.tasa, amount: r2(desglose.isv15 + desglose.isv18) },
    desglose,
    lines: lineas.map((l) => ({
      id: l.id ?? null,
      productId: l.productId,
      productName: l.nombre,
      productCode: l.codigo,
      quantity: l.cantidad,
      unitPrice: l.precioUnitario,
      lineTotal: l.lineTotal,
      clasificacionFiscal: l.clasificacionFiscal,
    })),
    subtotal,
    total: desglose.total,
  };

  return { snapshot, desglose, subtotal };
}
