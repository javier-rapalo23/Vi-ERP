import { z } from "zod";
import { esFechaValida } from "../../core/fiscal/businessDate";
import { ESTADOS_CAI, MODOS_CAI, TIPOS_DOCUMENTO_CON_CAI } from "../../core/fiscal/cai";
import { CORRELATIVO_MAXIMO } from "../../core/fiscal/fiscal";
import { createSaleSchema } from "./ventaValidator";

const codigoCai = z.string().trim().min(4, "El CAI tiene al menos 4 caracteres").max(50, "El CAI tiene a lo sumo 50 caracteres");
const segmento = (digitos: number, nombre: string) =>
  z.string().trim().regex(new RegExp(`^\\d{${digitos}}$`), `${nombre}: exactamente ${digitos} dígitos`);
const rango = z.number().int().min(1).max(CORRELATIVO_MAXIMO);
const fecha = z.string().trim().refine(esFechaValida, "Fecha real con formato AAAA-MM-DD");

/** §4.1: datos mínimos del CAI. El orden del rango lo revisa `validarDatosCai`. */
export const crearCaiSchema = z.object({
  tipoDocumento: z.enum(TIPOS_DOCUMENTO_CON_CAI),
  codigo: codigoCai,
  codigoEstablecimiento: segmento(3, "Establecimiento"),
  codigoPuntoEmision: segmento(3, "Punto de emisión"),
  codigoTipoDocumento: segmento(2, "Tipo de documento"),
  rangoDesde: rango,
  rangoHasta: rango,
  fechaLimite: fecha,
  modo: z.enum(MODOS_CAI).default("SISTEMA"),
  alertaPorcentaje: z.number().int().min(1).max(100).default(80),
  alertaDiasPrevios: z.number().int().min(0).max(365).default(30),
  notas: z.string().trim().max(500).nullish(),
});

/** El tipo de documento no cambia: para otro tipo se da de alta otro CAI. */
export const actualizarCaiSchema = z
  .object({
    codigo: codigoCai,
    codigoEstablecimiento: segmento(3, "Establecimiento"),
    codigoPuntoEmision: segmento(3, "Punto de emisión"),
    codigoTipoDocumento: segmento(2, "Tipo de documento"),
    rangoDesde: rango,
    rangoHasta: rango,
    fechaLimite: fecha,
    modo: z.enum(MODOS_CAI),
    estado: z.enum(ESTADOS_CAI),
    alertaPorcentaje: z.number().int().min(1).max(100),
    alertaDiasPrevios: z.number().int().min(0).max(365),
    notas: z.string().trim().max(500).nullable(),
  })
  .partial()
  .strict()
  .refine((d) => Object.keys(d).length > 0, "No hay cambios");

export const tipoDocumentoSchema = z.enum(TIPOS_DOCUMENTO_CON_CAI);

/** La vista previa recibe lo mismo que el registro de la venta (FIS-SNP-05). */
export const vistaPreviaVentaSchema = createSaleSchema;
