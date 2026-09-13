import { useAuthStore } from "@/shared/store/auth.store";
import { useDashboardSummary } from "../services/dashboard.api";
import { useSettings } from "@/modules/mantenimientos/services/configuration.api";
import { AdminDashboard } from "../components/AdminDashboard";
import { CajeroDashboard } from "../components/CajeroDashboard";
import { ContadorDashboard } from "../components/ContadorDashboard";
import { UserDashboard } from "../components/UserDashboard";
import Loading from "@/shared/components/Loading";
import EmptyState from "@/shared/components/ui/EmptyState";
import Button from "@/shared/components/ui/Button";
import Badge from "@/shared/components/ui/Badge";
import { TriangleAlert, Inbox } from "lucide-react";

export default function Dashboard() {
  const { user, role } = useAuthStore();
  const { data, isLoading, error, refetch } = useDashboardSummary();
  const { data: settings } = useSettings();

  const currencySymbol =
    settings?.find((s) => s.key === "MONEDA_SIMBOLO")?.value ?? "$";

  if (isLoading) return <Loading />;

  if (error) {
    return (
      <EmptyState
        icon={<TriangleAlert className="h-5 w-5" strokeWidth={2} />}
        title="No se pudo cargar el panel"
        description="La consulta al servidor falló. Revisa la conexión con el backend e intenta de nuevo."
        action={
          <Button variant="primary" onClick={() => refetch()}>
            Reintentar
          </Button>
        }
      />
    );
  }

  if (!data) {
    return (
      <EmptyState
        icon={<Inbox className="h-5 w-5" strokeWidth={2} />}
        title="Todavía no hay datos"
        description="Cuando registres tu primera venta, las métricas del panel aparecerán aquí."
      />
    );
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div>
          <p className="eyebrow mb-2">Panel de control</p>
          <h1 className="font-serif text-[2.25rem] leading-[1.05] tracking-[-0.03em] text-ink">
            Hola, {user?.name || user?.email || "Usuario"}
          </h1>
        </div>
        <Badge tone="neutral">{role}</Badge>
      </header>

      {role === "admin" && <AdminDashboard data={data} currencySymbol={currencySymbol} />}
      {role === "cajero" && <CajeroDashboard data={data} currencySymbol={currencySymbol} />}
      {role === "contador" && <ContadorDashboard data={data} currencySymbol={currencySymbol} />}
      {role !== "admin" && role !== "cajero" && role !== "contador" && (
        <UserDashboard data={data} currencySymbol={currencySymbol} />
      )}
    </div>
  );
}
