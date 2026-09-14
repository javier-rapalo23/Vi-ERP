import { useQuery } from "@tanstack/react-query";
import axios from "@/shared/api/axios";
import BackButton from "@/shared/components/BackButton";
import Loading from "@/shared/components/Loading";
import { AlertCircle, TriangleAlert, TrendingDown, CircleCheck } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import PageHeader from "@/shared/components/ui/PageHeader";
import Badge from "@/shared/components/ui/Badge";
import EmptyState from "@/shared/components/ui/EmptyState";
import Tabs from "@/shared/components/ui/Tabs";

interface StockAlert {
  productId: number;
  code: string;
  name: string;
  stock: number;
  minStock: number;
  severity: "critical" | "warning";
}

interface RotationAlert {
  productId: number;
  code: string;
  name: string;
  lastSaleDate: string | null;
  daysSinceLastSale: number | null;
  severity: "critical" | "warning";
}

interface AllAlerts {
  stockAlerts: StockAlert[];
  rotationAlerts: RotationAlert[];
  totalAlerts: number;
}

type Severity = "critical" | "warning";

// La severidad se lee en el borde izquierdo y en el badge, no en el fondo de la tarjeta.
const SEVERITY = {
  critical: { rule: "border-l-pale-red-fg", fg: "text-pale-red-fg", tone: "red" as const, label: "Crítico" },
  warning: { rule: "border-l-pale-yellow-fg", fg: "text-pale-yellow-fg", tone: "yellow" as const, label: "Advertencia" },
};

function AlertCard({
  severity,
  code,
  name,
  productId,
  icon: Icon,
  children,
}: {
  severity: Severity;
  code: string;
  name: string;
  productId: number;
  icon: typeof AlertCircle;
  children: React.ReactNode;
}) {
  const s = SEVERITY[severity];
  return (
    <article className={`rounded-xl border border-l-2 border-line bg-surface px-5 py-4 ${s.rule}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${s.fg}`} strokeWidth={2} />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[13px] font-medium text-ink">{code}</span>
              <Badge tone={s.tone}>{s.label}</Badge>
            </div>
            <p className="mt-1 text-[13px] text-ink-2">{name}</p>
            <p className="mt-2 text-[13px] text-muted">{children}</p>
          </div>
        </div>
        <Link
          to={`/inventario/${productId}/kardex`}
          className="shrink-0 text-[13px] font-medium text-ink-2 transition-colors duration-200 ease-editorial hover:text-ink"
        >
          Ver kardex
        </Link>
      </div>
    </article>
  );
}

export default function AlertasInventario() {
  const [activeTab, setActiveTab] = useState<"stock" | "rotation">("stock");

  const { data: alerts, isLoading, error } = useQuery<AllAlerts>({
    queryKey: ["inventoryAlerts"],
    queryFn: async () => {
      const { data } = await axios.get("/api/productos/alerts/all");
      return data;
    },
  });

  if (isLoading) return <Loading />;
  if (error) {
    return (
      <div className="mx-auto max-w-5xl">
        <BackButton to="/inventario" />
        <EmptyState
          icon={<TriangleAlert className="h-5 w-5" strokeWidth={2} />}
          title="No se pudieron cargar las alertas"
          description="La consulta al servidor falló. Revisa la conexión e intenta de nuevo."
        />
      </div>
    );
  }

  const stockAlerts = alerts?.stockAlerts ?? [];
  const rotationAlerts = alerts?.rotationAlerts ?? [];

  const tabs = [
    { value: "stock" as const, label: "Stock bajo", count: stockAlerts.length, icon: AlertCircle },
    { value: "rotation" as const, label: "Sin rotación", count: rotationAlerts.length, icon: TrendingDown },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div>
        <BackButton to="/inventario" />
        <PageHeader
          eyebrow="Inventario"
          title="Alertas"
          description={`${alerts?.totalAlerts ?? 0} alerta${alerts?.totalAlerts === 1 ? "" : "s"} abierta${alerts?.totalAlerts === 1 ? "" : "s"} entre stock y rotación.`}
        />
      </div>

      <Tabs items={tabs} value={activeTab} onChange={setActiveTab} ariaLabel="Tipo de alerta" />

      {activeTab === "stock" && (
        <div className="stagger space-y-3">
          {stockAlerts.length === 0 ? (
            <EmptyState
              icon={<CircleCheck className="h-5 w-5" strokeWidth={2} />}
              title="Todo el stock está en orden"
              description="Ningún producto está por debajo de su stock mínimo."
            />
          ) : (
            stockAlerts.map((alert) => (
              <AlertCard
                key={alert.productId}
                severity={alert.severity}
                code={alert.code}
                name={alert.name}
                productId={alert.productId}
                icon={AlertCircle}
              >
                <span className="tabular">
                  Stock actual {alert.stock} · mínimo {alert.minStock} unidades
                </span>
              </AlertCard>
            ))
          )}
        </div>
      )}

      {activeTab === "rotation" && (
        <div className="stagger space-y-3">
          {rotationAlerts.length === 0 ? (
            <EmptyState
              icon={<CircleCheck className="h-5 w-5" strokeWidth={2} />}
              title="Todos los productos rotan"
              description="No hay productos estancados sin ventas recientes."
            />
          ) : (
            rotationAlerts.map((alert) => (
              <AlertCard
                key={alert.productId}
                severity={alert.severity}
                code={alert.code}
                name={alert.name}
                productId={alert.productId}
                icon={TrendingDown}
              >
                {alert.lastSaleDate ? (
                  <>
                    <span className="tabular">Última venta hace {alert.daysSinceLastSale} días</span>
                    {alert.daysSinceLastSale! > 60 && (
                      <span className="text-pale-red-fg"> · más de 2 meses sin vender</span>
                    )}
                  </>
                ) : (
                  <span className="text-pale-red-fg">Nunca se ha vendido</span>
                )}
              </AlertCard>
            ))
          )}
        </div>
      )}
    </div>
  );
}
