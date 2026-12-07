/**
 * Administración de CAI (estándar fiscal §4.2). Cada operación corre en una transacción que bloquea
 * las filas que toca, en cola con las emisiones (que bloquean la fila del CAI activo).
 */

import { FiscalCai, Prisma } from "@prisma/client";
import { prisma } from "../database/client";
import { columnaDeFecha, fechaDeColumna, fechaNegocio } from "../../core/fiscal/businessDate";
import {
  camposNumeracionCambiados,
  contadorInicial,
  validarDatosCai,
  type TipoDocumentoConCai,
} from "../../core/fiscal/cai";
import { ETIQUETA_TIPO_DOCUMENTO } from "../../core/fiscal/fiscal";
import { FiscalError } from "./fiscalConfig";
import { describirCai, registrarBitacoraFiscal } from "./emisionFiscal";

type Tx = Prisma.TransactionClient;

export type DatosAltaCai = {
  tipoDocumento: TipoDocumentoConCai;
  codigo: string;
  codigoEstablecimiento: string;
  codigoPuntoEmision: string;
  codigoTipoDocumento: string;
  rangoDesde: number;
  rangoHasta: number;
  fechaLimite: string;
  modo: "SISTEMA" | "TALONARIO";
  alertaPorcentaje: number;
  alertaDiasPrevios: number;
  notas?: string | null;
};

export type DatosCambioCai = Partial<Omit<DatosAltaCai, "tipoDocumento">> & { estado?: "activo" | "inactivo" };

const OPCIONES = { maxWait: 10_000, timeout: 20_000 } as const;

async function bloquearCai(tx: Tx, id: number): Promise<FiscalCai> {
  const filas = await tx.$queryRaw<Array<{ id: number }>>`SELECT "id" FROM "FiscalCai" WHERE "id" = ${id} FOR UPDATE`;
  if (filas.length === 0) throw new FiscalError("CAI no encontrado.", 404, "CAI_NO_ENCONTRADO");
  return tx.fiscalCai.findUniqueOrThrow({ where: { id } });
}

/** Bloquea los CAI activos del tipo (en la práctica, uno) y los devuelve. */
async function bloquearActivosDelTipo(tx: Tx, tipoDocumento: string, exceptoId?: number) {
  const filas = await tx.$queryRaw<Array<{ id: number }>>`
    SELECT "id" FROM "FiscalCai" WHERE "tipoDocumento" = ${tipoDocumento} AND "estado" = 'activo' FOR UPDATE
  `;
  return filas.map((f) => f.id).filter((id) => id !== exceptoId);
}

function contarDocumentos(tx: Tx, caiId: number) {
  return tx.fiscalDocument.count({ where: { caiId } });
}

/**
 * Un CAI "ya se usó" si tiene documentos o si su contador avanzó: el CAI migrado de la
 * configuración puede traer números usados por facturas anteriores sin documento (decisión D-3).
 * Tratarlo como usado evita reiniciar su contador o borrarlo y repetir números ya impresos.
 */
function yaSeUso(cai: Pick<FiscalCai, "ultimoCorrelativo" | "rangoDesde">, documentos: number) {
  return documentos > 0 || cai.ultimoCorrelativo >= cai.rangoDesde;
}

function descripcionDeUso(cai: Pick<FiscalCai, "ultimoCorrelativo" | "rangoDesde">, documentos: number) {
  return documentos > 0
    ? `${documentos} documento(s) emitido(s)`
    : `números usados hasta el ${cai.ultimoCorrelativo}`;
}

function errorDeCodigoRepetido(error: unknown): FiscalError | null {
  const e = error as { code?: string; meta?: { target?: unknown } };
  if (e?.code !== "P2002") return null;
  const target = Array.isArray(e.meta?.target) ? e.meta!.target.join(",") : String(e.meta?.target ?? "");
  if (target.includes("codigo")) return new FiscalError("Ya existe un CAI con ese código.", 409, "CAI_REPETIDO");
  // Índice parcial FiscalCai_activo_por_tipo (FIS-CAI-01): otra operación activó uno al mismo tiempo.
  return new FiscalError("Ya hay otro CAI activo para ese tipo de documento.", 409, "CAI_ACTIVO_DUPLICADO");
}

function validar(datos: Parameters<typeof validarDatosCai>[0]) {
  const errores = validarDatosCai(datos);
  if (errores.length > 0) throw new FiscalError(errores.join(" "), 400, "CAI_INVALIDO");
}

