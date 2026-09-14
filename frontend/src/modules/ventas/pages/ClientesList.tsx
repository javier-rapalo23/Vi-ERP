import { useClientesPaginados, useDesactivarCliente, CLIENTES_PAGE_LIMIT } from "../services/clientes.api";
import Loading from "@/shared/components/Loading";
import BackButton from "@/shared/components/BackButton";
import { toast } from "sonner";
import { UserPlus, Users, Pencil, UserX, Phone, Mail, MapPin, TriangleAlert } from "lucide-react";
import { useState } from "react";
import PageHeader from "@/shared/components/ui/PageHeader";
import Button from "@/shared/components/ui/Button";
import LinkButton from "@/shared/components/ui/LinkButton";
import Badge from "@/shared/components/ui/Badge";
import EmptyState from "@/shared/components/ui/EmptyState";
import Pagination from "@/shared/components/ui/Pagination";
import { Table, THead, TBody, Tr, Th, Td } from "@/shared/components/ui/Table";

export default function ClientesList() {
  const [page, setPage] = useState(1);
  const { data, isLoading, error } = useClientesPaginados({ page });
  const desactivarMutation = useDesactivarCliente();

  const handleDeactivate = async (id: number, name: string) => {
    if (!confirm(`¿Estás seguro de desactivar al cliente "${name}"?`)) return;
    try {
      await desactivarMutation.mutateAsync(id);
      toast.success("Cliente desactivado exitosamente");
    } catch (error: any) {
      toast.error(error?.response?.data?.error ?? "Error al desactivar cliente");
    }
  };

  if (isLoading) return <Loading />;
  if (error) {
    return (
      <EmptyState
        icon={<TriangleAlert className="h-5 w-5" strokeWidth={2} />}
        title="No se pudieron cargar los clientes"
        description="La consulta al servidor falló. Revisa la conexión e intenta de nuevo."
      />
    );
  }

  const clientes = data?.data ?? [];
  const pagination = data?.pagination;
  const hasPagination = !!pagination && pagination.totalPages > 1;

  return (
    <div className="space-y-8">
      <div>
        <BackButton to="/ventas" />
        <PageHeader
          eyebrow="Ventas"
          title="Clientes"
          description={
            pagination
              ? `${pagination.total} cliente${pagination.total === 1 ? "" : "s"} registrado${pagination.total === 1 ? "" : "s"}.`
              : undefined
          }
          action={
            <LinkButton
              to="/ventas/clientes/nuevo"
              variant="primary"
              icon={<UserPlus className="h-4 w-4" strokeWidth={2} />}
            >
              Nuevo cliente
            </LinkButton>
          }
        />
      </div>

      {clientes.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" strokeWidth={2} />}
          title="Todavía no hay clientes"
          description="Registra al primero para poder asociarlo a una venta y emitir su factura."
          action={
            <LinkButton to="/ventas/clientes/nuevo" variant="primary">
              Nuevo cliente
            </LinkButton>
          }
        />
      ) : (
        <>
          {/* Tarjetas — móvil */}
          <div className="stagger space-y-3 sm:hidden">
            {clientes.map((cliente) => (
              <article key={cliente.id} className="rounded-xl border border-line bg-surface px-4 py-3.5">
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 font-medium text-ink">{cliente.name}</p>
                  <Badge tone={cliente.isActive ? "green" : "red"}>
                    {cliente.isActive ? "Activo" : "Inactivo"}
                  </Badge>
                </div>

                <dl className="mt-2.5 space-y-1.5 text-[13px] text-ink-2">
                  {cliente.phone && (
                    <div className="flex items-center gap-2">
                      <dt className="sr-only">Teléfono</dt>
                      <Phone className="h-3.5 w-3.5 shrink-0 text-faint" strokeWidth={2} />
                      <dd className="tabular">{cliente.phone}</dd>
                    </div>
                  )}
                  {cliente.email && (
                    <div className="flex items-center gap-2">
                      <dt className="sr-only">Email</dt>
                      <Mail className="h-3.5 w-3.5 shrink-0 text-faint" strokeWidth={2} />
                      <dd className="truncate">{cliente.email}</dd>
                    </div>
                  )}
                  {cliente.adress && (
                    <div className="flex items-start gap-2">
                      <dt className="sr-only">Dirección</dt>
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-faint" strokeWidth={2} />
                      <dd>{cliente.adress}</dd>
                    </div>
                  )}
                </dl>

                <div className="mt-3 flex gap-2 border-t border-line pt-3">
                  <LinkButton
                    to={`/ventas/clientes/${cliente.id}/editar`}
                    size="sm"
                    className="flex-1"
                    icon={<Pencil className="h-3.5 w-3.5" strokeWidth={2} />}
                  >
                    Editar
                  </LinkButton>
                  {cliente.isActive && (
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => handleDeactivate(cliente.id, cliente.name)}
                      disabled={desactivarMutation.isPending}
                      icon={<UserX className="h-3.5 w-3.5" strokeWidth={2} />}
                    >
                      Desactivar
                    </Button>
                  )}
                </div>
              </article>
            ))}
          </div>

          {/* Tabla — escritorio */}
          <div className="hidden sm:block">
            <Table containerClassName={hasPagination ? "rounded-b-none border-b-0" : undefined}>
              <THead>
                <Tr>
                  <Th>Nombre</Th>
                  <Th>Teléfono</Th>
                  <Th>Email</Th>
                  <Th>Dirección</Th>
                  <Th>Estado</Th>
                  <Th align="right">Acciones</Th>
                </Tr>
              </THead>
              <TBody>
                {clientes.map((cliente) => (
                  <Tr key={cliente.id} interactive>
                    <Td strong>{cliente.name}</Td>
                    <Td className="tabular" muted>
                      {cliente.phone || "—"}
                    </Td>
                    <Td muted>{cliente.email || "—"}</Td>
                    <Td muted>{cliente.adress || "—"}</Td>
                    <Td>
                      <Badge tone={cliente.isActive ? "green" : "red"}>
                        {cliente.isActive ? "Activo" : "Inactivo"}
                      </Badge>
                    </Td>
                    <Td align="right">
                      <div className="flex justify-end gap-1">
                        <LinkButton
                          to={`/ventas/clientes/${cliente.id}/editar`}
                          size="sm"
                          variant="ghost"
                          icon={<Pencil className="h-3.5 w-3.5" strokeWidth={2} />}
                        >
                          Editar
                        </LinkButton>
                        {cliente.isActive && (
                          <Button
                            size="sm"
                            variant="quiet"
                            onClick={() => handleDeactivate(cliente.id, cliente.name)}
                            disabled={desactivarMutation.isPending}
                            className="hover:text-pale-red-fg"
                            icon={<UserX className="h-3.5 w-3.5" strokeWidth={2} />}
                          >
                            Desactivar
                          </Button>
                        )}
                      </div>
                    </Td>
                  </Tr>
                ))}
              </TBody>
            </Table>

            {pagination && (
              <Pagination
                page={page}
                totalPages={pagination.totalPages}
                total={pagination.total}
                pageSize={CLIENTES_PAGE_LIMIT}
                itemLabel="clientes"
                onPageChange={setPage}
                className="rounded-b-xl border-x border-b border-line bg-surface"
              />
            )}
          </div>
        </>
      )}
    </div>
  );
}
