import { useState } from "react";
import { toast } from "sonner";
import { FileBadge, Pencil, Plus, Power, Trash2, TriangleAlert } from "lucide-react";
import BackButton from "@/shared/components/BackButton";
import Loading from "@/shared/components/Loading";
import PageHeader from "@/shared/components/ui/PageHeader";
import Button from "@/shared/components/ui/Button";
import Input from "@/shared/components/ui/Input";
import Select from "@/shared/components/ui/Select";
import Textarea from "@/shared/components/ui/Textarea";
import Modal from "@/shared/components/ui/Modal";
import Badge from "@/shared/components/ui/Badge";
import EmptyState from "@/shared/components/ui/EmptyState";
import {
  TIPOS_DOCUMENTO_CAI,
  formatearNumeroFiscal,
  useActualizarCai,
  useCais,
  useCrearCai,
  useEliminarCai,
  type Cai,
  type CaiAlta,
  type CaiCambio,
  type ModoCai,
  type TipoDocumentoCai,
} from "../services/cai.api";

/** `YYYY-MM-DD` → `DD/MM/YYYY` sin pasar por `Date` (no se corre de día por la zona horaria). */
function fechaCorta(fecha: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : fecha;
}

function mensajeDeError(err: unknown, porOmision: string) {
  const data = (err as { response?: { data?: { error?: string } } })?.response?.data;
  return data?.error ?? porOmision;
}

/** El CAI ya consumió números: su numeración queda fija (FIS-CAI-04). */
function caiUsado(cai: Cai) {
  return (cai.documentos ?? 0) > 0 || cai.usados > 0;
}

type Formulario = {
  tipoDocumento: TipoDocumentoCai;
  codigo: string;
  codigoEstablecimiento: string;
  codigoPuntoEmision: string;
  codigoTipoDocumento: string;
  rangoDesde: string;
  rangoHasta: string;
  fechaLimite: string;
  modo: ModoCai;
  alertaPorcentaje: string;
  alertaDiasPrevios: string;
  notas: string;
};

const FORMULARIO_VACIO: Formulario = {
  tipoDocumento: "factura",
  codigo: "",
  codigoEstablecimiento: "001",
  codigoPuntoEmision: "001",
  codigoTipoDocumento: "01",
  rangoDesde: "1",
  rangoHasta: "",
  fechaLimite: "",
  modo: "SISTEMA",
  alertaPorcentaje: "80",
  alertaDiasPrevios: "30",
  notas: "",
};

function formularioDe(cai: Cai): Formulario {
  return {
    tipoDocumento: cai.tipoDocumento,
    codigo: cai.codigo,
    codigoEstablecimiento: cai.codigoEstablecimiento,
    codigoPuntoEmision: cai.codigoPuntoEmision,
    codigoTipoDocumento: cai.codigoTipoDocumento,
    rangoDesde: String(cai.rangoDesde),
    rangoHasta: String(cai.rangoHasta),
    fechaLimite: cai.fechaLimite,
    modo: cai.modo,
    alertaPorcentaje: String(cai.alertaPorcentaje),
    alertaDiasPrevios: String(cai.alertaDiasPrevios),
    notas: cai.notas ?? "",
  };
}

/** FIS-CAI-09: cómo quedarán el primer y el último número, o por qué todavía no se puede saber. */
function vistaPreviaNumeros(f: Formulario) {
  const desde = Number(f.rangoDesde);
  const hasta = Number(f.rangoHasta);
  if (!/^\d{3}$/.test(f.codigoEstablecimiento) || !/^\d{3}$/.test(f.codigoPuntoEmision)) return null;
  if (!/^\d{2}$/.test(f.codigoTipoDocumento) || !Number.isInteger(desde) || desde < 1) return null;
  const numero = (n: number) =>
    formatearNumeroFiscal(f.codigoEstablecimiento, f.codigoPuntoEmision, f.codigoTipoDocumento, n);
  return {
    primero: numero(desde),
    ultimo: Number.isInteger(hasta) && hasta >= desde ? numero(hasta) : null,
  };
}

