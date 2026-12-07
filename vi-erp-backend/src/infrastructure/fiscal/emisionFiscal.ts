/**
 * Emisión de documentos fiscales sobre las tablas `FiscalCai` y `FiscalDocument` (estándar fiscal
 * §5–§6, §12.1).
 *
 * - `tomarCorrelativo` es la ÚNICA función que asigna números (FIS-NUM-08): facturas, notas y
 *   boletas la usan todas. Bloquea la fila del CAI con `SELECT … FOR UPDATE` dentro de la
 *   transacción del llamador (FIS-NUM-03); si algo falla después, el rollback devuelve el contador.
 * - `emitirDocumento` crea el documento y su entrada de bitácora en esa misma transacción
 *   (FIS-AUD-03).
 * - La vista previa (`vistaPreviaNumeracion`) lee sin bloquear y no consume números (FIS-PRV-01).
 */

import { FiscalCai, FiscalDocument, Prisma, PrismaClient } from "@prisma/client";
import logger from "../../config/logger";
import { columnaDeFecha, fechaDeColumna } from "../../core/fiscal/businessDate";
import { numeroDelCai } from "../../core/fiscal/cai";
import {
  ETIQUETA_TIPO_DOCUMENTO,
  desgloseCuadra,
  evaluarCai,
  nuevoUltimoCorrelativo,
  validarCorrelativoTalonario,
  type CaiParaEvaluar,
  type DesgloseFiscal,
  type EstadoCai,
  type EvaluacionCai,
  type TipoDocumento,
} from "../../core/fiscal/fiscal";
import type { CaiImpreso, NumeracionDocumento } from "../../core/fiscal/snapshot";
import { FiscalError } from "./fiscalConfig";

type Tx = Prisma.TransactionClient;
type Db = Tx | PrismaClient;

/** FIS-NUM-09: las transacciones de emisión forman cola sobre el bloqueo del CAI. */
export const OPCIONES_TRANSACCION_FISCAL = {
  isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
  maxWait: 10_000,
  timeout: 20_000,
} as const;

// ─── Bitácora (§12.1) ───────────────────────────────────────────────────────────

export type AccionFiscal =
  | "emision"
  | "anulacion"
  | "nota"
  | "reimpresion"
  | "cai_alta"
  | "cai_cambio"
  | "cai_baja";

export type EntradaBitacora = {
  accion: AccionFiscal;
  documentoId?: number | null;
  caiId?: number | null;
  usuarioId?: number | null;
  detalle?: unknown;
};

/** Escribe en la bitácora fiscal. Dentro de una transacción, falla con ella (FIS-AUD-03). */
export async function registrarBitacoraFiscal(db: Db, entrada: EntradaBitacora) {
  await db.fiscalAuditLog.create({
    data: {
      accion: entrada.accion,
      documentoId: entrada.documentoId ?? null,
      caiId: entrada.caiId ?? null,
      usuarioId: entrada.usuarioId ?? null,
      detalle: (entrada.detalle ?? undefined) as Prisma.InputJsonValue | undefined,
    },
  });
}

