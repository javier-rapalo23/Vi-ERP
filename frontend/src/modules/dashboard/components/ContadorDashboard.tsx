import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import type { DashboardData } from "../services/dashboard.api";
import { TriangleAlert, Wallet, Scale, DollarSign, Users } from "lucide-react";
import { Card, CardHeader, CardBody } from "@/shared/components/ui/Card";
import StatTile from "@/shared/components/ui/StatTile";
import Badge from "@/shared/components/ui/Badge";
import EmptyState from "@/shared/components/ui/EmptyState";
import { formatMoney, formatCount } from "@/shared/lib/format";
import { useChartTheme } from "@/shared/lib/chart";

/** Margen estimado por defecto mientras no exista costo real por línea de venta. */
const ESTIMATED_MARGIN_RATE = 0.25;

export function ContadorDashboard({ data, currencySymbol }: { data: DashboardData; currencySymbol: string }) {
  const m = data.metrics;
  const chart = useChartTheme();

  const netMargin = m.salesTotal * ESTIMATED_MARGIN_RATE;
  const cashFlow = m.salesTotal - m.accountsPayableBalance;
  const netPosition = m.accountsReceivableBalance - m.accountsPayableBalance;

  const summary = [
    { label: "Activos corrientes (CxC)", value: formatMoney(m.accountsReceivableBalance, currencySymbol) },
    { label: "Pasivos corrientes (CxP)", value: formatMoney(m.accountsPayableBalance, currencySymbol) },
    { label: "Posición neta", value: formatMoney(netPosition, currencySymbol) },
    { label: "Ticket promedio", value: formatMoney(m.averageTicket, currencySymbol) },
    { label: "Volumen de transacciones", value: formatCount(m.salesCount) },
  ];

  return (
    <div className="space-y-8">
      <section>
        <h2 className="eyebrow mb-3">Posición financiera</h2>
        <div className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatTile
            label="Ventas totales"
            value={formatMoney(m.salesTotal, currencySymbol)}
            meta={`${formatCount(m.salesCount)} transacciones`}
            icon={<DollarSign className="h-4 w-4" strokeWidth={2} />}
          />
          <StatTile
            label="Margen neto estimado"
            value={formatMoney(netMargin, currencySymbol)}
            meta={`Estimado al ${ESTIMATED_MARGIN_RATE * 100}% — no usa costo real`}
            icon={<Scale className="h-4 w-4" strokeWidth={2} />}
          />
          <StatTile
            label="Flujo de caja"
            value={formatMoney(cashFlow, currencySymbol)}
            meta="Ventas menos cuentas por pagar"
            tone={cashFlow < 0 ? "red" : "neutral"}
            icon={<Wallet className="h-4 w-4" strokeWidth={2} />}
          />
          <StatTile
            label="Clientes activos"
            value={formatCount(m.customersCount)}
            meta="Con ventas registradas"
            icon={<Users className="h-4 w-4" strokeWidth={2} />}
          />
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader
            eyebrow="Por cobrar"
            title="Cuentas por cobrar"
            action={
              data.alerts.expiredDebts > 0 ? (
                <Badge tone="red">{formatCount(data.alerts.expiredDebts)} vencidas</Badge>
              ) : undefined
            }
          />
          <CardBody>
            <p className="tabular text-[2rem] font-semibold leading-none tracking-[-0.03em] text-ink">
              {formatMoney(m.accountsReceivableBalance, currencySymbol)}
            </p>
            <p className="mt-2 text-[13px] text-muted">Deudas de clientes pendientes de cobro</p>
            {data.alerts.expiredDebts > 0 && (
              <div className="mt-4 flex items-start gap-2 rounded-lg border border-pale-red-fg/20 bg-pale-red-bg px-3 py-2.5">
                <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-pale-red-fg" strokeWidth={2} />
                <p className="text-[13px] text-pale-red-fg">
                  {formatCount(data.alerts.expiredDebts)} cuenta(s) superaron su fecha de vencimiento.
                </p>
              </div>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader eyebrow="Por pagar" title="Cuentas por pagar" />
          <CardBody>
            <p className="tabular text-[2rem] font-semibold leading-none tracking-[-0.03em] text-ink">
              {formatMoney(m.accountsPayableBalance, currencySymbol)}
            </p>
            <p className="mt-2 text-[13px] text-muted">Deudas con proveedores pendientes de pago</p>
            <div className="mt-4 flex items-baseline justify-between border-t border-line pt-3">
              <span className="eyebrow">Posición neta</span>
              <span
                className={`tabular text-sm font-medium ${netPosition < 0 ? "text-pale-red-fg" : "text-ink"}`}
              >
                {formatMoney(netPosition, currencySymbol)}
              </span>
            </div>
          </CardBody>
        </Card>
      </section>

      <Card>
        <CardHeader eyebrow="Tendencia" title="Ventas y transacciones — últimos 7 días" />
        <CardBody>
          {data.salesLast7Days.length === 0 ? (
            <EmptyState title="Sin movimientos en el período" className="py-10" />
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={data.salesLast7Days} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid stroke={chart.grid} strokeDasharray="2 4" vertical={false} />
                <XAxis dataKey="date" {...chart.axisProps} />
                <YAxis yAxisId="left" {...chart.axisProps} />
                <YAxis yAxisId="right" orientation="right" {...chart.axisProps} />
                <Tooltip {...chart.tooltip} />
                <Legend
                  iconType="plainline"
                  wrapperStyle={{ fontSize: 12, paddingTop: 12, color: chart.axis }}
                />
                <Line
                  yAxisId="left" type="monotone" dataKey="sales" name="Ingresos"
                  stroke={chart.series[0]} strokeWidth={2} dot={false} activeDot={{ r: 3.5, strokeWidth: 0 }}
                />
                <Line
                  yAxisId="right" type="monotone" dataKey="count" name="Transacciones"
                  stroke={chart.series[1]} strokeWidth={1.5} strokeDasharray="4 3" dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader eyebrow="Cierre" title="Resumen financiero" />
        <dl className="divide-y divide-line">
          {summary.map((row) => (
            <div key={row.label} className="flex items-baseline justify-between gap-4 px-5 py-3">
              <dt className="text-[13px] text-muted">{row.label}</dt>
              <dd className="tabular text-sm font-medium text-ink">{row.value}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </div>
  );
}