export async function listarCais(tipoDocumento?: string) {
  const cais = await prisma.fiscalCai.findMany({
    where: tipoDocumento ? { tipoDocumento } : undefined,
    orderBy: [{ estado: "asc" }, { createdAt: "desc" }],
    include: { _count: { select: { documentos: true } } },
  });
  const hoy = fechaNegocio();
  return cais.map(({ _count, ...cai }) => describirCai(cai, hoy, _count.documentos));
}

export async function obtenerCai(id: number) {
  const cai = await prisma.fiscalCai.findUnique({
    where: { id },
    include: { _count: { select: { documentos: true } } },
  });
  if (!cai) throw new FiscalError("CAI no encontrado.", 404, "CAI_NO_ENCONTRADO");
  const { _count, ...datos } = cai;
  return describirCai(datos, fechaNegocio(), _count.documentos);
}

/** Estado del CAI activo de un tipo, para el punto de venta y la configuración (§10.3). */
export async function estadoCaiActivo(tipoDocumento: TipoDocumentoConCai) {
  const cai = await prisma.fiscalCai.findFirst({ where: { tipoDocumento, estado: "activo" } });
  if (!cai) {
    return {
      configurado: false,
      puedeEmitir: false,
      motivoNoEmision: `No hay un CAI activo para ${ETIQUETA_TIPO_DOCUMENTO[tipoDocumento].toLowerCase()}.`,
    };
  }
  return { configurado: true, ...describirCai(cai, fechaNegocio()) };
}

/**
 * Alta de CAI. FIS-CAI-02: desactiva el activo del mismo tipo en la misma transacción.
 * FIS-CAI-03: si ya hay un CAI de ese tipo sin documentos, se corrige ese en vez de duplicarlo.
 */
export async function crearCai(datos: DatosAltaCai, usuarioId: number | null) {
  validar(datos);
  try {
    return await prisma.$transaction(async (tx) => {
      const activos = await bloquearActivosDelTipo(tx, datos.tipoDocumento);

      const candidatos = await tx.fiscalCai.findMany({
        where: { tipoDocumento: datos.tipoDocumento, documentos: { none: {} } },
        select: { codigo: true, estado: true, ultimoCorrelativo: true, rangoDesde: true },
      });
      const sinDocumentos = candidatos.find((c) => !yaSeUso(c, 0));
      if (sinDocumentos) {
        throw new FiscalError(
          `El CAI ${sinDocumentos.codigo} (${sinDocumentos.estado}) de este tipo todavía no tiene documentos: ` +
            "corríjalo o elimínelo en vez de cargar otro.",
          409,
          "CAI_SIN_DOCUMENTOS"
        );
      }

      if (activos.length > 0) {
        await tx.fiscalCai.updateMany({ where: { id: { in: activos } }, data: { estado: "inactivo" } });
      }

      const cai = await tx.fiscalCai.create({
        data: {
          tipoDocumento: datos.tipoDocumento,
          codigo: datos.codigo.trim(),
          codigoEstablecimiento: datos.codigoEstablecimiento,
          codigoPuntoEmision: datos.codigoPuntoEmision,
          codigoTipoDocumento: datos.codigoTipoDocumento,
          rangoDesde: datos.rangoDesde,
          rangoHasta: datos.rangoHasta,
          fechaLimite: columnaDeFecha(datos.fechaLimite),
          modo: datos.modo,
          estado: "activo",
          ultimoCorrelativo: contadorInicial(datos.rangoDesde),
          alertaPorcentaje: datos.alertaPorcentaje,
          alertaDiasPrevios: datos.alertaDiasPrevios,
          notas: datos.notas?.trim() || null,
          creadoPor: usuarioId,
        },
      });

      // FIS-CAI-10
      await registrarBitacoraFiscal(tx, {
        accion: "cai_alta",
        caiId: cai.id,
        usuarioId,
        detalle: { datos, desactivados: activos },
      });

      return describirCai(cai, fechaNegocio(), 0);
    }, OPCIONES);
  } catch (error) {
    throw errorDeCodigoRepetido(error) ?? error;
  }
}

/**
 * Cambio de CAI. FIS-CAI-04: con documentos, la numeración no cambia (sí estado, modo, fecha
 * límite, umbrales y notas). FIS-CAI-05: corregir la numeración de uno sin documentos reinicia el
 * contador. FIS-CAI-02: activarlo desactiva el activo del mismo tipo.
 */
