/**
 * Configuración fiscal que sigue en `Setting`: datos de la empresa, moneda, impuesto y formato de
 * impresión. Desde la fase 1 el CAI vive en la tabla `FiscalCai` (ver `emisionFiscal.ts`); sus
 * claves viejas en `Setting` quedan inactivas y no se pueden editar.
 */

import { Prisma, PrismaClient } from "@prisma/client";
import { clasificacionPorTasa, type ClasificacionIsv } from "../../core/fiscal/fiscal";

/** Error de negocio fiscal con estado HTTP. Los controladores lo devuelven tal cual. */
export class FiscalError extends Error {
  constructor(message: string, public readonly status = 400, public readonly code = "FISCAL_ERROR") {
    super(message);
    this.name = "FiscalError";
  }
}

/** Claves del CAI que vivieron en `Setting` hasta la fase 0. Ya no se leen ni se editan. */
export const CLAVES_CAI_OBSOLETAS = [
  "FACTURA_CAI",
  "FACTURA_ESTABLECIMIENTO",
  "FACTURA_PUNTO_EMISION",
  "FACTURA_TIPO_DOCUMENTO",
  "FACTURA_RANGO_DESDE",
  "FACTURA_RANGO_HASTA",
  "FACTURA_FECHA_LIMITE",
  "FACTURA_ALERTA_PORCENTAJE",
  "FACTURA_ALERTA_DIAS",
  "FACTURA_CORRELATIVO_ACTUAL",
] as const;

export const CLAVES_CONFIGURACION_FISCAL = [
  "EMPRESA_NOMBRE",
  "EMPRESA_RTN",
  "EMPRESA_DIRECCION",
  "EMPRESA_TELEFONO",
  "EMPRESA_EMAIL",
  "FACTURA_FORMATO",
  "MONEDA_NOMBRE",
  "MONEDA_SIMBOLO",
  "IMPUESTO_NOMBRE",
  "IMPUESTO_TASA",
] as const;

const OBLIGATORIAS_PARA_EMITIR = ["EMPRESA_NOMBRE", "EMPRESA_RTN", "EMPRESA_DIRECCION", "IMPUESTO_TASA"] as const;

/**
 * Valida el valor de una clave fiscal al guardarlo. Un valor vacío se acepta (configuración aún
 * incompleta); la emisión exige después las obligatorias. Devuelve el error o `null`.
 */
export function validarValorFiscal(key: string, raw: string): string | null {
  const value = raw.trim();
  const vacio = value === "";
  switch (key) {
    case "FACTURA_FORMATO":
      return value.toUpperCase() === "TICKET" || value.toUpperCase() === "PDF" ? null : "El formato es TICKET o PDF.";
    case "IMPUESTO_TASA":
      return clasificacionPorTasa(Number(value)) ? null : "La tasa de ISV debe ser 0, 15 o 18.";
    case "EMPRESA_RTN":
      return vacio || /^\d{14}$/.test(value.replace(/-/g, "")) ? null : "El RTN tiene 14 dígitos.";
    default:
      return null;
  }
}

export type ConfiguracionFiscal = {
  empresa: { nombre: string; rtn: string; direccion: string; telefono: string; email: string };
  formato: "TICKET" | "PDF";
  moneda: { nombre: string; simbolo: string };
  impuesto: { nombre: string; tasa: number; clasificacionPorOmision: ClasificacionIsv };
};

/** Lee y valida la configuración necesaria para emitir. Lanza `FiscalError` si está incompleta. */
export function leerConfiguracionFiscal(settings: Record<string, string | undefined>): ConfiguracionFiscal {
  const v = (key: string) => (settings[key] ?? "").trim();

  const faltantes = OBLIGATORIAS_PARA_EMITIR.filter((key) => v(key) === "");
  if (faltantes.length > 0) {
    throw new FiscalError(
      `Configuracion fiscal incompleta. Completa: ${faltantes.join(", ")}`,
      409,
      "CONFIGURACION_INCOMPLETA"
    );
  }

  // El formato del RTN se exige al guardar la configuración, no al emitir: un RTN viejo con otro
  // formato no debe detener la caja.
  const invalidas = CLAVES_CONFIGURACION_FISCAL.filter((key) => key !== "EMPRESA_RTN")
    .map((key) => [key, validarValorFiscal(key, v(key))] as const)
    .filter(([key, error]) => error !== null && v(key) !== "");
  if (invalidas.length > 0) {
    throw new FiscalError(
      `Configuracion fiscal invalida: ${invalidas.map(([k, e]) => `${k} (${e})`).join("; ")}`,
      409,
      "CONFIGURACION_INVALIDA"
    );
  }

  const tasa = Number(v("IMPUESTO_TASA"));

  return {
    empresa: {
      nombre: v("EMPRESA_NOMBRE"),
      rtn: v("EMPRESA_RTN"),
      direccion: v("EMPRESA_DIRECCION"),
      telefono: v("EMPRESA_TELEFONO"),
      email: v("EMPRESA_EMAIL"),
    },
    formato: v("FACTURA_FORMATO").toUpperCase() === "PDF" ? "PDF" : "TICKET",
    moneda: { nombre: v("MONEDA_NOMBRE"), simbolo: v("MONEDA_SIMBOLO") },
    impuesto: {
      nombre: v("IMPUESTO_NOMBRE") || "ISV",
      tasa,
      clasificacionPorOmision: clasificacionPorTasa(tasa) as ClasificacionIsv,
    },
  };
}

type Db = Prisma.TransactionClient | PrismaClient;

export async function leerSettings(db: Db, keys: readonly string[]) {
  const filas = await db.setting.findMany({ where: { key: { in: [...keys] } } });
  return filas.reduce<Record<string, string>>((acc, s) => {
    acc[s.key] = s.value;
    return acc;
  }, {});
}

/** Configuración para emitir, leída de la base. */
export async function cargarConfiguracionFiscal(db: Db): Promise<ConfiguracionFiscal> {
  return leerConfiguracionFiscal(await leerSettings(db, CLAVES_CONFIGURACION_FISCAL));
}
