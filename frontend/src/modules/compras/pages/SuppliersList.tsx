import { useSuppliers, useDeleteSupplier } from "../services/suppliers.api";
import Loading from "@/shared/components/Loading";
import BackButton from "@/shared/components/BackButton";
import { toast } from "sonner";
import { UserPlus, Pencil, Trash2, Phone, Mail, MapPin, TriangleAlert, Users } from "lucide-react";
import PageHeader from "@/shared/components/ui/PageHeader";
import Button from "@/shared/components/ui/Button";
import LinkButton from "@/shared/components/ui/LinkButton";
import Badge from "@/shared/components/ui/Badge";
import EmptyState from "@/shared/components/ui/EmptyState";

export default function SuppliersList() {
  const { data, isLoading, error } = useSuppliers();
  const deleteMutation = useDeleteSupplier();

  const handleDelete = async (id: number, name: string) => {
    if (!confirm(`¿Estás seguro de eliminar al proveedor "${name}"?`)) {
      return;
    }

    try {
      await deleteMutation.mutateAsync(id);
      toast.success("Proveedor eliminado exitosamente");
    } catch (error: any) {
      toast.error(error?.response?.data?.error ?? "Error al eliminar proveedor");
    }
  };

  if (isLoading) return <Loading />;
  if (error) {
    return (
      <EmptyState
        icon={<TriangleAlert className="h-5 w-5" strokeWidth={2} />}
        title="No se pudieron cargar los proveedores"
        description="La consulta al servidor falló. Revisa la conexión e intenta de nuevo."
      />
    );
  }

  const suppliers = data ?? [];

  return (
    <div className="space-y-8">
      <div>
        <BackButton to="/compras" />
        <PageHeader
          eyebrow="Compras"
          title="Proveedores"
          description={`${suppliers.length} proveedor${suppliers.length === 1 ? "" : "es"} registrado${suppliers.length === 1 ? "" : "s"}.`}
          action={
            <LinkButton
              to="/compras/proveedores/nuevo"
              variant="primary"
              icon={<UserPlus className="h-4 w-4" strokeWidth={2} />}
            >
              Nuevo proveedor
            </LinkButton>
          }
        />
      </div>

      {suppliers.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" strokeWidth={2} />}
          title="Todavía no hay proveedores"
          description="Registra al primero para poder cargar compras y llevar las cuentas por pagar."
          action={
            <LinkButton to="/compras/proveedores/nuevo" variant="primary">
              Nuevo proveedor
            </LinkButton>
          }
        />
      ) : (
        <div className="stagger grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {suppliers.map((supplier) => (
            <article
              key={supplier.id}
              className="flex flex-col rounded-xl border border-line bg-surface transition-shadow duration-200 ease-editorial hover:border-line-strong hover:shadow-lift"
            >
              <div className="flex items-start justify-between gap-3 px-5 pt-4">
                <h3 className="min-w-0 text-heading font-semibold text-ink">{supplier.name}</h3>
                <Badge tone={supplier.isActive ? "green" : "red"}>
                  {supplier.isActive ? "Activo" : "Inactivo"}
                </Badge>
              </div>

              <dl className="flex-1 space-y-2 px-5 py-4 text-[13px] text-ink-2">
                {supplier.phone && (
                  <div className="flex items-center gap-2">
                    <dt className="sr-only">Teléfono</dt>
                    <Phone className="h-3.5 w-3.5 shrink-0 text-faint" strokeWidth={2} />
                    <dd className="tabular">{supplier.phone}</dd>
                  </div>
                )}
                {supplier.email && (
                  <div className="flex items-center gap-2">
                    <dt className="sr-only">Email</dt>
                    <Mail className="h-3.5 w-3.5 shrink-0 text-faint" strokeWidth={2} />
                    <dd className="truncate">{supplier.email}</dd>
                  </div>
                )}
                {supplier.adress && (
                  <div className="flex items-start gap-2">
                    <dt className="sr-only">Dirección</dt>
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-faint" strokeWidth={2} />
                    <dd>{supplier.adress}</dd>
                  </div>
                )}
                {!supplier.phone && !supplier.email && !supplier.adress && (
                  <p className="text-muted">Sin datos de contacto.</p>
                )}
              </dl>

              <div className="flex gap-2 border-t border-line px-5 py-3">
                <LinkButton
                  to={`/compras/proveedores/${supplier.id}/editar`}
                  size="sm"
                  className="flex-1"
                  icon={<Pencil className="h-3.5 w-3.5" strokeWidth={2} />}
                >
                  Editar
                </LinkButton>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => handleDelete(supplier.id, supplier.name)}
                  disabled={deleteMutation.isPending}
                  icon={<Trash2 className="h-3.5 w-3.5" strokeWidth={2} />}
                >
                  Eliminar
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
