import { Request, Response, NextFunction } from "express";
import { prisma } from "../database/client";

const roleFallbackPermissions: Record<string, string[]> = {
  admin: ["*"],
  cajero: [
    "ventas.ver",
    "ventas.crear",
    "ventas.editar",
    "ventas.anular",
    // §12.2: emitir es de cajero/editor; anular y notas, solo admin.
    "fiscal.emitir",
    "cajas.ver",
    "cajas.crear",
    "cajas.editar",
    "clientes.ver",
    "clientes.crear",
    "clientes.editar",
    "productos.ver",
  ],
  contador: [
    "ventas.ver",
    "compras.ver",
    "compras.editar",
    "cajas.ver",
    "clientes.ver",
    "proveedores.ver",
  ],
  user: [
    "ventas.ver",
    "productos.ver",
    "clientes.ver",
  ],
};

function hasPermission(permissionNames: Set<string>, moduleKey: string, actionKey: string): boolean {
  if (permissionNames.has("*")) return true;

  const exact = `${moduleKey}.${actionKey}`;
  const wildcard = `${moduleKey}.*`;
  const all = `${moduleKey}.all`;

  return permissionNames.has(exact) || permissionNames.has(wildcard) || permissionNames.has(all);
}

export type PermissionAction = "ver" | "crear" | "editar" | "anular" | "emitir" | "nota";

/**
 * `true` si el usuario autenticado tiene el permiso. El rol `admin` los tiene todos (también los
 * fiscales, como indica el §12.2). Los permisos de la base se suman a los de respaldo por rol.
 */
export async function userHasPermission(
  authUser: { id?: number; role?: string } | undefined,
  moduleKey: string,
  actionKey: PermissionAction
): Promise<boolean> {
  if (!authUser?.id) return false;

  const roleName = String(authUser.role || "").toLowerCase();
  if (roleName === "admin") return true;

  const userWithPermissions = await prisma.user.findUnique({
    where: { id: authUser.id },
    include: {
      userRoles: {
        include: {
          role: {
            include: {
              rolePermissions: {
                include: {
                  permission: true,
                },
              },
            },
          },
        },
      },
    },
  });

  const dbPermissions =
    userWithPermissions?.userRoles.flatMap((ur) =>
      ur.role.rolePermissions.map((rp) => rp.permission.name.toLowerCase())
    ) || [];

  const fallbackPermissions = roleFallbackPermissions[roleName] || [];
  const permissionNames = new Set<string>([...dbPermissions, ...fallbackPermissions]);

  return hasPermission(permissionNames, moduleKey.toLowerCase(), actionKey.toLowerCase());
}

/** FIS-PER-01: el permiso se comprueba en el servidor y se responde 403. */
export function requirePermission(moduleKey: string, actionKey: PermissionAction) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authUser = req.user;

      if (!authUser?.id) {
        return res.status(401).json({ error: "No autorizado" });
      }

      if (!(await userHasPermission(authUser, moduleKey, actionKey))) {
        return res.status(403).json({
          error: `Sin permiso para ${actionKey} en ${moduleKey}`,
          requiredPermission: `${moduleKey}.${actionKey}`,
        });
      }

      next();
    } catch (error) {
      return res.status(500).json({ error: "Error validando permisos" });
    }
  };
}
