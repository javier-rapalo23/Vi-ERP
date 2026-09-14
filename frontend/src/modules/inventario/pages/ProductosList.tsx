import { useProductosPaginados, useDesactivarProducto, PRODUCTOS_PAGE_LIMIT } from "../services/productos.api";
import Loading from "@/shared/components/Loading";
import { useSettings } from "@/modules/mantenimientos/services/configuration.api";
import { toast } from "sonner";
import { PackagePlus, Package, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { formatMoney, formatCount } from "@/shared/lib/format";
import PageHeader from "@/shared/components/ui/PageHeader";
import Button from "@/shared/components/ui/Button";
import LinkButton from "@/shared/components/ui/LinkButton";
import Badge from "@/shared/components/ui/Badge";
import EmptyState from "@/shared/components/ui/EmptyState";
import Pagination from "@/shared/components/ui/Pagination";
import { Table, THead, TBody, Tr, Th, Td } from "@/shared/components/ui/Table";

export default function ProductosList() {
  const [page, setPage] = useState(1);
  const { data, isLoading, error } = useProductosPaginados({ page });
  const desactivarMutation = useDesactivarProducto();
  const { data: settings = [] } = useSettings();

  const currencySymbol =
    settings.find((s) => s.key === "MONEDA_SIMBOLO")?.value?.trim() || "$";
  const fmt = (n?: number) => formatMoney(n ?? 0, currencySymbol);

  const handleDeactivate = async (id: number, name: string) => {
    if (!confirm(`¿Deseas desactivar el producto "${name}"?`)) return;
    try {
      await desactivarMutation.mutateAsync(id);
      toast.success("Producto desactivado exitosamente");
    } catch (e: any) {
      toast.error(e?.response?.data?.error ?? "Error al desactivar producto");
    }
  };

  if (isLoading) return <Loading />;
  if (error) {
    return (
      <EmptyState
        icon={<TriangleAlert className="h-5 w-5" strokeWidth={2} />}
        title="No se pudieron cargar los productos"
        description="La consulta al servidor falló. Revisa la conexión e intenta de nuevo."
      />
    );
  }

  const productos = data?.data ?? [];
  const pagination = data?.pagination;
  const hasPagination = !!pagination && pagination.totalPages > 1;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Módulo"
        title="Inventario"
        description={
          pagination
            ? `${formatCount(pagination.total)} producto${pagination.total === 1 ? "" : "s"} registrado${pagination.total === 1 ? "" : "s"}.`
            : undefined
        }
        action={
          <>
            <LinkButton
              to="/inventario/alertas"
              icon={<TriangleAlert className="h-4 w-4" strokeWidth={2} />}
            >
              Alertas
            </LinkButton>
            <LinkButton
              to="/inventario/nuevo"
              variant="primary"
              icon={<PackagePlus className="h-4 w-4" strokeWidth={2} />}
            >
              Nuevo producto
            </LinkButton>
          </>
        }
      />

      {productos.length === 0 ? (
        <EmptyState
          icon={<Package className="h-5 w-5" strokeWidth={2} />}
          title="Todavía no hay productos"
          description="Registra el primero para poder venderlo en el POS y controlar su stock."
          action={
            <LinkButton to="/inventario/nuevo" variant="primary">
              Nuevo producto
            </LinkButton>
          }
        />
      ) : (
        <>
          {/* Tarjetas — móvil */}
          <div className="stagger space-y-3 sm:hidden">
            {productos.map((p) => {
              const low = (p.stock ?? 0) <= (p.minStock ?? 0);
              return (
                <article key={p.id} className="rounded-xl border border-line bg-surface px-4 py-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium text-ink">{p.name || "Sin nombre"}</p>
                      <p className="mt-0.5 font-mono text-[12px] text-faint">{p.code || "—"}</p>
                    </div>
                    <Badge tone={low ? "red" : "neutral"}>
                      {formatCount(p.stock ?? 0)} en stock
                    </Badge>
                  </div>

                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-line pt-3">
                    <div>
                      <dt className="eyebrow">Precio</dt>
                      <dd className="tabular mt-1 font-medium text-ink">{fmt(p.price)}</dd>
                    </div>
                    <div>
                      <dt className="eyebrow">Costo</dt>
                      <dd className="tabular mt-1 text-ink-2">{fmt(p.cost)}</dd>
                    </div>
                  </dl>

                  <div className="mt-3 flex gap-2 border-t border-line pt-3">
                    <LinkButton to={`/inventario/${p.id}/kardex`} size="sm" className="flex-1">
                      Kardex
                    </LinkButton>
                    <LinkButton to={`/inventario/${p.id}/editar`} size="sm" className="flex-1">
                      Editar
                    </LinkButton>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => handleDeactivate(p.id, p.name || "Sin nombre")}
                      disabled={desactivarMutation.isPending}
                    >
                      Desactivar
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Tabla — escritorio */}
          <div className="hidden sm:block">
            <Table containerClassName={hasPagination ? "rounded-b-none border-b-0" : undefined}>
              <THead>
                <Tr>
                  <Th>Código</Th>
                  <Th>Código barras</Th>
                  <Th>Nombre</Th>
                  <Th align="right">Precio</Th>
                  <Th align="right">Costo</Th>
                  <Th align="right">Stock</Th>
                  <Th align="right">Acciones</Th>
                </Tr>
              </THead>
              <TBody>
                {productos.map((p) => {
                  const low = (p.stock ?? 0) <= (p.minStock ?? 0);
                  return (
                    <Tr key={p.id} interactive>
                      <Td strong className="font-mono text-[13px]">
                        {p.code || "—"}
                      </Td>
                      <Td muted className="font-mono text-[12px]">
                        {p.barcode || "—"}
                      </Td>
                      <Td strong>{p.name || "Sin nombre"}</Td>
                      <Td numeric className="font-medium text-ink">
                        {fmt(p.price)}
                      </Td>
                      <Td numeric>{fmt(p.cost)}</Td>
                      <Td numeric className={low ? "font-semibold text-pale-red-fg" : "font-medium text-ink"}>
                        {formatCount(p.stock ?? 0)}
                      </Td>
                      <Td align="right">
                        <div className="flex justify-end gap-1">
                          <LinkButton to={`/inventario/${p.id}/kardex`} size="sm" variant="ghost">
                            Kardex
                          </LinkButton>
                          <LinkButton to={`/inventario/${p.id}/editar`} size="sm" variant="ghost">
                            Editar
                          </LinkButton>
                          <Button
                            size="sm"
                            variant="quiet"
                            onClick={() => handleDeactivate(p.id, p.name || "Sin nombre")}
                            disabled={desactivarMutation.isPending}
                            className="hover:text-pale-red-fg"
                          >
                            Desactivar
                          </Button>
                        </div>
                      </Td>
                    </Tr>
                  );
                })}
              </TBody>
            </Table>

            {pagination && (
              <Pagination
                page={page}
                totalPages={pagination.totalPages}
                total={pagination.total}
                pageSize={PRODUCTOS_PAGE_LIMIT}
                itemLabel="productos"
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
