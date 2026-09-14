import { useSettings, useUpdateSettings, type Setting } from "../services/configuration.api";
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

type GroupedSettings = Record<string, Setting[]>;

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
    const updates = settings.map((s) => ({ key: s.key, value: values[s.key] ?? s.value }));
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
