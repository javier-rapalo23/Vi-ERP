import { Request, Response } from "express";
import { prisma } from "../../infrastructure/database/client";
import logger from "../../config/logger";
import { logCriticalAction } from "../../infrastructure/services/audit.service";
import {
  CLAVES_CAI_OBSOLETAS,
  FiscalError,
  validarValorFiscal,
} from "../../infrastructure/fiscal/fiscalConfig";

export const getSettings = async (req: Request, res: Response) => {
  try {
    const settings = await prisma.setting.findMany({
      where: { isActive: true },
      orderBy: [{ group: "asc" }, { key: "asc" }],
    });
    res.json(settings);
  } catch (error) {
    logger.error("Error fetching settings:", error);
    res.status(500).json({ error: "Error al obtener la configuración" });
  }
};

export const getSettingByKey = async (req: Request, res: Response) => {
  try {
    const { key } = req.params;
    const setting = await prisma.setting.findUnique({ where: { key } });
    if (!setting) return res.status(404).json({ error: "Configuración no encontrada" });
    res.json(setting);
  } catch (error) {
    logger.error("Error fetching setting:", error);
    res.status(500).json({ error: "Error al obtener configuración" });
  }
};

type SettingUpdateInput = { key: string; value: string };

/**
 * Aplica cambios de configuración en una sola transacción. Valida las claves fiscales que siguen
 * en `Setting` (empresa, impuesto, formato). Las claves del CAI quedaron obsoletas en la fase 1:
 * el CAI se administra en `/api/fiscal/cais`, con sus reglas (§4.2) y su bitácora.
 */
async function aplicarCambiosConfiguracion(updates: SettingUpdateInput[]) {
  return prisma.$transaction(async (tx) => {
    const keys = Array.from(new Set(updates.map((u) => u.key)));
    const existing = await tx.setting.findMany({ where: { key: { in: keys } } });
    const existingByKey = new Map(existing.map((s) => [s.key, s]));

    const faltantes = keys.filter((key) => !existingByKey.has(key));
    if (faltantes.length > 0) {
      throw new FiscalError(`Claves de configuración inexistentes: ${faltantes.join(", ")}`, 404, "SETTING_NOT_FOUND");
    }

    const cambios = updates
      .map((u) => ({ key: u.key, value: String(u.value ?? "").trim() }))
      .filter((u) => existingByKey.get(u.key)!.value.trim() !== u.value);

    for (const cambio of cambios) {
      if ((CLAVES_CAI_OBSOLETAS as readonly string[]).includes(cambio.key)) {
        throw new FiscalError(
          "Los datos del CAI se administran en Mantenimientos › CAI, no en la configuración general.",
          409,
          "CLAVE_CAI_OBSOLETA"
        );
      }
      const error = validarValorFiscal(cambio.key, cambio.value);
      if (error) throw new FiscalError(`${existingByKey.get(cambio.key)!.name}: ${error}`, 400, "VALOR_INVALIDO");
    }

    for (const cambio of cambios) {
      await tx.setting.update({ where: { key: cambio.key }, data: { value: cambio.value } });
    }

    const results = await tx.setting.findMany({ where: { key: { in: keys } } });

    return {
      results,
      cambios: cambios.map((c) => ({
        key: c.key,
        before: existingByKey.get(c.key)!.value.trim(),
        after: c.value,
        id: existingByKey.get(c.key)!.id,
      })),
    };
  });
}

async function guardarConfiguracion(req: Request, updates: SettingUpdateInput[]) {
  const { results, cambios } = await aplicarCambiosConfiguracion(updates);

  for (const cambio of cambios) {
    await logCriticalAction(req, {
      module: "configuracion",
      action: "editar",
      entity: "Setting",
      entityId: cambio.id,
      oldValues: { key: cambio.key, value: cambio.before },
      newValues: { key: cambio.key, value: cambio.after },
      metadata: { mode: updates.length === 1 ? "single-key" : "bulk" },
    });
  }

  return results;
}

function responderError(res: Response, error: any, mensaje: string) {
  if (error instanceof FiscalError) {
    return res.status(error.status).json({ error: error.message, code: error.code });
  }
  logger.error(mensaje, error);
  return res.status(500).json({ error: mensaje });
}

export const updateSettings = async (req: Request, res: Response) => {
  try {
    // Body: array de { key, value }
    const updates: SettingUpdateInput[] = req.body;

    if (!Array.isArray(updates) || updates.length === 0) {
      return res.status(400).json({ error: "Se requiere un arreglo de actualizaciones" });
    }

    res.json(await guardarConfiguracion(req, updates));
  } catch (error: any) {
    responderError(res, error, "Error al guardar la configuración");
  }
};

export const updateSettingByKey = async (req: Request, res: Response) => {
  try {
    const { key } = req.params;
    const { value } = req.body ?? {};

    if (value === undefined || value === null) {
      return res.status(400).json({ error: "El campo value es requerido" });
    }

    const [setting] = await guardarConfiguracion(req, [{ key, value: String(value) }]);
    res.json(setting);
  } catch (error: any) {
    responderError(res, error, "Error al actualizar configuración");
  }
};
