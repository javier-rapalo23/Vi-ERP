/**
 * Fecha de negocio (estándar fiscal §1, FIS-P-04).
 *
 * Toda decisión fiscal que depende del calendario (vencimiento del CAI, plazo de anulación,
 * libro del mes) se toma en la fecha calendario de Honduras, nunca con la hora UTC del servidor.
 * Honduras es UTC−6 todo el año (sin horario de verano).
 */

export const ZONA_NEGOCIO = "America/Tegucigalpa";

const FORMATO_FECHA = new Intl.DateTimeFormat("en-CA", {
  timeZone: ZONA_NEGOCIO,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const PATRON_FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Fecha de negocio (`YYYY-MM-DD`) del instante dado; por omisión, ahora. */
export function fechaNegocio(instante: Date = new Date()): string {
  return FORMATO_FECHA.format(instante);
}

/** `true` si el texto es una fecha calendario real con formato `YYYY-MM-DD`. */
export function esFechaValida(fecha: string): boolean {
  const match = PATRON_FECHA.exec(fecha);
  if (!match) return false;
  const [, y, m, d] = match.map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  return utc.getUTCFullYear() === y && utc.getUTCMonth() === m - 1 && utc.getUTCDate() === d;
}

function aDiaUtc(fecha: string): number {
  if (!esFechaValida(fecha)) {
    throw new Error(`Fecha invalida: "${fecha}" (se espera YYYY-MM-DD)`);
  }
  const [y, m, d] = fecha.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

/** Días calendario de `desde` a `hasta` (negativo si `hasta` es anterior). */
export function diasEntre(desde: string, hasta: string): number {
  return Math.round((aDiaUtc(hasta) - aDiaUtc(desde)) / 86_400_000);
}

/** `YYYY-MM-DD` → `DD/MM/YYYY`, sin pasar por `Date` (evita el corrimiento de zona horaria). */
export function formatearFechaCorta(fecha: string): string {
  if (!esFechaValida(fecha)) return fecha;
  const [y, m, d] = fecha.split("-");
  return `${d}/${m}/${y}`;
}

/**
 * Columna `DATE` de la base → `YYYY-MM-DD`. Prisma entrega un `DATE` como medianoche UTC, así que
 * se lee en UTC (leerlo en hora local correría la fecha un día).
 */
export function fechaDeColumna(valor: Date): string {
  return valor.toISOString().slice(0, 10);
}

/** `YYYY-MM-DD` → valor para una columna `DATE` (medianoche UTC). */
export function columnaDeFecha(fecha: string): Date {
  if (!esFechaValida(fecha)) {
    throw new Error(`Fecha invalida: "${fecha}" (se espera YYYY-MM-DD)`);
  }
  return new Date(`${fecha}T00:00:00.000Z`);
}
