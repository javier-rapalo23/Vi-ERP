import { useSettings, useUpdateSettings, type Setting } from "../services/configuration.api";
import { useEstadoCai, type EstadoCaiActivo } from "../services/cai.api";
import { Link } from "react-router-dom";
import BackButton from "@/shared/components/BackButton";
import Loading from "@/shared/components/Loading";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Save,
  Building2,
  DollarSign,
  ReceiptText,
  Settings2,
  MonitorSmartphone,
  TriangleAlert,
} from "lucide-react";
import PageHeader from "@/shared/components/ui/PageHeader";
import Button from "@/shared/components/ui/Button";
import Input from "@/shared/components/ui/Input";
import EmptyState from "@/shared/components/ui/EmptyState";
import Badge from "@/shared/components/ui/Badge";

type GroupedSettings = Record<string, Setting[]>;

/** Resumen del CAI de factura activo. El CAI se administra en su propia pantalla. */
function CaiStatusPanel({ status }: { status: EstadoCaiActivo }) {
  const enlace = (
    <Link to="/mantenimientos/cai" className="font-medium text-ink underline underline-offset-2">
      Administrar CAI
    </Link>
  );

  if (!status.configurado) {
    return (
      <div className="border-b border-line bg-pale-yellow-bg/40 px-5 py-3 text-[12px] text-ink">
        <Badge tone="yellow">No se puede facturar</Badge>
        <p className="mt-1.5 text-muted">
          {status.motivoNoEmision} {enlace}
        </p>
      </div>
    );
  }

  const fila = (label: string, value: React.ReactNode) => (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className="tabular text-right font-medium text-ink">{value}</dd>
    </div>
  );

  return (
    <div className="space-y-2 border-b border-line px-5 py-4 text-[12px]">
      <div className="flex flex-wrap items-center gap-2">
        {status.puedeEmitir ? <Badge tone="green">Emitiendo</Badge> : <Badge tone="red">No emite</Badge>}
        {status.alertaRango && <Badge tone="yellow">Rango {status.porcentaje}% usado</Badge>}
        {status.alertaVencimiento && <Badge tone="yellow">Vence en {status.diasParaVencer} días</Badge>}
        <span className="ml-auto">{enlace}</span>
      </div>
      {status.motivoNoEmision && <p className="text-pale-red-fg">{status.motivoNoEmision}</p>}
      <dl className="grid gap-1 sm:grid-cols-2 sm:gap-x-8">
        {fila("CAI", status.codigo)}
        {fila("Próximo número", status.proximoNumero ?? "—")}
        {fila("Disponibles", `${status.disponibles} de ${status.total}`)}
        {fila("Fecha límite", status.fechaLimite.split("-").reverse().join("/"))}
      </dl>
      <p className="text-faint">
        El próximo número es una vista previa: si otra caja factura antes, la venta sale con el siguiente.
      </p>
    </div>
  );
}

const GROUP_META: Record<string, { label: string; Icon: React.ElementType }> = {
  EMPRESA:  { label: "Datos del negocio",  Icon: Building2 },
  MONEDA:   { label: "Moneda",              Icon: DollarSign },
  IMPUESTO: { label: "Impuesto",            Icon: ReceiptText },
  FACTURA:  { label: "Facturación",         Icon: Settings2 },
  SISTEMA:  { label: "Sistema",             Icon: MonitorSmartphone },
};

