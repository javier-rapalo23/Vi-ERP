import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import type { DashboardData } from "../services/dashboard.api";
import { Package, TrendingUp, Users, Info } from "lucide-react";
import { Card, CardHeader, CardBody } from "@/shared/components/ui/Card";
import StatTile from "@/shared/components/ui/StatTile";
import EmptyState from "@/shared/components/ui/EmptyState";
import { formatMoney, formatCount } from "@/shared/lib/format";
import { useChartTheme } from "@/shared/lib/chart";

export function UserDashboard({ data, currencySymbol }: { data: DashboardData; currencySymbol: string }) {
  const m = data.metrics;
  const chart = useChartTheme();

  return (
    <div className="space-y-8">
      <section>
        <h2 className="eyebrow mb-3">Vista general</h2>
        <div className="stagger grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatTile
            label="Ventas registradas"
            value={formatCount(m.salesCount)}
            meta="Transacciones totales"
            icon={<TrendingUp className="h-4 w-4" strokeWidth={2} />}
          />
          <StatTile
            label="Productos"
            value={formatCount(m.productsCount)}
            meta="En existencia"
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

      <Card>
        <CardHeader eyebrow="Actividad" title="Transacciones últimos 7 días" />
        <CardBody>
          {data.salesLast7Days.length === 0 ? (
            <EmptyState title="Sin actividad en el período" className="py-10" />
          ) : (
            <ResponsiveContainer width="100%" height={230}>
              <BarChart data={data.salesLast7Days} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid stroke={chart.grid} strokeDasharray="2 4" vertical={false} />
                <XAxis dataKey="date" {...chart.axisProps} />
                <YAxis {...chart.axisProps} allowDecimals={false} />
                <Tooltip {...chart.tooltip} />
                <Bar dataKey="count" fill={chart.series[0]} name="Transacciones" radius={[3, 3, 0, 0]} maxBarSize={40} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader eyebrow="Detalle" title="Información general" />
        <dl className="divide-y divide-line">
          <div className="flex items-baseline justify-between gap-4 px-5 py-3">
            <dt className="text-[13px] text-muted">Ticket promedio</dt>
            <dd className="tabular text-sm font-medium text-ink">{formatMoney(m.averageTicket, currencySymbol)}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-4 px-5 py-3">
            <dt className="text-[13px] text-muted">Total de ventas</dt>
            <dd className="tabular text-sm font-medium text-ink">{formatMoney(m.salesTotal, currencySymbol)}</dd>
          </div>
        </dl>
      </Card>

      <div className="flex items-start gap-3 rounded-xl border border-line bg-surface-2 px-5 py-4">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted" strokeWidth={2} />
        <p className="text-[13px] leading-relaxed text-muted">
          Esta es una vista general del sistema. Para acceder a las funcionalidades completas,
          solicita a tu administrador que amplíe los permisos de tu rol.
        </p>
      </div>
    </div>
  );
}
