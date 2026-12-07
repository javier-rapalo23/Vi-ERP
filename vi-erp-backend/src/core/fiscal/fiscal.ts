/**
 * Lógica fiscal normativa (SAR Honduras) según `estandar-fiscal.md`.
 *
 * Funciones puras: sin base de datos ni reloj implícito (la fecha de negocio se recibe como
 * parámetro). Cada función indica la regla del estándar que implementa. Las pruebas con los casos
 * de referencia del §14 están en `tests/fiscal.test.ts`.
 */

import { diasEntre, fechaNegocio } from "./businessDate";

// ─── Catálogos (§3) ─────────────────────────────────────────────────────────────

/** FIS-CAT-01: catálogo cerrado de tipos de documento. Se guarda como texto. */
export const TIPOS_DOCUMENTO = [
  "boleta_compra",
  "factura",
  "nota_credito",
  "nota_debito",
  "guia_remision",
] as const;
export type TipoDocumento = (typeof TIPOS_DOCUMENTO)[number];

export const ETIQUETA_TIPO_DOCUMENTO: Record<TipoDocumento, string> = {
  boleta_compra: "Boleta de compra",
  factura: "Factura",
  nota_credito: "Nota de crédito",
  nota_debito: "Nota de débito",
  guia_remision: "Guía de remisión",
};

export type OrigenTransaccion = "compra" | "venta";

/** FIS-CAT-02: mapa explícito origen → tipo de documento (nunca "buscar el que aplique"). */
export const TIPO_DOCUMENTO_POR_ORIGEN: Record<OrigenTransaccion, TipoDocumento> = {
  compra: "boleta_compra",
  venta: "factura",
};

/** §3.2: clasificaciones de ISV. */
export const CLASIFICACIONES_ISV = ["EXENTO", "EXONERADO", "GRAVADO_15", "GRAVADO_18"] as const;
export type ClasificacionIsv = (typeof CLASIFICACIONES_ISV)[number];

export const TASA_ISV: Record<ClasificacionIsv, number> = {
  EXENTO: 0,
  EXONERADO: 0,
  GRAVADO_15: 0.15,
  GRAVADO_18: 0.18,
};

export const ETIQUETA_CLASIFICACION_ISV: Record<ClasificacionIsv, string> = {
  EXENTO: "Exento",
  EXONERADO: "Exonerado",
  GRAVADO_15: "Gravado 15 %",
  GRAVADO_18: "Gravado 18 %",
};

export function esClasificacionIsv(valor: unknown): valor is ClasificacionIsv {
  return typeof valor === "string" && (CLASIFICACIONES_ISV as readonly string[]).includes(valor);
}

/**
 * Traduce la tasa configurada (porcentaje) a una clasificación. Mientras los productos no tengan
 * clasificación propia (plan, fase 2), la tasa global de la configuración define la clasificación
 * por omisión (FIS-CAT-04). Devuelve `null` si la tasa no es una de las vigentes en Honduras.
 */
export function clasificacionPorTasa(tasaPorcentaje: number): ClasificacionIsv | null {
  if (tasaPorcentaje === 0) return "EXENTO";
  if (tasaPorcentaje === 15) return "GRAVADO_15";
  if (tasaPorcentaje === 18) return "GRAVADO_18";
  return null;
}

// ─── Redondeo ───────────────────────────────────────────────────────────────────

/** `r(x)` del estándar: redondeo a 2 decimales, mitad hacia afuera, tolerante a 1.005 → 1.01. */
export function r2(x: number): number {
  const signo = x < 0 ? -1 : 1;
  return (signo * Math.round(Math.abs(x) * 100 + 1e-7)) / 100;
}

// ─── Número fiscal (§5) ─────────────────────────────────────────────────────────

/** FIS-NUM-01: `EEE-PPP-TT-CCCCCCCC`, cada segmento rellenado con ceros (3, 3, 2 y 8). */
export function formatearNumeroFiscal(
  establecimiento: string | number,
  puntoEmision: string | number,
  tipoDocumento: string | number,
  correlativo: number
): string {
  return [
    String(establecimiento).padStart(3, "0"),
    String(puntoEmision).padStart(3, "0"),
    String(tipoDocumento).padStart(2, "0"),
    String(correlativo).padStart(8, "0"),
  ].join("-");
}

// ─── CAI (§4) ───────────────────────────────────────────────────────────────────