export default function ConfigurationPage() {
  const { data: settings, isLoading, error } = useSettings();
  const updateMutation = useUpdateSettings();
  const { data: caiStatus } = useEstadoCai("factura");

  // Estado local: copia editable de los valores
  const [values, setValues] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (settings) {
      const map: Record<string, string> = {};
      settings.forEach((s) => (map[s.key] = s.value));
      setValues(map);
      setDirty(false);
    }
  }, [settings]);

  const handleChange = (key: string, value: string) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  };

  const handleSave = async () => {
    if (!settings) return;
    // Solo lo que cambió: el servidor valida cada clave fiscal.
    const updates = settings
      .filter((s) => (values[s.key] ?? s.value) !== s.value)
      .map((s) => ({ key: s.key, value: values[s.key] ?? s.value }));
    if (updates.length === 0) {
      setDirty(false);
      return;
    }
    try {
      await updateMutation.mutateAsync(updates);
      toast.success("Configuración guardada exitosamente");
      setDirty(false);
    } catch (err: any) {
      toast.error(err?.response?.data?.error ?? "Error al guardar la configuración");
    }
  };

  if (isLoading) return <Loading />;
  if (error) {
    return (
      <EmptyState
        icon={<TriangleAlert className="h-5 w-5" strokeWidth={2} />}
        title="No se pudo cargar la configuración"
        description="La consulta al servidor falló. Revisa la conexión e intenta de nuevo."
      />
    );
  }

  // Agrupar settings por group
  const grouped: GroupedSettings = {};
  (settings ?? []).forEach((s) => {
    const g = s.group ?? "OTRO";
    if (!grouped[g]) grouped[g] = [];
    grouped[g].push(s);
  });

  const groupOrder = ["EMPRESA", "MONEDA", "IMPUESTO", "FACTURA", "SISTEMA"];
  const sortedGroups = [
    ...groupOrder.filter((g) => grouped[g]),
    ...Object.keys(grouped).filter((g) => !groupOrder.includes(g)),
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-8 pb-20 sm:pb-0">
      <div>
        <BackButton to="/mantenimientos" />
        <PageHeader
          eyebrow="Mantenimientos"
          title="Configuración"
          description="Parámetros generales del sistema. Los cambios se aplican a facturación, inventario y punto de venta."
          action={
            <Button
              variant="primary"
              onClick={handleSave}
              disabled={!dirty || updateMutation.isPending}
              icon={<Save className="h-4 w-4" strokeWidth={2} />}
              className="hidden sm:inline-flex"
            >
              {updateMutation.isPending ? "Guardando…" : "Guardar cambios"}
            </Button>
          }
        />
      </div>

      {sortedGroups.map((group) => {
        const meta = GROUP_META[group] ?? { label: group, Icon: Settings2 };
        const { Icon, label } = meta;
        return (
          <section key={group} className="overflow-hidden rounded-xl border border-line bg-surface">
            <div className="flex items-center gap-2.5 border-b border-line px-5 py-4">
              <Icon className="h-4 w-4 text-faint" strokeWidth={2} />
              <h2 className="text-heading font-semibold text-ink">{label}</h2>
            </div>

            {group === "FACTURA" && caiStatus && <CaiStatusPanel status={caiStatus} />}

            <div className="divide-y divide-line">
              {grouped[group].map((setting) => (
                <div
                  key={setting.key}
                  className="grid grid-cols-1 items-center gap-2 px-5 py-4 sm:grid-cols-2 sm:gap-6"
                >
                  <div className="min-w-0">
                    <p className="text-[13px] font-medium text-ink">{setting.name}</p>
                    {setting.description && (
                      <p className="mt-0.5 text-[12px] leading-snug text-muted">
                        {setting.description}
                      </p>
                    )}
                  </div>
                  <Input
                    type="text"
                    aria-label={setting.name}
                    value={values[setting.key] ?? ""}
                    onChange={(e) => handleChange(setting.key, e.target.value)}
                    placeholder={setting.name}
                  />
                </div>
              ))}
            </div>
          </section>
        );
      })}

      {/* Barra de guardado fija en móvil */}
      {dirty && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur-sm sm:hidden">
          <Button
            variant="primary"
            fullWidth
            onClick={handleSave}
            disabled={updateMutation.isPending}
            icon={<Save className="h-4 w-4" strokeWidth={2} />}
          >
            {updateMutation.isPending ? "Guardando…" : "Guardar cambios"}
          </Button>
        </div>
      )}
    </div>
  );
}
