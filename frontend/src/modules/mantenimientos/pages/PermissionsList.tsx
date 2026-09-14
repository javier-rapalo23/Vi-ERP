import { usePermissions, useDeletePermission } from "../services/permissions.api";
import Loading from "@/shared/components/Loading";
import BackButton from "@/shared/components/BackButton";
import { toast } from "sonner";
import { KeyRound, Pencil, Trash2, TriangleAlert } from "lucide-react";
import PageHeader from "@/shared/components/ui/PageHeader";
import Button from "@/shared/components/ui/Button";
import LinkButton from "@/shared/components/ui/LinkButton";
import EmptyState from "@/shared/components/ui/EmptyState";
import { Table, THead, TBody, Tr, Th, Td } from "@/shared/components/ui/Table";

type Permission = { id: number; name: string; description?: string };

export default function PermissionsList() {
  const { data, isLoading, error } = usePermissions();
  const deleteMutation = useDeletePermission();

  const handleDelete = async (id: number, name: string) => {
    if (!confirm(`¿Estás seguro de eliminar el permiso "${name}"?`)) {
      return;
    }

    try {
      await deleteMutation.mutateAsync(id);
      toast.success("Permiso eliminado exitosamente");
    } catch (error: any) {
      toast.error(error?.response?.data?.error ?? "Error al eliminar permiso");
    }
  };

  if (isLoading) return <Loading />;
  if (error) {
    return (
      <EmptyState
        icon={<TriangleAlert className="h-5 w-5" strokeWidth={2} />}
        title="No se pudieron cargar los permisos"
        description="La consulta al servidor falló. Revisa la conexión e intenta de nuevo."
      />
    );
  }

  const permissions: Permission[] = data ?? [];

  return (
    <div className="space-y-8">
      <div>
        <BackButton to="/mantenimientos" />
        <PageHeader
          eyebrow="Mantenimientos"
          title="Permisos"
          description={`${permissions.length} permiso${permissions.length === 1 ? "" : "s"} definido${permissions.length === 1 ? "" : "s"}.`}
          action={
            <LinkButton
              to="/mantenimientos/permisos/nuevo"
              variant="primary"
              icon={<KeyRound className="h-4 w-4" strokeWidth={2} />}
            >
              Nuevo permiso
            </LinkButton>
          }
        />
      </div>

      {permissions.length === 0 ? (
        <EmptyState
          icon={<KeyRound className="h-5 w-5" strokeWidth={2} />}
          title="Todavía no hay permisos"
          description="Los permisos son las acciones que un rol puede autorizar. Crea el primero para empezar."
          action={
            <LinkButton to="/mantenimientos/permisos/nuevo" variant="primary">
              Nuevo permiso
            </LinkButton>
          }
        />
      ) : (
        <>
          {/* Tarjetas — móvil */}
          <div className="stagger space-y-3 sm:hidden">
            {permissions.map((permission) => (
              <article
                key={permission.id}
                className="rounded-xl border border-line bg-surface px-4 py-3.5"
              >
                <p className="font-mono text-[13px] font-medium text-ink">{permission.name}</p>
                {permission.description && (
                  <p className="mt-1 text-[13px] leading-relaxed text-muted">
                    {permission.description}
                  </p>
                )}
                <div className="mt-3 flex gap-2 border-t border-line pt-3">
                  <LinkButton
                    to={`/mantenimientos/permisos/${permission.id}/editar`}
                    size="sm"
                    className="flex-1"
                    icon={<Pencil className="h-3.5 w-3.5" strokeWidth={2} />}
                  >
                    Editar
                  </LinkButton>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => handleDelete(permission.id, permission.name)}
                    disabled={deleteMutation.isPending}
                    icon={<Trash2 className="h-3.5 w-3.5" strokeWidth={2} />}
                  >
                    Eliminar
                  </Button>
                </div>
              </article>
            ))}
          </div>

          {/* Tabla — escritorio */}
          <div className="hidden sm:block">
            <Table>
              <THead>
                <Tr>
                  <Th>Nombre</Th>
                  <Th>Descripción</Th>
                  <Th align="right">Acciones</Th>
                </Tr>
              </THead>
              <TBody>
                {permissions.map((permission) => (
                  <Tr key={permission.id} interactive>
                    <Td strong className="font-mono text-[13px]">
                      {permission.name}
                    </Td>
                    <Td muted>{permission.description || "—"}</Td>
                    <Td align="right">
                      <div className="flex justify-end gap-1">
                        <LinkButton
                          to={`/mantenimientos/permisos/${permission.id}/editar`}
                          size="sm"
                          variant="ghost"
                          icon={<Pencil className="h-3.5 w-3.5" strokeWidth={2} />}
                        >
                          Editar
                        </LinkButton>
                        <Button
                          size="sm"
                          variant="quiet"
                          onClick={() => handleDelete(permission.id, permission.name)}
                          disabled={deleteMutation.isPending}
                          className="hover:text-pale-red-fg"
                          icon={<Trash2 className="h-3.5 w-3.5" strokeWidth={2} />}
                        >
                          Eliminar
                        </Button>
                      </div>
                    </Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
          </div>
        </>
      )}
    </div>
  );
}