export async function actualizarCai(id: number, cambios: DatosCambioCai, usuarioId: number | null) {
  try {
    return await prisma.$transaction(async (tx) => {
      const actual = await bloquearCai(tx, id);
      const documentos = await contarDocumentos(tx, id);

      const numeracionCambiada = camposNumeracionCambiados(actual, cambios);
      if (numeracionCambiada.length > 0 && yaSeUso(actual, documentos)) {
        throw new FiscalError(
          `El CAI ya tiene ${descripcionDeUso(actual, documentos)}: su código, establecimiento, punto, tipo y rango ` +
            "no se pueden cambiar. Para una autorización nueva, dé de alta otro CAI.",
          409,
          "CAI_CON_DOCUMENTOS"
        );
      }

      const final = {
        codigo: (cambios.codigo ?? actual.codigo).trim(),
        codigoEstablecimiento: cambios.codigoEstablecimiento ?? actual.codigoEstablecimiento,
        codigoPuntoEmision: cambios.codigoPuntoEmision ?? actual.codigoPuntoEmision,
        codigoTipoDocumento: cambios.codigoTipoDocumento ?? actual.codigoTipoDocumento,
        rangoDesde: cambios.rangoDesde ?? actual.rangoDesde,
        rangoHasta: cambios.rangoHasta ?? actual.rangoHasta,
        fechaLimite: cambios.fechaLimite ?? fechaDeColumna(actual.fechaLimite),
      };
      validar(final);

      const activando = cambios.estado === "activo" && actual.estado !== "activo";
      const desactivados = activando ? await bloquearActivosDelTipo(tx, actual.tipoDocumento, id) : [];
      if (desactivados.length > 0) {
        await tx.fiscalCai.updateMany({ where: { id: { in: desactivados } }, data: { estado: "inactivo" } });
      }

      const reiniciaContador = numeracionCambiada.length > 0;
      const actualizado = await tx.fiscalCai.update({
        where: { id },
        data: {
          ...final,
          fechaLimite: columnaDeFecha(final.fechaLimite),
          ...(cambios.modo !== undefined && { modo: cambios.modo }),
          ...(cambios.estado !== undefined && { estado: cambios.estado }),
          ...(cambios.alertaPorcentaje !== undefined && { alertaPorcentaje: cambios.alertaPorcentaje }),
          ...(cambios.alertaDiasPrevios !== undefined && { alertaDiasPrevios: cambios.alertaDiasPrevios }),
          ...(cambios.notas !== undefined && { notas: cambios.notas?.trim() || null }),
          ...(reiniciaContador && { ultimoCorrelativo: contadorInicial(final.rangoDesde) }),
        },
      });

      // FIS-CAI-10
      await registrarBitacoraFiscal(tx, {
        accion: "cai_cambio",
        caiId: id,
        usuarioId,
        detalle: {
          antes: describirCai(actual, fechaNegocio(), documentos),
          cambios,
          desactivados,
          contadorReiniciado: reiniciaContador
            ? { antes: actual.ultimoCorrelativo, despues: actualizado.ultimoCorrelativo }
            : null,
        },
      });

      return describirCai(actualizado, fechaNegocio(), documentos);
    }, OPCIONES);
  } catch (error) {
    throw errorDeCodigoRepetido(error) ?? error;
  }
}

/** FIS-CAI-06: un CAI con documentos es historial fiscal y no se borra (la FK también lo impide). */
export async function eliminarCai(id: number, usuarioId: number | null) {
  try {
    await prisma.$transaction(async (tx) => {
      const cai = await bloquearCai(tx, id);
      const documentos = await contarDocumentos(tx, id);
      if (yaSeUso(cai, documentos)) {
        throw new FiscalError(
          `El CAI tiene ${descripcionDeUso(cai, documentos)} y no se puede eliminar: desactívelo.`,
          409,
          "CAI_CON_DOCUMENTOS"
        );
      }
      await tx.fiscalCai.delete({ where: { id } });
      await registrarBitacoraFiscal(tx, {
        accion: "cai_baja",
        caiId: id,
        usuarioId,
        detalle: { cai: describirCai(cai, fechaNegocio(), 0) },
      });
    }, OPCIONES);
  } catch (error) {
    if ((error as { code?: string })?.code === "P2003") {
      throw new FiscalError("El CAI tiene documentos emitidos y no se puede eliminar: desactívelo.", 409, "CAI_CON_DOCUMENTOS");
    }
    throw error;
  }
}
