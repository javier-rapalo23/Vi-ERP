import { Router } from "express";
import {
  createSale,
  getSaleInvoice,
  getSalesHistory,
  getSalesTotalsByPeriod,
} from "../controllers/VentaController";
import { authMiddleware } from "../../infrastructure/middlewares/authMiddleware";
import { requirePermission } from "../../infrastructure/middlewares/permissionMiddleware";

const router = Router();
router.use(authMiddleware);

router.get("/totales-periodo", requirePermission("ventas", "ver"), getSalesTotalsByPeriod);
router.get("/", requirePermission("ventas", "ver"), getSalesHistory);
router.get("/:id/invoice", requirePermission("ventas", "ver"), getSaleInvoice);
// Registrar una venta emite su factura en la misma transacción: exige también `fiscal.emitir`
// (FIS-EMI-01). Mientras la decisión D-1 siga pendiente, sin ese permiso no se vende.
router.post("/", requirePermission("ventas", "crear"), requirePermission("fiscal", "emitir"), createSale);

export default router;
