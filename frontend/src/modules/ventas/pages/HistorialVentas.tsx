import BackButton from "@/shared/components/BackButton";
import Loading from "@/shared/components/Loading";
import { useSettings } from "@/modules/mantenimientos/services/configuration.api";
import { getVentaFactura, useVentasHistorial, useSalesTotalsByPeriod, VENTAS_PAGE_LIMIT } from "../services/ventas.api";
import { useShiftHistory } from "../services/shifts.api";
import { useUsers } from "@/modules/mantenimientos/services/users.api";
import { useAuthStore } from "@/shared/store/auth.store";
import { ReceiptText, Package, DollarSign, TrendingUp, Calendar, TriangleAlert } from "lucide-react";
import { Fragment, useState } from "react";
import { toast } from "sonner";
import { formatMoney, formatCount } from "@/shared/lib/format";
import PageHeader from "@/shared/components/ui/PageHeader";
import Button from "@/shared/components/ui/Button";
import Input from "@/shared/components/ui/Input";
import Select from "@/shared/components/ui/Select";
import StatTile from "@/shared/components/ui/StatTile";
import EmptyState from "@/shared/components/ui/EmptyState";
import Pagination from "@/shared/components/ui/Pagination";
import { Card, CardHeader, CardBody } from "@/shared/components/ui/Card";
import { Table, THead, TBody, Tr, Th, Td, TableEmpty } from "@/shared/components/ui/Table";

