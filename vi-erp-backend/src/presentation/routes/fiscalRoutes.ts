import { Router } from "express";
import {
  deleteCai,
  getCai,
  getCais,
  getEstadoCai,
  patchCai,
  postCai,
  postVistaPreviaVenta,
} from "../controllers/FiscalController";
import { authMiddleware } from "../../infrastructure/middlewares/authMiddleware";
import { requirePermission } from "../../infrastructure/middlewares/permissionMiddleware";

const router = Router();
router.use(authMiddleware);

// CAI (§4). Se administran como parte de la configuración.
router.get("/cais/estado", requirePermission("ventas", "ver"), getEstadoCai);
router.get("/cais", requirePermission("configuracion", "ver"), getCais);
router.get("/cais/:id", requirePermission("configuracion", "ver"), getCai);
router.post("/cais", requirePermission("configuracion", "editar"), postCai);
router.patch("/cais/:id", requirePermission("configuracion", "editar"), patchCai);
router.delete("/cais/:id", requirePermission("configuracion", "editar"), deleteCai);

// Vista previa de emisión (§6.5): no bloquea ni consume números.
router.post("/documentos/vista-previa", requirePermission("ventas", "crear"), postVistaPreviaVenta);

export default router;
