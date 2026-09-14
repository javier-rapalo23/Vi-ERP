import { useUsers, useDeleteUser } from "../services/users.api";
import Loading from "@/shared/components/Loading";
import BackButton from "@/shared/components/BackButton";
import { toast } from "sonner";
import { UserPlus, Users, Pencil, Trash2, TriangleAlert } from "lucide-react";
import PageHeader from "@/shared/components/ui/PageHeader";
import Button from "@/shared/components/ui/Button";
import LinkButton from "@/shared/components/ui/LinkButton";
import Badge from "@/shared/components/ui/Badge";
import EmptyState from "@/shared/components/ui/EmptyState";
import { Table, THead, TBody, Tr, Th, Td } from "@/shared/components/ui/Table";

export default function UsersList() {
  const { data, isLoading, error } = useUsers();
  const deleteMutation = useDeleteUser();

  const handleDelete = async (id: number, name: string) => {
    if (!confirm(`¿Estás seguro de eliminar al usuario "${name}"?`)) {
      return;
    }

    try {
      await deleteMutation.mutateAsync(id);
      toast.success("Usuario eliminado exitosamente");
    } catch (error: any) {
      toast.error(error?.response?.data?.error ?? "Error al eliminar usuario");
    }
  };

  if (isLoading) return <Loading />;
  if (error) {
    return (
      <EmptyState
        icon={<TriangleAlert className="h-5 w-5" strokeWidth={2} />}
        title="No se pudieron cargar los usuarios"
        description="La consulta al servidor falló. Revisa la conexión e intenta de nuevo."
      />
    );
  }

  const users = data ?? [];
  const rolesOf = (roles?: { name: string }[]) =>
    roles && roles.length > 0 ? roles.map((r) => r.name).join(", ") : "Sin roles";

  return (
    <div className="space-y-8">
      <div>
        <BackButton to="/mantenimientos" />
        <PageHeader
          eyebrow="Mantenimientos"
          title="Usuarios"
          description={`${users.length} usuario${users.length === 1 ? "" : "s"} registrado${users.length === 1 ? "" : "s"}.`}
          action={
            <LinkButton
              to="/mantenimientos/usuarios/nuevo"
              variant="primary"
              icon={<UserPlus className="h-4 w-4" strokeWidth={2} />}
            >
              Nuevo usuario
            </LinkButton>
          }
        />
      </div>

      {users.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" strokeWidth={2} />}
          title="Todavía no hay usuarios"
          description="Crea el primer usuario y asígnale un rol para darle acceso al sistema."
          action={
            <LinkButton to="/mantenimientos/usuarios/nuevo" variant="primary">
              Nuevo usuario
            </LinkButton>
          }
        />
      ) : (
        <>
          {/* Tarjetas — móvil */}
          <div className="stagger space-y-3 sm:hidden">
            {users.map((user) => (
              <article key={user.id} className="rounded-xl border border-line bg-surface px-4 py-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-ink">{user.name}</p>
                    <p className="mt-0.5 break-all text-[13px] text-muted">{user.email}</p>
                  </div>
                  <Badge tone={user.isActive ? "green" : "red"}>
                    {user.isActive ? "Activo" : "Inactivo"}
                  </Badge>
                </div>
                <p className="mt-2 text-[13px] text-muted">Roles: {rolesOf(user.roles)}</p>
                <div className="mt-3 flex gap-2 border-t border-line pt-3">
                  <LinkButton
                    to={`/mantenimientos/usuarios/${user.id}/editar`}
                    size="sm"
                    className="flex-1"
                    icon={<Pencil className="h-3.5 w-3.5" strokeWidth={2} />}
                  >
                    Editar
                  </LinkButton>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => handleDelete(user.id, user.name)}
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
                  <Th>Email</Th>
                  <Th>Roles</Th>
                  <Th>Estado</Th>
                  <Th align="right">Acciones</Th>
                </Tr>
              </THead>
              <TBody>
                {users.map((user) => (
                  <Tr key={user.id} interactive>
                    <Td strong>{user.name}</Td>
                    <Td muted>{user.email}</Td>
                    <Td muted>{rolesOf(user.roles)}</Td>
                    <Td>
                      <Badge tone={user.isActive ? "green" : "red"}>
                        {user.isActive ? "Activo" : "Inactivo"}
                      </Badge>
                    </Td>
                    <Td align="right">
                      <div className="flex justify-end gap-1">
                        <LinkButton
                          to={`/mantenimientos/usuarios/${user.id}/editar`}
                          size="sm"
                          variant="ghost"
                          icon={<Pencil className="h-3.5 w-3.5" strokeWidth={2} />}
                        >
                          Editar
                        </LinkButton>
                        <Button
                          size="sm"
                          variant="quiet"
                          onClick={() => handleDelete(user.id, user.name)}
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
