import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import type { DashboardData } from "../services/dashboard.api";
import { TrendingUp, Package, Users, DollarSign, TriangleAlert } from "lucide-react";
import { Card, CardHeader, CardBody } from "@/shared/components/ui/Card";
import StatTile from "@/shared/components/ui/StatTile";
import EmptyState from "@/shared/components/ui/EmptyState";
import { formatMoney, formatCount } from "@/shared/lib/format";
import { useChartTheme } from "@/shared/lib/chart";

export function AdminDashboard({ data, currencySymbol }: { data: DashboardData; currencySymbol: string }) {
  const m = data.metrics;
  const chart = useChartTheme();

  const alerts = [
    { label: "Stock crítico", value: m.lowStockCount, meta: "Productos con stock bajo", tone: "red" as const },
    { label: "Sin rotación", value: m.noRotationCount, meta: "Sin ventas recientes", tone: "yellow" as const },
    { label: "Deudas vencidas", value: data.alerts.expiredDebts, meta: "Cuentas por cobrar vencidas", tone: "blue" as const },
  ];

  return (
    <div className="space-y-8">
      <section>
        <h2 className="eyebrow mb-3">Resumen del período</h2>
        <div className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatTile
            label="Ventas totales"
            value={formatMoney(m.salesTotal, currencySymbol)}
            meta={`${formatCount(m.salesCount)} transacciones`}
            icon={<DollarSign className="h-4 w-4" strokeWidth={2} />}
          />
          <StatTile
            label="Ticket promedio"
            value={formatMoney(m.averageTicket, currencySymbol)}
            meta="Por transacción"
            icon={<TrendingUp className="h-4 w-4" strokeWidth={2} />}
          />
          <StatTile
            label="Productos"
            value={formatCount(m.productsCount)}
            meta="En inventario"
            icon={<Package className="h-4 w-4" strokeWidth={2} />}
          />
          <StatTile
            label="Clientes"
            value={formatCount(m.customersCount)}
            meta="Registrados"
            icon={<Users className="h-4 w-4" strokeWidth={2} />}
          />
        </div>
      </section>

      <section>
        <h2 className="eyebrow mb-3">Requiere atención</h2>
        <div className="stagger grid grid-cols-1 gap-4 sm:grid-cols-3">
          {alerts.map((a) => (
            <StatTile
              key={a.label}
              label={a.label}
              value={formatCount(a.value)}
              meta={a.meta}
              tone={a.value > 0 ? a.tone : "neutral"}
              icon={a.value > 0 ? <TriangleAlert className="h-4 w-4" strokeWidth={2} /> : undefined}
            />
          ))}
        </div>
      </section>

      {/* Asimétrico a propósito: la tendencia pesa más que el ranking */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader eyebrow="Tendencia" title="Ventas últimos 7 días" />
          <CardBody>
            {data.salesLast7Days.length === 0 ? (
              <EmptyState title="Sin ventas en el período" className="py-10" />
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <LineChart data={data.salesLast7Days} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid stroke={chart.grid} strokeDasharray="2 4" vertical={false} />
                  <XAxis dataKey="date" {...chart.axisProps} />
                  <YAxis {...chart.axisProps} />
                  <Tooltip {...chart.tooltip} formatter={(v: unknown) => formatMoney(Number(v) || 0, currencySymbol)} />
                  <Line
                    type="monotone"
                    dataKey="sales"
                    stroke={chart.series[0]}
                    strokeWidth={2}
                    name="Ventas"
                    dot={false}
                    activeDot={{ r: 3.5, strokeWidth: 0 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardBody>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader eyebrow="Ranking" title="Top 5 productos" />
          <CardBody>
            {data.topProducts.length === 0 ? (
              <EmptyState title="Sin datos de productos" className="py-10" />
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={data.topProducts} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid stroke={chart.grid} strokeDasharray="2 4" vertical={false} />
                  <XAxis dataKey="code" {...chart.axisProps} />
                  <YAxis {...chart.axisProps} />
                  <Tooltip {...chart.tooltip} />
                  <Bar dataKey="quantity" fill={chart.series[0]} name="Cantidad" radius={[3, 3, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardBody>
        </Card>
      </section>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader eyebrow="Contabilidad" title="Cuentas por cobrar" />
          <CardBody>
            <p className="tabular text-[2rem] font-semibold leading-none tracking-[-0.03em] text-ink">
              {formatMoney(m.accountsReceivableBalance, currencySymbol)}
            </p>
            <p className="mt-2 text-[13px] text-muted">Saldo pendiente de clientes</p>
          </CardBody>
        </Card>
        <Card>
          <CardHeader eyebrow="Contabilidad" title="Cuentas por pagar" />
          <CardBody>
            <p className="tabular text-[2rem] font-semibold leading-none tracking-[-0.03em] text-ink">
              {formatMoney(m.accountsPayableBalance, currencySymbol)}
            </p>
            <p className="mt-2 text-[13px] text-muted">Saldo pendiente a proveedores</p>
          </CardBody>
        </Card>
      </section>
    </div>
  );
}