/** Best-effort: para la reimpresión, donde la bitácora no debe detener la impresión (FIS-IMP-06). */
export async function registrarBitacoraFiscalSinFallar(db: Db, entrada: EntradaBitacora) {
  try {
    await registrarBitacoraFiscal(db, entrada);
  } catch (error) {
    logger.warn("No se pudo registrar la bitacora fiscal", {
      accion: entrada.accion,
      documentoId: entrada.documentoId,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

// ─── Lectura y evaluación del CAI ───────────────────────────────────────────────

export function caiParaEvaluar(cai: FiscalCai): CaiParaEvaluar {
  return {
    rangoDesde: cai.rangoDesde,
    rangoHasta: cai.rangoHasta,
    ultimoCorrelativo: cai.ultimoCorrelativo,
    fechaLimite: fechaDeColumna(cai.fechaLimite),
    estado: cai.estado as EstadoCai,
    alertaPorcentaje: cai.alertaPorcentaje,
    alertaDiasPrevios: cai.alertaDiasPrevios,
  };
}

export function caiImpreso(cai: FiscalCai): CaiImpreso {
  return {
    codigo: cai.codigo,
    codigoEstablecimiento: cai.codigoEstablecimiento,
    codigoPuntoEmision: cai.codigoPuntoEmision,
    codigoTipoDocumento: cai.codigoTipoDocumento,
    rangoDesde: cai.rangoDesde,
    rangoHasta: cai.rangoHasta,
    fechaLimite: fechaDeColumna(cai.fechaLimite),
  };
}

/** Estado del CAI para la interfaz (FIS-EST-01): todo derivado en la lectura (FIS-CAI-08). */
export function describirCai(cai: FiscalCai, hoy: string, documentos?: number) {
  const evaluacion: EvaluacionCai = evaluarCai(caiParaEvaluar(cai), hoy);
  return {
    id: cai.id,
    tipoDocumento: cai.tipoDocumento,
    tipoDocumentoEtiqueta: ETIQUETA_TIPO_DOCUMENTO[cai.tipoDocumento as TipoDocumento] ?? cai.tipoDocumento,
    codigo: cai.codigo,
    codigoEstablecimiento: cai.codigoEstablecimiento,
    codigoPuntoEmision: cai.codigoPuntoEmision,
    codigoTipoDocumento: cai.codigoTipoDocumento,
    rangoDesde: cai.rangoDesde,
    rangoHasta: cai.rangoHasta,
    numeroDesde: numeroDelCai(cai, cai.rangoDesde),
    numeroHasta: numeroDelCai(cai, cai.rangoHasta),
    fechaLimite: fechaDeColumna(cai.fechaLimite),
    modo: cai.modo,
    estado: cai.estado,
    ultimoCorrelativo: cai.ultimoCorrelativo,
    alertaPorcentaje: cai.alertaPorcentaje,
    alertaDiasPrevios: cai.alertaDiasPrevios,
    notas: cai.notas,
    documentos: documentos ?? null,
    createdAt: cai.createdAt,
    updatedAt: cai.updatedAt,
    hoy,
    proximoNumero:
      evaluacion.siguienteCorrelativo !== null && cai.modo === "SISTEMA"
        ? numeroDelCai(cai, evaluacion.siguienteCorrelativo)
        : null,
    ...evaluacion,
  };
}

const sinCaiActivo = (tipo: TipoDocumento) =>
  new FiscalError(
    `No hay un CAI activo para ${ETIQUETA_TIPO_DOCUMENTO[tipo].toLowerCase()}. Cárguelo en Mantenimientos › CAI.`,
    409,
    "SIN_CAI_ACTIVO"
  );

/** Bloquea (`FOR UPDATE`) y devuelve el CAI activo del tipo. */
export async function bloquearCaiActivo(tx: Tx, tipoDocumento: TipoDocumento): Promise<FiscalCai> {
  const filas = await tx.$queryRaw<Array<{ id: number }>>`
    SELECT "id" FROM "FiscalCai"
    WHERE "tipoDocumento" = ${tipoDocumento} AND "estado" = 'activo'
    FOR UPDATE
  `;
  if (filas.length === 0) throw sinCaiActivo(tipoDocumento);
  // Con la fila bloqueada, esta lectura ve la última versión confirmada (READ COMMITTED).
  return tx.fiscalCai.findUniqueOrThrow({ where: { id: filas[0].id } });
}

// ─── Toma del correlativo (§5) ──────────────────────────────────────────────────

export type CorrelativoTomado = { cai: FiscalCai; correlativo: number; numeroCompleto: string };

/**
 * FIS-NUM-03…08: asigna el número dentro de la transacción del llamador. Evalúa el CAI con la fila
 * ya bloqueada (FIS-EMI-05) y deja el contador en `max(último, usado)` (FIS-NUM-07).
 */
export async function tomarCorrelativo(
  tx: Tx,
  params: { tipoDocumento: TipoDocumento; hoy: string; numeroTalonario?: number | null }
): Promise<CorrelativoTomado> {
  const cai = await bloquearCaiActivo(tx, params.tipoDocumento);
  const evaluacion = evaluarCai(caiParaEvaluar(cai), params.hoy);
  if (!evaluacion.puedeEmitir || evaluacion.siguienteCorrelativo === null) {
    throw new FiscalError(evaluacion.motivoNoEmision ?? "El CAI no puede emitir.", 409, "CAI_NO_EMITE");
  }

  let correlativo: number;
  if (cai.modo === "TALONARIO") {
    // FIS-NUM-06: el número tecleado, dentro del rango y sin usar.
    const error = validarCorrelativoTalonario(cai, params.numeroTalonario);
    if (error) throw new FiscalError(error, 400, "TALONARIO_INVALIDO");
    correlativo = params.numeroTalonario as number;
    const usado = await tx.fiscalDocument.findUnique({
      where: { caiId_correlativo: { caiId: cai.id, correlativo } },
      select: { numeroCompleto: true },
    });
    if (usado) {
      throw new FiscalError(`El número ${usado.numeroCompleto} ya fue emitido.`, 409, "NUMERO_FISCAL_REPETIDO");
    }
  } else {
    if (params.numeroTalonario !== undefined && params.numeroTalonario !== null) {
      throw new FiscalError("El CAI activo numera en modo sistema: no se indica número de talonario.", 400, "TALONARIO_INVALIDO");
    }
    correlativo = evaluacion.siguienteCorrelativo; // FIS-NUM-05
  }

  await tx.fiscalCai.update({
    where: { id: cai.id },
    data: { ultimoCorrelativo: nuevoUltimoCorrelativo(cai.ultimoCorrelativo, correlativo) },
  });

  return { cai, correlativo, numeroCompleto: numeroDelCai(cai, correlativo) };
}

// ─── Emisión (§6) ───────────────────────────────────────────────────────────────

export type OrigenDocumento = { saleTransactionId: number } | { purchaseTransactionId: number };

export type DocumentoArmado = {
  snapshot: Record<string, unknown>;
  desglose: DesgloseFiscal;
  moneda: string;
};

/**
 * Emite el documento de una transacción (FIS-EMI-01…11) dentro de `tx`. `armar` recibe la numeración
 * asignada y devuelve el snapshot (la misma función que usa la vista previa, FIS-SNP-05).
 */
export async function emitirDocumento(
  tx: Tx,
  params: {
    tipoDocumento: TipoDocumento;
    origen: OrigenDocumento;
    usuarioId: number | null;
    hoy: string;
    fechaOperacion: string;
    numeroTalonario?: number | null;
    armar: (numeracion: NumeracionDocumento) => DocumentoArmado;
  }
): Promise<FiscalDocument> {
  // FIS-EMI-03: un documento por transacción, comprobado dentro de la transacción (y por el UNIQUE).
  const existente = await tx.fiscalDocument.findFirst({ where: params.origen, select: { numeroCompleto: true } });
  if (existente) {
    throw new FiscalError(
      `La transacción ya tiene el documento fiscal ${existente.numeroCompleto}.`,
      409,
      "DOCUMENTO_YA_EMITIDO"
    );
  }

  const tomado = await tomarCorrelativo(tx, {
    tipoDocumento: params.tipoDocumento,
    hoy: params.hoy,
    numeroTalonario: params.numeroTalonario,
  });

  const { snapshot, desglose, moneda } = params.armar({
    correlativo: tomado.correlativo,
    numeroFiscal: tomado.numeroCompleto,
    esVistaPrevia: false,
    cai: caiImpreso(tomado.cai),
  });
  if (!desgloseCuadra(desglose)) {
    throw new FiscalError("El desglose fiscal no cuadra con el total.", 500, "DESGLOSE_NO_CUADRA");
  }

  const documento = await tx.fiscalDocument.create({
    data: {
      caiId: tomado.cai.id,
      tipoDocumento: params.tipoDocumento,
      correlativo: tomado.correlativo,
      numeroCompleto: tomado.numeroCompleto,
      estado: "emitido",
      fechaEmision: columnaDeFecha(params.hoy), // FIS-EMI-07: hoy, no editable
      businessDate: columnaDeFecha(params.fechaOperacion),
      emitidoPor: params.usuarioId,
      ...params.origen,
      importeExento: desglose.importeExento,
      importeExonerado: desglose.importeExonerado,
      importeGravado15: desglose.importeGravado15,
      isv15: desglose.isv15,
      importeGravado18: desglose.importeGravado18,
      isv18: desglose.isv18,
      total: desglose.total,
      moneda,
      snapshot: snapshot as Prisma.InputJsonValue,
      formatoVersion: Number(snapshot.formatoVersion),
    },
  });

  await registrarBitacoraFiscal(tx, {
    accion: "emision",
    documentoId: documento.id,
    caiId: tomado.cai.id,
    usuarioId: params.usuarioId,
    detalle: {
      numeroCompleto: documento.numeroCompleto,
      tipoDocumento: params.tipoDocumento,
      origen: params.origen,
      total: desglose.total,
      modo: tomado.cai.modo,
    },
  });

  return documento;
}

/**
 * Traduce los choques de `UNIQUE` del documento a un error legible. Devuelve `null` si el error no
 * es de `FiscalDocument`.
 */
export function errorDeUnicidadFiscal(error: unknown): FiscalError | null {
  const e = error as { code?: string; meta?: { target?: unknown; modelName?: string } };
  if (e?.code !== "P2002") return null;
  const target = Array.isArray(e.meta?.target) ? e.meta!.target.join(",") : String(e.meta?.target ?? "");
  if (/saleTransactionId|purchaseTransactionId/.test(target)) {
    return new FiscalError("La transacción ya tiene documento fiscal.", 409, "DOCUMENTO_YA_EMITIDO");
  }
  if (/numeroCompleto|correlativo/.test(target)) {
    // FIS-NUM-02: p. ej. un CAI nuevo cuyo rango repite números ya emitidos con otro CAI.
    return new FiscalError(
      "El número fiscal que corresponde ya fue emitido. Revise el rango del CAI activo.",
      409,
      "NUMERO_FISCAL_REPETIDO"
    );
  }
  return null;
}

// ─── Vista previa (§6.5) ────────────────────────────────────────────────────────

export type VistaPreviaNumeracion = {
  puedeEmitir: boolean;
  motivoNoEmision: string | null;
  modo: string | null;
  numeracion: NumeracionDocumento | null;
  cai: ReturnType<typeof describirCai> | null;
};

/**
 * Próximo número sin bloquear ni consumir (FIS-PRV-01, FIS-PRV-02). En talonario, valida el número
 * tecleado y avisa si ya se usó (FIS-NUM-06).
 */
export async function vistaPreviaNumeracion(
  db: Db,
  params: { tipoDocumento: TipoDocumento; hoy: string; numeroTalonario?: number | null }
): Promise<VistaPreviaNumeracion> {
  const cai = await db.fiscalCai.findFirst({ where: { tipoDocumento: params.tipoDocumento, estado: "activo" } });
  if (!cai) {
    return { puedeEmitir: false, motivoNoEmision: sinCaiActivo(params.tipoDocumento).message, modo: null, numeracion: null, cai: null };
  }

  const descripcion = describirCai(cai, params.hoy);
  const base = { modo: cai.modo, cai: descripcion };
  if (!descripcion.puedeEmitir || descripcion.siguienteCorrelativo === null) {
    return { ...base, puedeEmitir: false, motivoNoEmision: descripcion.motivoNoEmision, numeracion: null };
  }

  let correlativo = descripcion.siguienteCorrelativo;
  if (cai.modo === "TALONARIO") {
    const error = validarCorrelativoTalonario(cai, params.numeroTalonario);
    if (error) return { ...base, puedeEmitir: false, motivoNoEmision: error, numeracion: null };
    correlativo = params.numeroTalonario as number;
    const usado = await db.fiscalDocument.findUnique({
      where: { caiId_correlativo: { caiId: cai.id, correlativo } },
      select: { id: true },
    });
    if (usado) {
      return {
        ...base,
        puedeEmitir: false,
        motivoNoEmision: `El número ${numeroDelCai(cai, correlativo)} ya fue emitido.`,
        numeracion: null,
      };
    }
  }

  return {
    ...base,
    puedeEmitir: true,
    motivoNoEmision: null,
    numeracion: {
      correlativo,
      numeroFiscal: numeroDelCai(cai, correlativo),
      esVistaPrevia: true,
      cai: caiImpreso(cai),
    },
  };
}
