import { Request, Response } from "express";
import { ZodError } from "zod";
import logger from "../../config/logger";
import { fechaNegocio } from "../../core/fiscal/businessDate";
import { TIPO_DOCUMENTO_POR_ORIGEN } from "../../core/fiscal/fiscal";
import { construirSnapshotVenta } from "../../core/fiscal/snapshot";
import { prisma } from "../../infrastructure/database/client";
import { prepararDocumentoVenta } from "../../infrastructure/database/repositories/VentaRepository";
import {
  actualizarCai,
  crearCai,
  eliminarCai,
  estadoCaiActivo,
  listarCais,
  obtenerCai,
} from "../../infrastructure/fiscal/caiService";
import { vistaPreviaNumeracion } from "../../infrastructure/fiscal/emisionFiscal";
import { FiscalError } from "../../infrastructure/fiscal/fiscalConfig";
import { userHasPermission } from "../../infrastructure/middlewares/permissionMiddleware";
import {
  actualizarCaiSchema,
  crearCaiSchema,
  tipoDocumentoSchema,
  vistaPreviaVentaSchema,
} from "../validators/fiscalValidator";

function usuarioId(req: Request) {
  return Number(req.user?.id) || null;
}

function idDeRuta(req: Request) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw new FiscalError("ID de CAI inválido.", 400, "ID_INVALIDO");
  return id;
}

function responderError(res: Response, error: unknown, contexto: string) {
  if (error instanceof ZodError) {
    return res.status(400).json({
      error: error.errors.map((e) => (e.path.length ? `${e.path.join(".")}: ${e.message}` : e.message)).join("; "),
      code: "DATOS_INVALIDOS",
      details: error.errors,
    });
  }
  if (error instanceof FiscalError) {
    return res.status(error.status).json({ error: error.message, code: error.code });
  }
  logger.error(contexto, error);
  return res.status(500).json({ error: "Error interno" });
}

export const getCais = async (req: Request, res: Response) => {
  try {
    const tipo = typeof req.query.tipo === "string" ? tipoDocumentoSchema.parse(req.query.tipo) : undefined;
    res.json(await listarCais(tipo));
  } catch (error) {
    responderError(res, error, "Error al listar CAI");
  }
};

export const getCai = async (req: Request, res: Response) => {
  try {
    res.json(await obtenerCai(idDeRuta(req)));
  } catch (error) {
    responderError(res, error, "Error al obtener CAI");
  }
};

/** Estado del CAI activo de un tipo (por omisión, factura): para el punto de venta y la configuración. */
export const getEstadoCai = async (req: Request, res: Response) => {
  try {
    const tipo = tipoDocumentoSchema.parse(typeof req.query.tipo === "string" ? req.query.tipo : "factura");
    res.json(await estadoCaiActivo(tipo));
  } catch (error) {
    responderError(res, error, "Error al obtener el estado del CAI");
  }
};

export const postCai = async (req: Request, res: Response) => {
  try {
    const datos = crearCaiSchema.parse(req.body);
    res.status(201).json(await crearCai(datos, usuarioId(req)));
  } catch (error) {
    responderError(res, error, "Error al crear CAI");
  }
};

export const patchCai = async (req: Request, res: Response) => {
  try {
    const id = idDeRuta(req);
    const cambios = actualizarCaiSchema.parse(req.body);
    res.json(await actualizarCai(id, cambios, usuarioId(req)));
  } catch (error) {
    responderError(res, error, "Error al actualizar CAI");
  }
};

export const deleteCai = async (req: Request, res: Response) => {
  try {
    await eliminarCai(idDeRuta(req), usuarioId(req));
    res.status(204).end();
  } catch (error) {
    responderError(res, error, "Error al eliminar CAI");
  }
};

/**
 * Vista previa del documento de una venta (§6.5): arma el snapshot con la misma función que la
 * emisión (FIS-SNP-05), con el número **próximo** (FIS-PRV-02), sin bloquear ni consumir números
 * (FIS-PRV-01). Si no se va a poder emitir, lo dice antes de guardar (FIS-PRV-03).
 */
export const postVistaPreviaVenta = async (req: Request, res: Response) => {
  try {
    const venta = vistaPreviaVentaSchema.parse(req.body);
    const hoy = fechaNegocio();
    const [datos, numeracion, puedeEmitirUsuario] = await Promise.all([
      prepararDocumentoVenta(venta, { saleId: null, instante: new Date(), hoy }),
      vistaPreviaNumeracion(prisma, {
        tipoDocumento: TIPO_DOCUMENTO_POR_ORIGEN.venta,
        hoy,
        numeroTalonario: venta.numeroTalonario ?? null,
      }),
      userHasPermission(req.user, "fiscal", "emitir"),
    ]);

    const motivoNoEmision = !puedeEmitirUsuario
      ? "No tiene el permiso fiscal.emitir."
      : numeracion.motivoNoEmision;
    const { snapshot } = construirSnapshotVenta(datos, numeracion.numeracion);

    res.json({
      puedeEmitir: puedeEmitirUsuario && numeracion.puedeEmitir,
      motivoNoEmision,
      modo: numeracion.modo,
      proximoNumero: numeracion.numeracion?.numeroFiscal ?? null,
      snapshot,
    });
  } catch (error) {
    responderError(res, error, "Error en la vista previa fiscal");
  }
};
