import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import type { DashboardData } from "../services/dashboard.api";
import { TrendingUp, ShoppingCart, Users, TriangleAlert } from "lucide-react";
import { Card, CardHeader, CardBody } from "@/shared/components/ui/Card";
import StatTile from "@/shared/components/ui/StatTile";
import EmptyState from "@/shared/components/ui/EmptyState";
import { formatMoney, formatCount } from "@/shared/lib/format";
import { useChartTheme } from "@/shared/lib/chart";

export function CajeroDashboard({ data, currencySymbol }: { data: DashboardData; currencySymbol: string }) {
  const m = data.metrics;
  const chart = useChartTheme();
  const todaySales = data.salesLast7Days[data.salesLast7Days.length - 1];

  return (
    <div className="space-y-8">
      <section>
        <h2 className="eyebrow mb-3">Tu turno</h2>
        <div className="stagger grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatTile
            label="Ventas hoy"
            value={formatMoney(todaySales?.sales ?? 0, currencySymbol)}
            meta={`${formatCount(todaySales?.count ?? 0)} transacciones`}
            icon={<ShoppingCart className="h-4 w-4" strokeWidth={2} />}
          />
          <StatTile
            label="Ticket promedio"
            value={formatMoney(m.averageTicket, currencySymbol)}
            meta="Por transacción"
            icon={<TrendingUp className="h-4 w-4" strokeWidth={2} />}
          />
          <StatTile
            label="Clientes atendidos"
            value={formatCount(m.customersCount)}
            meta="Total registrados"
            icon={<Users className="h-4 w-4" strokeWidth={2} />}
          />
        </div>
      </section>

      {m.lowStockCount > 0 && (
        <div className="flex items-start gap-3 rounded-xl border border-pale-red-fg/20 bg-pale-red-bg px-5 py-4">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-pale-red-fg" strokeWidth={2} />
          <div>
            <p className="text-sm font-medium text-pale-red-fg">
              {formatCount(m.lowStockCount)} producto(s) con stock crítico
            </p>
            <p className="mt-1 text-[13px] text-pale-red-fg/80">
              Revisa el inventario antes de seguir vendiendo estos artículos.
            </p>
          </div>
        </div>
      )}

      <Card>
        <CardHeader eyebrow="Tendencia" title="Ventas últimos 7 días" />
        <CardBody>
          {data.salesLast7Days.length === 0 ? (
            <EmptyState title="Sin ventas en el período" className="py-10" />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={data.salesLast7Days} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid stroke={chart.grid} strokeDasharray="2 4" vertical={false} />
                <XAxis dataKey="date" {...chart.axisProps} />
                <YAxis {...chart.axisProps} />
                <Tooltip {...chart.tooltip} formatter={(v: unknown) => formatMoney(Number(v) || 0, currencySymbol)} />
                <Bar dataKey="sales" fill={chart.series[0]} name="Ventas" radius={[3, 3, 0, 0]} maxBarSize={40} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader eyebrow="Ranking" title="Productos más vendidos" />
        {data.topProducts.length === 0 ? (
          <CardBody>
            <EmptyState title="Sin datos de productos" className="py-10" />
          </CardBody>
        ) : (
          <ul className="divide-y divide-line">
            {data.topProducts.slice(0, 3).map((product, idx) => (
              <li key={product.id} className="flex items-center gap-4 px-5 py-3.5">
                <span className="tabular w-5 shrink-0 font-mono text-[13px] text-faint">
                  {String(idx + 1).padStart(2, "0")}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">{product.name}</p>
                  <p className="mt-0.5 font-mono text-[11px] text-muted">{product.code}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="tabular text-sm font-medium text-ink">{formatCount(product.quantity)} u.</p>
                  <p className="tabular mt-0.5 text-[13px] text-muted">
                    {formatMoney(product.revenue, currencySymbol)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