export const CORRELATIVO_MAXIMO = 99_999_999;

export type EstadoCai = "activo" | "inactivo";
export type ModoCai = "SISTEMA" | "TALONARIO";

export type CaiParaEvaluar = {
  rangoDesde: number;
  rangoHasta: number;
  ultimoCorrelativo: number;
  /** `YYYY-MM-DD`: último día en que se puede emitir. */
  fechaLimite: string;
  estado: EstadoCai;
  alertaPorcentaje?: number;
  alertaDiasPrevios?: number;
};

/** FIS-CAI-11: un único texto por motivo, compartido por la interfaz y el error del servidor. */
export const MOTIVO_NO_EMISION = {
  inactivo: "El CAI está inactivo.",
  vencido: "La fecha límite de emisión del CAI ya pasó.",
  agotado: "El rango autorizado del CAI está agotado.",
} as const;

export type EvaluacionCai = {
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

/** §4.3 (normativo). `hoy` es la fecha de negocio (`YYYY-MM-DD`). */
export function evaluarCai(cai: CaiParaEvaluar, hoy: string = fechaNegocio()): EvaluacionCai {
  const alertaPorcentaje = cai.alertaPorcentaje ?? 80;
  const alertaDiasPrevios = cai.alertaDiasPrevios ?? 30;

  const total = Math.max(0, cai.rangoHasta - cai.rangoDesde + 1);
  const ultimo = Math.max(cai.ultimoCorrelativo, cai.rangoDesde - 1);
  const usados = Math.max(0, Math.min(ultimo, cai.rangoHasta) - (cai.rangoDesde - 1));
  const disponibles = Math.max(0, total - usados);
  const porcentaje = total === 0 ? 100 : Math.round((usados / total) * 100);
  const diasParaVencer = diasEntre(hoy, cai.fechaLimite);
  const vencido = diasParaVencer < 0; // el día límite SÍ se puede emitir
  const agotado = disponibles === 0;
  const puedeEmitir = cai.estado === "activo" && !vencido && !agotado;

  let motivoNoEmision: string | null = null;
  if (cai.estado !== "activo") motivoNoEmision = MOTIVO_NO_EMISION.inactivo;
  else if (vencido) motivoNoEmision = MOTIVO_NO_EMISION.vencido;
  else if (agotado) motivoNoEmision = MOTIVO_NO_EMISION.agotado;

  return {
    total,
    usados,
    disponibles,
    porcentaje,
    diasParaVencer,
    vencido,
    agotado,
    puedeEmitir,
    alertaRango: porcentaje >= alertaPorcentaje,
    alertaVencimiento: !vencido && diasParaVencer <= alertaDiasPrevios,
    siguienteCorrelativo: puedeEmitir ? ultimo + 1 : null,
    motivoNoEmision,
  };
}

/**
 * FIS-NUM-06: en modo TALONARIO el número tecleado debe estar dentro del rango. Que no esté usado
 * lo garantiza el `UNIQUE (caiId, correlativo)` de la base. Devuelve el error o `null`.
 */
export function validarCorrelativoTalonario(
  cai: Pick<CaiParaEvaluar, "rangoDesde" | "rangoHasta">,
  correlativo: number | null | undefined
): string | null {
  if (correlativo === null || correlativo === undefined) {
    return "En modo talonario el número del documento es obligatorio.";
  }
  if (!Number.isInteger(correlativo) || correlativo < cai.rangoDesde || correlativo > cai.rangoHasta) {
    return `El número ${correlativo} está fuera del rango autorizado (${cai.rangoDesde}–${cai.rangoHasta}).`;
  }
  return null;
}

/** FIS-NUM-07: el contador queda en el mayor de los dos (en talonario llegan desordenados). */
export function nuevoUltimoCorrelativo(ultimoCorrelativo: number, correlativoUsado: number): number {
  return Math.max(ultimoCorrelativo, correlativoUsado);
}

// ─── ISV y desglose (§7) ────────────────────────────────────────────────────────

export type LineaFiscal = {
  monto: number;
  clasificacionFiscal?: ClasificacionIsv | null;
  isvIncluido?: boolean;
};

export type DesgloseFiscal = {
  importeExento: number;
  importeExonerado: number;
  importeGravado15: number;
  isv15: number;
  importeGravado18: number;
  isv18: number;
  total: number;
};

export function desgloseVacio(): DesgloseFiscal {
  return {
    importeExento: 0,
    importeExonerado: 0,
    importeGravado15: 0,
    isv15: 0,
    importeGravado18: 0,
    isv18: 0,
    total: 0,
  };
}

/**
 * §7.1 (normativo). Una línea sin clasificación usa `clasificacionPorOmision` (FIS-CAT-04).
 * Si se indica `totalTransaccion` y difiere de la suma (ajustes al pie), la diferencia se carga a
 * exento (FIS-ISV-03).
 */
export function desgloseIsv(
  lineas: LineaFiscal[],
  opciones: { clasificacionPorOmision?: ClasificacionIsv; totalTransaccion?: number } = {}
): DesgloseFiscal {
  const porOmision = opciones.clasificacionPorOmision ?? "EXENTO";
  const d = desgloseVacio();

  for (const linea of lineas) {
    const clasificacion = linea.clasificacionFiscal ?? porOmision;
    const tasa = TASA_ISV[clasificacion];
    const monto = r2(linea.monto);
    d.total = r2(d.total + monto);

    if (tasa === 0) {
      if (clasificacion === "EXONERADO") d.importeExonerado = r2(d.importeExonerado + monto);
      else d.importeExento = r2(d.importeExento + monto);
      continue;
    }

    let base: number;
    let isv: number;
    if (linea.isvIncluido) {
      base = r2(monto / (1 + tasa));
      isv = r2(monto - base); // FIS-ISV-01: por diferencia
    } else {
      base = monto;
      isv = r2(base * tasa);
      d.total = r2(d.total + isv);
    }

    if (tasa === 0.18) {
      d.importeGravado18 = r2(d.importeGravado18 + base);
      d.isv18 = r2(d.isv18 + isv);
    } else {
      d.importeGravado15 = r2(d.importeGravado15 + base);
      d.isv15 = r2(d.isv15 + isv);
    }
  }

  if (opciones.totalTransaccion !== undefined) {
    const ajuste = r2(opciones.totalTransaccion - d.total);
    if (ajuste !== 0) {
      d.importeExento = r2(d.importeExento + ajuste);
      d.total = r2(opciones.totalTransaccion);
    }
  }

  return d;
}

/** FIS-ISV-02: la suma del desglose debe igualar el total al centavo. */
export function sumaDesglose(d: DesgloseFiscal): number {
  return r2(
    d.importeExento + d.importeExonerado + d.importeGravado15 + d.isv15 + d.importeGravado18 + d.isv18
  );
}

export function desgloseCuadra(d: DesgloseFiscal): boolean {
  return sumaDesglose(d) === r2(d.total);
}

/** FIS-ISV-05: los siete renglones del pie fiscal, en orden, aunque vayan en cero. */
export const PIE_FISCAL: ReadonlyArray<{ clave: keyof DesgloseFiscal; etiqueta: string }> = [
  { clave: "importeExento", etiqueta: "Importe exento" },
  { clave: "importeExonerado", etiqueta: "Importe exonerado" },
  { clave: "importeGravado15", etiqueta: "Importe gravado 15 %" },
  { clave: "isv15", etiqueta: "ISV 15 %" },
  { clave: "importeGravado18", etiqueta: "Importe gravado 18 %" },
  { clave: "isv18", etiqueta: "ISV 18 %" },
  { clave: "total", etiqueta: "Total" },
];

// ─── Notas de crédito / débito (§9) ─────────────────────────────────────────────

export type TipoNota = "nota_credito" | "nota_debito";

export function esNota(tipo: string): tipo is TipoNota {
  return tipo === "nota_credito" || tipo === "nota_debito";
}

/** FIS-NOT-04 / FIS-LIB-05: el signo se aplica solo al sumar el libro. */
export function signoEnLibro(tipo: TipoDocumento): 1 | -1 {
  return tipo === "nota_credito" ? -1 : 1;
}

/** FIS-NOT-06: saldo acreditable = total + Σ débitos vigentes − Σ créditos vigentes. */
export function saldoAcreditable(
  totalOrigen: number,
  notas: ReadonlyArray<{ tipoDocumento: string; total: number; estado: string }>
): number {
  let saldo = totalOrigen;
  for (const nota of notas) {
    if (nota.estado === "anulado") continue;
    if (nota.tipoDocumento === "nota_debito") saldo += nota.total;
    if (nota.tipoDocumento === "nota_credito") saldo -= nota.total;
  }
  return r2(saldo);
}

/**
 * FIS-NOT-04/05/06: valida el monto de una nota contra el documento de origen. Devuelve el error
 * o `null`. Debe llamarse dentro de la transacción, con el CAI ya bloqueado (FIS-NOT-07).
 */
export function validarNota(params: {
  tipo: TipoNota;
  monto: number;
  origen: { tipoDocumento: string; estado: string; total: number };
  notasDelOrigen: ReadonlyArray<{ tipoDocumento: string; total: number; estado: string }>;
}): string | null {
  const { tipo, monto, origen, notasDelOrigen } = params;
  if (esNota(origen.tipoDocumento)) return "No se puede emitir una nota sobre otra nota.";
  if (origen.estado === "anulado") return "No se puede emitir una nota sobre un documento anulado.";
  if (!Number.isFinite(monto) || r2(monto) <= 0) return "El monto de la nota debe ser mayor que cero.";
  if (tipo === "nota_credito") {
    const saldo = saldoAcreditable(origen.total, notasDelOrigen);
    if (r2(monto) > saldo) {
      return `El monto excede el saldo acreditable del documento (${saldo.toFixed(2)}).`;
    }
  }
  return null;
}

/** FIS-NOT-12 (normativo): prorrateo del monto de la nota según el desglose del original. */
export function desgloseNota(origen: DesgloseFiscal, montoNota: number): DesgloseFiscal {
  const monto = r2(montoNota);
  if (origen.total <= 0) {
    return { ...desgloseVacio(), importeExento: monto, total: monto };
  }

  const aportes = [
    origen.importeExento,
    origen.importeExonerado,
    r2(origen.importeGravado15 + origen.isv15),
    r2(origen.importeGravado18 + origen.isv18),
  ];
  let mayor = 0;
  for (let i = 1; i < aportes.length; i++) if (aportes[i] > aportes[mayor]) mayor = i;

  const ratio = monto / origen.total;
  const partes = aportes.map((a, i) => (i === mayor ? 0 : r2(a * ratio)));
  partes[mayor] = r2(monto - partes.reduce((acc, p) => acc + p, 0));

  const base15 = r2(partes[2] / 1.15);
  const base18 = r2(partes[3] / 1.18);
  return {
    importeExento: partes[0],
    importeExonerado: partes[1],
    importeGravado15: base15,
    isv15: r2(partes[2] - base15),
    importeGravado18: base18,
    isv18: r2(partes[3] - base18),
    total: monto,
  };
}

// ─── Anulación (§8) ─────────────────────────────────────────────────────────────

/** FIS-ANU-03: anulable solo mientras no termine el mes calendario (de negocio) de la emisión. */
export function dentroDePlazoDeAnulacion(emitidoEn: Date, hoy: string = fechaNegocio()): boolean {
  return fechaNegocio(emitidoEn).slice(0, 7) === hoy.slice(0, 7);
}

export const MOTIVO_MIN = 4;
export const MOTIVO_MAX = 250;

/** FIS-ANU-02 / FIS-NOT-03: motivo obligatorio de 4 a 250 caracteres. */
export function validarMotivo(motivo: string | null | undefined): string | null {
  const texto = (motivo ?? "").trim();
  if (texto.length < MOTIVO_MIN || texto.length > MOTIVO_MAX) {
    return `El motivo es obligatorio (${MOTIVO_MIN} a ${MOTIVO_MAX} caracteres).`;
  }
  return null;
}

// ─── Libros (§10) ───────────────────────────────────────────────────────────────

export type HuecoCorrelativo = { desde: number; hasta: number; cantidad: number };

/** FIS-LIB-07: rangos faltantes entre el menor y el mayor correlativo del período (un CAI). */
export function detectarHuecos(correlativos: ReadonlyArray<number>): HuecoCorrelativo[] {
  const ordenados = Array.from(new Set(correlativos)).sort((a, b) => a - b);
  const huecos: HuecoCorrelativo[] = [];
  for (let i = 1; i < ordenados.length; i++) {
    const anterior = ordenados[i - 1];
    const actual = ordenados[i];
    if (actual - anterior > 1) {
      huecos.push({ desde: anterior + 1, hasta: actual - 1, cantidad: actual - anterior - 1 });
    }
  }
  return huecos;
}