function CaiFormModal({
  cai,
  open,
  onClose,
}: {
  cai: Cai | null;
  open: boolean;
  onClose: () => void;
}) {
  const crear = useCrearCai();
  const actualizar = useActualizarCai();
  const [f, setF] = useState<Formulario>(() => (cai ? formularioDe(cai) : FORMULARIO_VACIO));
  const numeracionFija = cai ? caiUsado(cai) : false;
  const previa = vistaPreviaNumeros(f);
  const guardando = crear.isPending || actualizar.isPending;

  const set = (campo: keyof Formulario) => (e: { target: { value: string } }) =>
    setF((prev) => ({ ...prev, [campo]: e.target.value }));

  const guardar = async () => {
    const datos: CaiAlta = {
      tipoDocumento: f.tipoDocumento,
      codigo: f.codigo.trim(),
      codigoEstablecimiento: f.codigoEstablecimiento.trim(),
      codigoPuntoEmision: f.codigoPuntoEmision.trim(),
      codigoTipoDocumento: f.codigoTipoDocumento.trim(),
      rangoDesde: Number(f.rangoDesde),
      rangoHasta: Number(f.rangoHasta),
      fechaLimite: f.fechaLimite,
      modo: f.modo,
      alertaPorcentaje: Number(f.alertaPorcentaje),
      alertaDiasPrevios: Number(f.alertaDiasPrevios),
      notas: f.notas.trim() || null,
    };
    try {
      if (cai) {
        // Solo lo que cambió: con números usados, la numeración ni se envía (FIS-CAI-04).
        const original = formularioDe(cai);
        // El tipo de documento no se edita: para otro tipo se da de alta otro CAI.
        const cambios = Object.fromEntries(
          Object.entries(datos).filter(([campo, valor]) => {
            if (campo === "tipoDocumento") return false;
            const antes = original[campo as keyof Formulario];
            return String(valor ?? "") !== String(antes ?? "");
          })
        ) as CaiCambio;
        if (Object.keys(cambios).length === 0) {
          onClose();
          return;
        }
        await actualizar.mutateAsync({ id: cai.id, cambios });
        toast.success("CAI actualizado");
      } else {
        await crear.mutateAsync(datos);
        toast.success("CAI dado de alta y activado");
      }
      onClose();
    } catch (err) {
      toast.error(mensajeDeError(err, "No se pudo guardar el CAI"));
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      eyebrow="Autorización del SAR"
      title={cai ? `Editar CAI de ${cai.tipoDocumentoEtiqueta.toLowerCase()}` : "Nuevo CAI"}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose} disabled={guardando}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={guardar} disabled={guardando}>
            {guardando ? "Guardando…" : cai ? "Guardar cambios" : "Dar de alta"}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {!cai && (
          <p className="text-[12px] text-muted">
            Al darlo de alta queda activo y desactiva el CAI activo del mismo tipo.
          </p>
        )}
        {numeracionFija && (
          <p className="rounded-md border border-line bg-surface-2 px-3 py-2 text-[12px] text-muted">
            Este CAI ya usó números: su código, establecimiento, punto, tipo y rango no se pueden cambiar.
            Para una autorización nueva, dé de alta otro CAI.
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Tipo de documento" value={f.tipoDocumento} onChange={set("tipoDocumento")} disabled={!!cai}>
            {TIPOS_DOCUMENTO_CAI.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </Select>
          <Select
            label="Numeración"
            value={f.modo}
            onChange={set("modo")}
            hint={f.modo === "TALONARIO" ? "El cajero teclea el número impreso del talonario." : "El sistema asigna el siguiente número."}
          >
            <option value="SISTEMA">Sistema</option>
            <option value="TALONARIO">Talonario</option>
          </Select>
        </div>

        <Input label="CAI" value={f.codigo} onChange={set("codigo")} disabled={numeracionFija} placeholder="Como aparece en la autorización" />

        <div className="grid gap-4 sm:grid-cols-3">
          <Input label="Establecimiento" value={f.codigoEstablecimiento} onChange={set("codigoEstablecimiento")} disabled={numeracionFija} maxLength={3} inputMode="numeric" />
          <Input label="Punto de emisión" value={f.codigoPuntoEmision} onChange={set("codigoPuntoEmision")} disabled={numeracionFija} maxLength={3} inputMode="numeric" />
          <Input label="Tipo (TT)" value={f.codigoTipoDocumento} onChange={set("codigoTipoDocumento")} disabled={numeracionFija} maxLength={2} inputMode="numeric" />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Input label="Rango desde" type="number" min={1} value={f.rangoDesde} onChange={set("rangoDesde")} disabled={numeracionFija} />
          <Input label="Rango hasta" type="number" min={1} value={f.rangoHasta} onChange={set("rangoHasta")} disabled={numeracionFija} />
          <Input label="Fecha límite de emisión" type="date" value={f.fechaLimite} onChange={set("fechaLimite")} hint="Ese día todavía se puede emitir." />
        </div>

        <div className="rounded-md border border-line bg-surface-2 px-3 py-2.5 text-[12px]">
          <p className="eyebrow mb-1">Así quedará la numeración</p>
          {previa ? (
            <p className="tabular text-ink">
              {previa.primero}
              {previa.ultimo && <span className="text-muted"> … {previa.ultimo}</span>}
            </p>
          ) : (
            <p className="text-muted">Complete establecimiento (3 dígitos), punto (3), tipo (2) y el inicio del rango.</p>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Avisar al consumir (%)" type="number" min={1} max={100} value={f.alertaPorcentaje} onChange={set("alertaPorcentaje")} />
          <Input label="Avisar días antes del vencimiento" type="number" min={0} max={365} value={f.alertaDiasPrevios} onChange={set("alertaDiasPrevios")} />
        </div>

        <Textarea label="Notas" value={f.notas} onChange={set("notas")} rows={2} />
      </div>
    </Modal>
  );
}

function CaiCard({ cai, onEditar }: { cai: Cai; onEditar: () => void }) {
  const actualizar = useActualizarCai();
  const eliminar = useEliminarCai();
  const activo = cai.estado === "activo";

  const cambiarEstado = async () => {
    const accion = activo ? "desactivar" : "activar";
    const aviso = activo
      ? "Sin CAI activo no se puede emitir este tipo de documento."
      : "Se desactivará el CAI activo del mismo tipo.";
    if (!window.confirm(`¿${accion[0].toUpperCase()}${accion.slice(1)} el CAI ${cai.codigo}? ${aviso}`)) return;
    try {
      await actualizar.mutateAsync({ id: cai.id, cambios: { estado: activo ? "inactivo" : "activo" } });
      toast.success(activo ? "CAI desactivado" : "CAI activado");
    } catch (err) {
      toast.error(mensajeDeError(err, `No se pudo ${accion} el CAI`));
    }
  };

  const borrar = async () => {
    if (!window.confirm(`¿Eliminar el CAI ${cai.codigo}? Solo se puede si no usó ningún número.`)) return;
    try {
      await eliminar.mutateAsync(cai.id);
      toast.success("CAI eliminado");
    } catch (err) {
      toast.error(mensajeDeError(err, "No se pudo eliminar el CAI"));
    }
  };

  const fila = (label: string, value: React.ReactNode) => (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className="tabular text-right font-medium text-ink">{value}</dd>
    </div>
  );

  return (
    <section className="overflow-hidden rounded-xl border border-line bg-surface">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
        <div className="min-w-0">
          <p className="eyebrow">{cai.tipoDocumentoEtiqueta}</p>
          <h2 className="mt-0.5 break-all text-heading font-semibold text-ink">{cai.codigo}</h2>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {activo ? <Badge tone="blue">Activo</Badge> : <Badge>Inactivo</Badge>}
          {activo && (cai.puedeEmitir ? <Badge tone="green">Emitiendo</Badge> : <Badge tone="red">No emite</Badge>)}
          {cai.alertaRango && !cai.agotado && <Badge tone="yellow">Rango {cai.porcentaje}% usado</Badge>}
          {cai.alertaVencimiento && <Badge tone="yellow">Vence en {cai.diasParaVencer} días</Badge>}
        </div>
      </div>

      <div className="space-y-3 px-5 py-4 text-[12px]">
        {activo && cai.motivoNoEmision && <p className="text-pale-red-fg">{cai.motivoNoEmision}</p>}
        <dl className="grid gap-1 sm:grid-cols-2 sm:gap-x-8">
          {fila("Próximo número", cai.proximoNumero ?? (cai.modo === "TALONARIO" && cai.puedeEmitir ? "Lo teclea el cajero" : "—"))}
          {fila("Disponibles", `${cai.disponibles} de ${cai.total}`)}
          {fila("Rango", `${cai.numeroDesde} a ${cai.numeroHasta}`)}
          {fila("Fecha límite", fechaCorta(cai.fechaLimite))}
          {fila("Numeración", cai.modo === "TALONARIO" ? "Talonario" : "Sistema")}
          {fila("Documentos emitidos", cai.documentos ?? "—")}
        </dl>
        {cai.notas && <p className="text-muted">{cai.notas}</p>}
      </div>

      <div className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-3">
        <Button size="sm" variant="ghost" icon={<Pencil className="h-3.5 w-3.5" strokeWidth={2} />} onClick={onEditar}>
          Editar
        </Button>
        <Button
          size="sm"
          variant="ghost"
          icon={<Power className="h-3.5 w-3.5" strokeWidth={2} />}
          onClick={cambiarEstado}
          disabled={actualizar.isPending}
        >
          {activo ? "Desactivar" : "Activar"}
        </Button>
        <Button
          size="sm"
          variant="danger"
          icon={<Trash2 className="h-3.5 w-3.5" strokeWidth={2} />}
          onClick={borrar}
          disabled={eliminar.isPending}
        >
          Eliminar
        </Button>
      </div>
    </section>
  );
}

export default function CaiPage() {
  const { data: cais, isLoading, error } = useCais();
  // `null`: cerrado; `"nuevo"`: alta; un CAI: edición.
  const [editando, setEditando] = useState<Cai | "nuevo" | null>(null);

  if (isLoading) return <Loading />;
  if (error) {
    return (
      <EmptyState
        icon={<TriangleAlert className="h-5 w-5" strokeWidth={2} />}
        title="No se pudieron cargar los CAI"
        description="La consulta al servidor falló. Revisa la conexión e intenta de nuevo."
      />
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <BackButton to="/mantenimientos" />
        <PageHeader
          eyebrow="Mantenimientos"
          title="CAI"
          description="Autorizaciones de numeración del SAR. Solo puede haber un CAI activo por tipo de documento."
          action={
            <Button variant="primary" icon={<Plus className="h-4 w-4" strokeWidth={2} />} onClick={() => setEditando("nuevo")}>
              Nuevo CAI
            </Button>
          }
        />
      </div>

      {(cais ?? []).length === 0 ? (
        <EmptyState
          icon={<FileBadge className="h-5 w-5" strokeWidth={2} />}
          title="No hay CAI cargados"
          description="Sin un CAI activo de factura no se puede vender. Cargue la autorización del SAR."
        />
      ) : (
        <div className="space-y-4">
          {(cais ?? []).map((cai) => (
            <CaiCard key={cai.id} cai={cai} onEditar={() => setEditando(cai)} />
          ))}
        </div>
      )}

      {editando && (
        <CaiFormModal
          key={editando === "nuevo" ? "nuevo" : editando.id}
          cai={editando === "nuevo" ? null : editando}
          open
          onClose={() => setEditando(null)}
        />
      )}
    </div>
  );
}
