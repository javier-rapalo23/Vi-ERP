/**
 * Reglas del CAI que no dependen de la base (estándar fiscal §4.1–§4.2). Funciones puras.
 */

import { esFechaValida } from "./businessDate";
import { CORRELATIVO_MAXIMO, formatearNumeroFiscal, type TipoDocumento } from "./fiscal";

/** Tipos que se emiten con CAI. La guía de remisión está declarada pero fuera de alcance (§3.1). */
export const TIPOS_DOCUMENTO_CON_CAI = ["factura", "nota_credito", "nota_debito", "boleta_compra"] as const satisfies
  readonly TipoDocumento[];
export type TipoDocumentoConCai = (typeof TIPOS_DOCUMENTO_CON_CAI)[number];

export const MODOS_CAI = ["SISTEMA", "TALONARIO"] as const;
export const ESTADOS_CAI = ["activo", "inactivo"] as const;

/** FIS-CAI-04: con documentos emitidos, estos campos ya no cambian. */
export const CAMPOS_NUMERACION_CAI = [
  "codigo",
  "codigoEstablecimiento",
  "codigoPuntoEmision",
  "codigoTipoDocumento",
  "rangoDesde",
  "rangoHasta",
] as const;
export type CampoNumeracionCai = (typeof CAMPOS_NUMERACION_CAI)[number];

export type NumeracionCai = {
  codigo: string;
  codigoEstablecimiento: string;
  codigoPuntoEmision: string;
  codigoTipoDocumento: string;
  rangoDesde: number;
  rangoHasta: number;
};

/** Campos de numeración que cambian entre el CAI guardado y los cambios pedidos. */
export function camposNumeracionCambiados(
  actual: NumeracionCai,
  cambios: Partial<NumeracionCai>
): CampoNumeracionCai[] {
  return CAMPOS_NUMERACION_CAI.filter((campo) => cambios[campo] !== undefined && cambios[campo] !== actual[campo]);
}

/**
 * Valida los datos del §4.1 que el esquema de entrada no puede ver juntos (el orden del rango).
 * Devuelve la lista de errores; vacía si todo está bien.
 */
export function validarDatosCai(datos: NumeracionCai & { fechaLimite: string }): string[] {
  const errores: string[] = [];
  if (datos.codigo.trim().length < 4 || datos.codigo.trim().length > 50) {
    errores.push("El CAI debe tener entre 4 y 50 caracteres.");
  }
  if (!/^\d{3}$/.test(datos.codigoEstablecimiento)) errores.push("El establecimiento son exactamente 3 dígitos.");
  if (!/^\d{3}$/.test(datos.codigoPuntoEmision)) errores.push("El punto de emisión son exactamente 3 dígitos.");
  if (!/^\d{2}$/.test(datos.codigoTipoDocumento)) errores.push("El tipo de documento son exactamente 2 dígitos.");
  if (
    !Number.isInteger(datos.rangoDesde) ||
    !Number.isInteger(datos.rangoHasta) ||
    datos.rangoDesde < 1 ||
    datos.rangoHasta > CORRELATIVO_MAXIMO
  ) {
    errores.push(`El rango autorizado son enteros entre 1 y ${CORRELATIVO_MAXIMO}.`);
  } else if (datos.rangoHasta < datos.rangoDesde) {
    errores.push("El rango autorizado termina antes de empezar.");
  }
  if (!esFechaValida(datos.fechaLimite)) errores.push("La fecha límite debe ser una fecha real (AAAA-MM-DD).");
  return errores;
}

/** Número fiscal completo de un correlativo de este CAI (FIS-NUM-01). */
export function numeroDelCai(cai: NumeracionCai, correlativo: number): string {
  return formatearNumeroFiscal(cai.codigoEstablecimiento, cai.codigoPuntoEmision, cai.codigoTipoDocumento, correlativo);
}

/** FIS-CAI-09: cómo quedará el primer número, para revisarlo antes de guardar. */
export function primerNumeroDelCai(cai: NumeracionCai): string {
  return numeroDelCai(cai, cai.rangoDesde);
}

/** FIS-CAI-05: contador de un CAI sin documentos (o recién creado). */
export function contadorInicial(rangoDesde: number): number {
  return rangoDesde - 1;
}