export default function HistorialVentas() {
  const { data: settings = [] } = useSettings();
  const { data: periodTotals } = useSalesTotalsByPeriod();
  const { role, user } = useAuthStore();
  const isAdmin = role === "admin";
  const [selectedUserId, setSelectedUserId] = useState<number | undefined>(undefined);
  const { data: users = [] } = useUsers();
  const { data: shiftHistory } = useShiftHistory(isAdmin ? selectedUserId : user?.id);
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({
    dateFrom: "",
    dateTo: "",
    customer: "",
    status: "",
    minAmount: "",
    maxAmount: "",
  });

  function updateFilter(key: string, value: string) {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  }

  const { data, isLoading, error } = useVentasHistorial({ ...filters, page });
  const [expandedSaleId, setExpandedSaleId] = useState<number | null>(null);

  const currencySymbol = settings.find((s) => s.key === "MONEDA_SIMBOLO")?.value?.trim() || "$";

  function paymentMethodLabel(method?: "CASH" | "TRANSFER" | "CARD") {
    if (method === "TRANSFER") return "Transferencia";
    if (method === "CARD") return "Tarjeta";
    return "Efectivo";
  }

  function escapeHtml(value: string) {
    return value
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  async function handleReprint(ventaId: number) {
    try {
      const data = await getVentaFactura(ventaId);
      const invoice = data.invoice;
      const isTicket = invoice.format === "TICKET";

      const printWindow = window.open("", "_blank", "width=900,height=700");
      if (!printWindow) {
        toast.error("No se pudo abrir la ventana de impresion");
        return;
      }

      const rows = invoice.lines
        .map(
          (line) => `
            <tr>
              <td style="padding:8px;border-bottom:1px solid #EAEAEA;">${escapeHtml(line.productName)}</td>
              <td style="padding:8px;border-bottom:1px solid #EAEAEA;text-align:center;">${escapeHtml(line.productCode || "-")}</td>
              <td style="padding:8px;border-bottom:1px solid #EAEAEA;text-align:center;">${line.quantity}</td>
              <td style="padding:8px;border-bottom:1px solid #EAEAEA;text-align:right;">${invoice.currency.symbol}${Number(line.unitPrice).toFixed(2)}</td>
              <td style="padding:8px;border-bottom:1px solid #EAEAEA;text-align:right;">${invoice.currency.symbol}${Number(line.lineTotal).toFixed(2)}</td>
            </tr>
          `
        )
        .join("");

      const html = `
        <!doctype html>
        <html lang="es">
          <head>
            <meta charset="utf-8" />
            <title>Factura ${escapeHtml(invoice.invoiceNumber)}</title>
            <style>
              @page { size: ${isTicket ? "80mm auto" : "A4"}; margin: ${isTicket ? "8mm" : "16mm"}; }
              body { font-family: Arial, sans-serif; margin: ${isTicket ? "0" : "24px"}; color: #111111; max-width: ${isTicket ? "78mm" : "none"}; }
              h1 { margin: 0; font-size: 24px; }
              .muted { color: #787774; }
              .row { display: flex; justify-content: space-between; gap: 12px; margin-top: 8px; }
              table { width: 100%; border-collapse: collapse; margin-top: 16px; }
              .totals { margin-top: 16px; margin-left: ${isTicket ? "0" : "auto"}; width: ${isTicket ? "100%" : "320px"}; }
              .totals .line { display: flex; justify-content: space-between; padding: 4px 0; }
              .totals .strong { font-weight: 700; font-size: 18px; border-top: 1px solid #DFDEDA; margin-top: 6px; padding-top: 8px; }
            </style>
          </head>
          <body>
            <h1>${escapeHtml(invoice.company.name || "Vi-ERP")}</h1>
            ${invoice.company.rtn ? `<div class="muted">RTN: ${escapeHtml(invoice.company.rtn)}</div>` : ""}
            ${invoice.company.address ? `<div class="muted">${escapeHtml(invoice.company.address)}</div>` : ""}
            ${invoice.company.phone ? `<div class="muted">Tel: ${escapeHtml(invoice.company.phone)}</div>` : ""}
            ${invoice.fiscal?.cai ? `<div class="muted">CAI: ${escapeHtml(invoice.fiscal.cai)}</div>` : ""}
            ${invoice.fiscal?.validUntil ? `<div class="muted">Limite fiscal: ${new Date(invoice.fiscal.validUntil).toLocaleDateString("es-HN")}</div>` : ""}

            <div class="row" style="margin-top:16px;">
              <div>
                <div><strong>Factura:</strong> ${escapeHtml(invoice.invoiceNumber)}</div>
                <div><strong>Fecha:</strong> ${new Date(invoice.date).toLocaleString("es-HN")}</div>
              </div>
              <div>
                <div><strong>Cliente:</strong> ${escapeHtml(invoice.customer.name)}</div>
                ${invoice.customer.phone ? `<div><strong>Tel:</strong> ${escapeHtml(invoice.customer.phone)}</div>` : ""}
                ${invoice.customer.email ? `<div><strong>Email:</strong> ${escapeHtml(invoice.customer.email)}</div>` : ""}
              </div>
            </div>

            <table>
              <thead>
                <tr>
                  <th style="text-align:left;padding:8px;border-bottom:2px solid #111111;">Producto</th>
                  <th style="text-align:center;padding:8px;border-bottom:2px solid #111111;">Codigo</th>
                  <th style="text-align:center;padding:8px;border-bottom:2px solid #111111;">Cant.</th>
                  <th style="text-align:right;padding:8px;border-bottom:2px solid #111111;">Precio</th>
                  <th style="text-align:right;padding:8px;border-bottom:2px solid #111111;">Total</th>
                </tr>
              </thead>
              <tbody>
                ${rows}
              </tbody>
            </table>

            <div class="totals">
              <div class="line"><span>Subtotal</span><span>${invoice.currency.symbol}${Number(invoice.subtotal).toFixed(2)}</span></div>
              <div class="line"><span>${escapeHtml(invoice.tax.name)} (${invoice.tax.rate}%)</span><span>${invoice.currency.symbol}${Number(invoice.tax.amount).toFixed(2)}</span></div>
              <div class="line strong"><span>Total</span><span>${invoice.currency.symbol}${Number(invoice.total).toFixed(2)}</span></div>
              <div class="line"><span>Metodo de pago</span><span>${paymentMethodLabel(invoice.paymentMethod)}</span></div>
              <div class="line"><span>Moneda</span><span>${escapeHtml(invoice.currency.name)}</span></div>
            </div>
          </body>
        </html>
      `;

      printWindow.document.open();
      printWindow.document.write(html);
      printWindow.document.close();
      printWindow.focus();
      printWindow.print();
    } catch (error: any) {
      toast.error(error?.response?.data?.error ?? "No se pudo reimprimir la factura");
    }
  }


  if (isLoading) return <Loading />;
  if (error || !data || !data.pagination) {
    return (
      <EmptyState
        icon={<TriangleAlert className="h-5 w-5" strokeWidth={2} />}
        title="No se pudo cargar el historial"
        description="La consulta al servidor falló. Revisa la conexión e intenta de nuevo."
      />
    );
  }

  const fmt = (n: number) => formatMoney(Number(n ?? 0), currencySymbol);
  const variance = Number(shiftHistory?.summary.totalVariance ?? 0);
  const varianceTone = variance < 0 ? "red" : variance > 0 ? "yellow" : "neutral";
  const hasFilters = Object.values(filters).some(Boolean);

  const periods = periodTotals
    ? [
        { label: "Hoy", data: periodTotals.today, Icon: Calendar },
        { label: "Esta semana", data: periodTotals.thisWeek, Icon: TrendingUp },
        { label: "Este mes", data: periodTotals.thisMonth, Icon: DollarSign },
      ]
    : [];

  return (
    <div className="space-y-8">
      <div>
        <BackButton to="/ventas" />
        <PageHeader
          eyebrow="Ventas"
          title="Historial de ventas"
          description="Resumen por período, arqueo de caja y detalle de cada venta registrada."
        />
      </div>

      {periods.length > 0 && (
        <section>
          <h2 className="eyebrow mb-3">Totales por período</h2>
          <div className="stagger grid grid-cols-1 gap-4 sm:grid-cols-3">
            {periods.map((p) => (
              <StatTile
                key={p.label}
                label={p.label}
                value={fmt(p.data.total)}
                meta={`${formatCount(p.data.count)} venta${p.data.count !== 1 ? "s" : ""}`}
                icon={<p.Icon className="h-4 w-4" strokeWidth={2} />}
              />
            ))}
          </div>
        </section>
      )}

      {/* Arqueo y diferencias de caja */}
      <Card>
        <CardHeader
          eyebrow="Caja"
          title="Arqueo y diferencias"
          action={
            isAdmin && (
              <div className="w-56">
                <Select
                  aria-label="Filtrar por usuario"
                  value={selectedUserId ?? ""}
                  onChange={(e) =>
                    setSelectedUserId(e.target.value ? Number(e.target.value) : undefined)
                  }
                >
                  <option value="">Todos los usuarios</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </Select>
              </div>
            )
          }
        />

        <dl className="grid grid-cols-2 divide-x divide-y divide-line border-b border-line sm:grid-cols-4 sm:divide-y-0">
          <div className="px-5 py-4">
            <dt className="eyebrow">Turnos cerrados</dt>
            <dd className="tabular mt-2 text-lg font-semibold leading-none tracking-[-0.02em] text-ink">
              {formatCount(shiftHistory?.summary.closedShifts ?? 0)}
            </dd>
          </div>
          <div className="px-5 py-4">
            <dt className="eyebrow">Monto esperado</dt>
            <dd className="tabular mt-2 text-lg font-semibold leading-none tracking-[-0.02em] text-ink">
              {fmt(shiftHistory?.summary.totalExpected ?? 0)}
            </dd>
          </div>
          <div className="px-5 py-4">
            <dt className="eyebrow">Monto cierre</dt>
            <dd className="tabular mt-2 text-lg font-semibold leading-none tracking-[-0.02em] text-ink">
              {fmt(shiftHistory?.summary.totalClosing ?? 0)}
            </dd>
          </div>
          <div className="px-5 py-4">
            <dt className="eyebrow">Diferencia neta</dt>
            <dd
              className={`tabular mt-2 text-lg font-semibold leading-none tracking-[-0.02em] ${
                varianceTone === "red"
                  ? "text-pale-red-fg"
                  : varianceTone === "yellow"
                    ? "text-pale-yellow-fg"
                    : "text-ink"
              }`}
            >
              {fmt(variance)}
            </dd>
          </div>
        </dl>

        <Table containerClassName="rounded-none border-0">
          <THead>
            <Tr>
              <Th>Usuario</Th>
              <Th align="right">Apertura</Th>
              <Th align="right">Cierre</Th>
              <Th align="right">Esperado</Th>
              <Th align="right">Diferencia</Th>
              <Th>Estado</Th>
              <Th>Fecha</Th>
            </Tr>
          </THead>
          <TBody>
            {(shiftHistory?.data ?? []).length > 0 ? (
              (shiftHistory?.data ?? []).map((shift) => {
                const v = Number(shift.variance || 0);
                return (
                  <Tr key={shift.id}>
                    <Td strong>{shift.user?.name || `Usuario ${shift.userId}`}</Td>
                    <Td numeric>{fmt(shift.openingAmount || 0)}</Td>
                    <Td numeric>
                      {shift.closingAmount !== undefined ? fmt(shift.closingAmount) : "—"}
                    </Td>
                    <Td numeric>{fmt(shift.expectedAmount || 0)}</Td>
                    <Td
                      numeric
                      className={`font-medium ${
                        v < 0 ? "text-pale-red-fg" : v > 0 ? "text-pale-yellow-fg" : "text-ink"
                      }`}
                    >
                      {fmt(v)}
                    </Td>
                    <Td muted>{shift.status === "OPEN" ? "Abierto" : "Cerrado"}</Td>
                    <Td className="tabular" muted>
                      {new Date(shift.openedAt).toLocaleString("es-HN")}
                    </Td>
                  </Tr>
                );
              })
            ) : (
              <TableEmpty colSpan={7}>No hay turnos para el usuario seleccionado.</TableEmpty>
            )}
          </TBody>
        </Table>
      </Card>

      {/* Filtros */}
      <Card>
        <CardHeader
          eyebrow="Consulta"
          title="Filtros"
          action={
            hasFilters && (
              <Button
                type="button"
                size="sm"
                variant="quiet"
                onClick={() => {
                  setFilters({
                    dateFrom: "",
                    dateTo: "",
                    customer: "",
                    status: "",
                    minAmount: "",
                    maxAmount: "",
                  });
                  setPage(1);
                }}
              >
                Limpiar filtros
              </Button>
            )
          }
        />
        <CardBody>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            <Input
              label="Fecha desde"
              type="date"
              value={filters.dateFrom}
              onChange={(e) => updateFilter("dateFrom", e.target.value)}
            />
            <Input
              label="Fecha hasta"
              type="date"
              value={filters.dateTo}
              onChange={(e) => updateFilter("dateTo", e.target.value)}
            />
            <Input
              label="Cliente"
              type="text"
              placeholder="Nombre del cliente"
              value={filters.customer}
              onChange={(e) => updateFilter("customer", e.target.value)}
            />
            <Select
              label="Estado"
              value={filters.status}
              onChange={(e) => updateFilter("status", e.target.value)}
            >
              <option value="">Todos</option>
              <option value="PENDING">Pendiente</option>
              <option value="PARTIAL">Parcial</option>
              <option value="PAID">Pagada</option>
              <option value="CANCELLED">Cancelada</option>
            </Select>
            <Input
              label="Monto mínimo"
              type="number"
              min={0}
              step="0.01"
              placeholder="0.00"
              value={filters.minAmount}
              onChange={(e) => updateFilter("minAmount", e.target.value)}
            />
            <Input
              label="Monto máximo"
              type="number"
              min={0}
              step="0.01"
              placeholder="0.00"
              value={filters.maxAmount}
              onChange={(e) => updateFilter("maxAmount", e.target.value)}
            />
          </div>
        </CardBody>
      </Card>

      {/* Resumen del resultado */}
      <section>
        <h2 className="eyebrow mb-3">Resultado de la consulta</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatTile
            label="Ventas registradas"
            value={formatCount(data.summary.totalSales)}
            icon={<ReceiptText className="h-4 w-4" strokeWidth={2} />}
          />
          <StatTile
            label="Productos vendidos"
            value={formatCount(data.summary.totalItemsSold)}
            icon={<Package className="h-4 w-4" strokeWidth={2} />}
          />
          <StatTile
            label="Total vendido"
            value={fmt(data.summary.totalAmount)}
            icon={<DollarSign className="h-4 w-4" strokeWidth={2} />}
          />
        </div>
      </section>

      {/* Detalle de ventas */}
      <section>
        <Table containerClassName={data.pagination.totalPages > 1 ? "rounded-b-none border-b-0" : undefined}>
          <THead>
            <Tr>
              <Th>Factura</Th>
              <Th>Fecha</Th>
              <Th>Cliente</Th>
              <Th>Método</Th>
              <Th align="right">Items</Th>
              <Th align="right">Total</Th>
              <Th align="right">Acciones</Th>
            </Tr>
          </THead>
          <TBody>
            {data.data.length > 0 ? (
              data.data.map((venta) => {
                const isExpanded = expandedSaleId === venta.id;
                return (
                  <Fragment key={venta.id}>
                    <Tr interactive>
                      <Td strong>{venta.invoiceNumber || `#${venta.id}`}</Td>
                      <Td className="tabular" muted>
                        {new Date(venta.date).toLocaleString("es-HN")}
                      </Td>
                      <Td muted>{venta.customer?.name || "Cliente"}</Td>
                      <Td muted>{paymentMethodLabel(venta.paymentMethod)}</Td>
                      <Td numeric>
                        {venta.details.reduce((acc, line) => acc + line.quantity, 0)}
                      </Td>
                      <Td numeric className="font-semibold text-ink">
                        {fmt(venta.total || 0)}
                      </Td>
                      <Td align="right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-expanded={isExpanded}
                            onClick={() => setExpandedSaleId(isExpanded ? null : venta.id)}
                          >
                            {isExpanded ? "Ocultar" : "Detalles"}
                          </Button>
                          <Button size="sm" variant="quiet" onClick={() => handleReprint(venta.id)}>
                            Reimprimir
                          </Button>
                        </div>
                      </Td>
                    </Tr>

                    {isExpanded && (
                      <tr className="bg-surface-2">
                        <td colSpan={7} className="px-4 py-4">
                          <Table containerClassName="bg-surface">
                            <THead>
                              <Tr>
                                <Th>Producto</Th>
                                <Th>Código</Th>
                                <Th align="right">Cantidad</Th>
                                <Th align="right">Precio unitario</Th>
                                <Th align="right">Subtotal</Th>
                              </Tr>
                            </THead>
                            <TBody>
                              {venta.details.map((line) => (
                                <Tr key={line.id}>
                                  <Td strong>{line.product?.name || "Producto"}</Td>
                                  <Td className="font-mono text-[12px] text-faint">
                                    {line.product?.code || "—"}
                                  </Td>
                                  <Td numeric>{line.quantity}</Td>
                                  <Td numeric>{fmt(line.unitPrice || 0)}</Td>
                                  <Td numeric className="font-medium text-ink">
                                    {fmt(line.quantity * line.unitPrice)}
                                  </Td>
                                </Tr>
                              ))}
                            </TBody>
                          </Table>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })
            ) : (
              <TableEmpty colSpan={7}>
                {hasFilters
                  ? "Ninguna venta coincide con los filtros aplicados."
                  : "No hay ventas registradas."}
              </TableEmpty>
            )}
          </TBody>
        </Table>

        <Pagination
          page={page}
          totalPages={data.pagination.totalPages}
          total={data.pagination.total}
          pageSize={VENTAS_PAGE_LIMIT}
          itemLabel="ventas"
          onPageChange={setPage}
          className="rounded-b-xl border-x border-b border-line bg-surface"
        />
      </section>
    </div>
  );
}
