import { usePurchases } from "../services/purchases.api";
import { useSettings } from "@/modules/mantenimientos/services/configuration.api";
import { Link } from "react-router-dom";
import Loading from "@/shared/components/Loading";
import BackButton from "@/shared/components/BackButton";
import { ShoppingCart, Eye, TriangleAlert } from "lucide-react";
import { formatMoney } from "@/shared/lib/format";
import PageHeader from "@/shared/components/ui/PageHeader";
import LinkButton from "@/shared/components/ui/LinkButton";
import Badge from "@/shared/components/ui/Badge";
import EmptyState from "@/shared/components/ui/EmptyState";
import { Table, THead, TBody, Tr, Th, Td } from "@/shared/components/ui/Table";
import { PURCHASE_STATUS } from "../lib/purchaseStatus";

export default function PurchasesList() {
  const { data, isLoading, error } = usePurchases();
  const { data: settings } = useSettings();

  const currencySymbol = settings?.find((s) => s.key === "MONEDA_SIMBOLO")?.value ?? "$";
  const fmt = (n: number) => formatMoney(n, currencySymbol);

  if (isLoading) return <Loading />;
  if (error) {
    return (
      <EmptyState
        icon={<TriangleAlert className="h-5 w-5" strokeWidth={2} />}
        title="No se pudieron cargar las compras"
        description="La consulta al servidor falló. Revisa la conexión e intenta de nuevo."
      />
    );
  }

  const purchases = data ?? [];

  return (
    <div className="space-y-8">
      <div>
        <BackButton to="/compras" />
        <PageHeader
          eyebrow="Compras"
          title="Registro de compras"
          description={`${purchases.length} compra${purchases.length === 1 ? "" : "s"} registrada${purchases.length === 1 ? "" : "s"}.`}
          action={
            <LinkButton
              to="/compras/nueva"
              variant="primary"
              icon={<ShoppingCart className="h-4 w-4" strokeWidth={2} />}
            >
              Nueva compra
            </LinkButton>
          }
        />
      </div>

      {purchases.length === 0 ? (
        <EmptyState
          icon={<ShoppingCart className="h-5 w-5" strokeWidth={2} />}
          title="Todavía no hay compras"
          description="Registra la primera compra para empezar a controlar el inventario entrante y las cuentas por pagar."
          action={
            <LinkButton to="/compras/nueva" variant="primary">
              Nueva compra
            </LinkButton>
          }
        />
      ) : (
        <>
          {/* Tarjetas — móvil */}
          <div className="stagger space-y-3 sm:hidden">
            {purchases.map((purchase) => {
              const s = PURCHASE_STATUS[purchase.status];
              return (
                <Link
                  key={purchase.id}
                  to={`/compras/${purchase.id}`}
                  className="block rounded-xl border border-line bg-surface px-4 py-3.5 transition-shadow duration-200 ease-editorial hover:border-line-strong hover:shadow-lift"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium text-ink">{purchase.supplier.name}</p>
                      <p className="tabular mt-0.5 text-[13px] text-muted">
                        #{purchase.id} · {new Date(purchase.date).toLocaleDateString("es-HN")}
                      </p>
                    </div>
                    <Badge tone={s.tone}>{s.label}</Badge>
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
                    <span className="tabular text-[13px] text-muted">
                      Vence {new Date(purchase.dueDate).toLocaleDateString("es-HN")}
                    </span>
                    <span className="tabular font-semibold text-ink">{fmt(purchase.total)}</span>
                  </div>
                </Link>
              );
            })}
          </div>

          {/* Tabla — escritorio */}
          <div className="hidden sm:block">
            <Table>
              <THead>
                <Tr>
                  <Th>#</Th>
                  <Th>Fecha</Th>
                  <Th>Proveedor</Th>
                  <Th align="right">Total</Th>
                  <Th>Estado</Th>
                  <Th>Vencimiento</Th>
                  <Th align="right">Acciones</Th>
                </Tr>
              </THead>
              <TBody>
                {purchases.map((purchase) => {
                  const s = PURCHASE_STATUS[purchase.status];
                  return (
                    <Tr key={purchase.id} interactive>
                      <Td className="tabular font-mono text-[12px] text-faint">#{purchase.id}</Td>
                      <Td className="tabular" muted>
                        {new Date(purchase.date).toLocaleDateString("es-HN")}
                      </Td>
                      <Td strong>{purchase.supplier.name}</Td>
                      <Td numeric className="font-semibold text-ink">
                        {fmt(purchase.total)}
                      </Td>
                      <Td>
                        <Badge tone={s.tone}>{s.label}</Badge>
                      </Td>
                      <Td className="tabular" muted>
                        {new Date(purchase.dueDate).toLocaleDateString("es-HN")}
                      </Td>
                      <Td align="right">
                        <Link
                          to={`/compras/${purchase.id}`}
                          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-2 transition-colors duration-200 ease-editorial hover:text-ink"
                        >
                          <Eye className="h-3.5 w-3.5" strokeWidth={2} />
                          Ver
                        </Link>
                      </Td>
                    </Tr>
                  );
                })}
              </TBody>
            </Table>
          </div>
        </>
      )}
    </div>
  );
}
