import { useRoles, useDeleteRole } from "../services/roles.api";
import Loading from "@/shared/components/Loading";
import BackButton from "@/shared/components/BackButton";
import { toast } from "sonner";
import { ShieldPlus, Shield, Pencil, Trash2, TriangleAlert } from "lucide-react";
import PageHeader from "@/shared/components/ui/PageHeader";
import Button from "@/shared/components/ui/Button";
import LinkButton from "@/shared/components/ui/LinkButton";
import Badge from "@/shared/components/ui/Badge";
import EmptyState from "@/shared/components/ui/EmptyState";
import { Table, THead, TBody, Tr, Th, Td } from "@/shared/components/ui/Table";

export default function RolesList() {
  const { data, isLoading, error } = useRoles();
  const deleteMutation = useDeleteRole();

  const handleDelete = async (id: number, name: string) => {
    if (!confirm(`¿Estás seguro de eliminar el rol "${name}"?`)) {
      return;
    }

    try {
      await deleteMutation.mutateAsync(id);
      toast.success("Rol eliminado exitosamente");
    } catch (error: any) {
      toast.error(error?.response?.data?.error ?? "Error al eliminar rol");
    }
  };

  if (isLoading) return <Loading />;
  if (error) {
    return (
      <EmptyState
        icon={<TriangleAlert className="h-5 w-5" strokeWidth={2} />}
        title="No se pudieron cargar los roles"
        description="La consulta al servidor falló. Revisa la conexión e intenta de nuevo."
      />
    );
  }

  const roles = data ?? [];
  const permissionCount = (n: number) => (n === 1 ? "1 permiso" : `${n} permisos`);

  return (
    <div className="space-y-8">
      <div>
        <BackButton to="/mantenimientos" />
        <PageHeader
          eyebrow="Mantenimientos"
          title="Roles"
          description={`${roles.length} rol${roles.length === 1 ? "" : "es"} definido${roles.length === 1 ? "" : "s"}.`}
          action={
            <LinkButton
              to="/mantenimientos/roles/nuevo"
              variant="primary"
              icon={<ShieldPlus className="h-4 w-4" strokeWidth={2} />}
            >
              Nuevo rol
            </LinkButton>
          }
        />
      </div>

      {roles.length === 0 ? (
        <EmptyState
          icon={<Shield className="h-5 w-5" strokeWidth={2} />}
          title="Todavía no hay roles"
          description="Un rol agrupa permisos y se asigna a los usuarios. Crea el primero para empezar."
          action={
            <LinkButton to="/mantenimientos/roles/nuevo" variant="primary">
              Nuevo rol
            </LinkButton>
          }
        />
      ) : (
        <>
          {/* Tarjetas — móvil */}
          <div className="stagger space-y-3 sm:hidden">
            {roles.map((role) => (
              <article key={role.id} className="rounded-xl border border-line bg-surface px-4 py-3.5">
                <div className="flex items-start justify-between gap-3">
                  <p className="font-medium text-ink">{role.name}</p>
                  <Badge tone={role.permissions?.length ? "neutral" : "yellow"}>
                    {permissionCount(role.permissions?.length ?? 0)}
                  </Badge>
                </div>
                {role.description && (
                  <p className="mt-1 text-[13px] leading-relaxed text-muted">{role.description}</p>
                )}
                <div className="mt-3 flex gap-2 border-t border-line pt-3">
                  <LinkButton
                    to={`/mantenimientos/roles/${role.id}/editar`}
                    size="sm"
                    className="flex-1"
                    icon={<Pencil className="h-3.5 w-3.5" strokeWidth={2} />}
                  >
                    Editar
                  </LinkButton>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => handleDelete(role.id, role.name)}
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
                  <Th>Permisos</Th>
                  <Th align="right">Acciones</Th>
                </Tr>
              </THead>
              <TBody>
                {roles.map((role) => (
                  <Tr key={role.id} interactive>
                    <Td strong>{role.name}</Td>
                    <Td muted>{role.description || "—"}</Td>
                    <Td>
                      <Badge tone={role.permissions?.length ? "neutral" : "yellow"}>
                        {permissionCount(role.permissions?.length ?? 0)}
                      </Badge>
                    </Td>
                    <Td align="right">
                      <div className="flex justify-end gap-1">
                        <LinkButton
                          to={`/mantenimientos/roles/${role.id}/editar`}
                          size="sm"
                          variant="ghost"
                          icon={<Pencil className="h-3.5 w-3.5" strokeWidth={2} />}
                        >
                          Editar
                        </LinkButton>
                        <Button
                          size="sm"
                          variant="quiet"
                          onClick={() => handleDelete(role.id, role.name)}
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
