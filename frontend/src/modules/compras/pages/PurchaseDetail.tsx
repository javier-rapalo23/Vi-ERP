import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { usePurchase, useUpdatePurchaseStatus, useRegisterPayment } from "../services/purchases.api";
import { useSettings } from "@/modules/mantenimientos/services/configuration.api";
import Loading from "@/shared/components/Loading";
import BackButton from "@/shared/components/BackButton";
import { toast } from "sonner";
import { Save, X, CreditCard, RefreshCw, TriangleAlert } from "lucide-react";
import { formatMoney } from "@/shared/lib/format";
import PageHeader from "@/shared/components/ui/PageHeader";
import Button from "@/shared/components/ui/Button";
import Badge from "@/shared/components/ui/Badge";
import Input from "@/shared/components/ui/Input";
import Select from "@/shared/components/ui/Select";
import EmptyState from "@/shared/components/ui/EmptyState";
import { Card, CardHeader, CardBody } from "@/shared/components/ui/Card";
import { Table, THead, TBody, TFoot, Tr, Th, Td } from "@/shared/components/ui/Table";
import { PURCHASE_STATUS, PAYMENT_METHOD_LABELS } from "../lib/purchaseStatus";

export default function PurchaseDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const purchaseId = parseInt(id ?? "0");

  const { data: purchase, isLoading, error } = usePurchase(purchaseId);
  const { data: settings } = useSettings();
  const updateStatusMutation = useUpdatePurchaseStatus();
  const registerPaymentMutation = useRegisterPayment();

  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [paymentReference, setPaymentReference] = useState("");
  const [showStatusForm, setShowStatusForm] = useState(false);
  const [newStatus, setNewStatus] = useState("");

  const currencySymbol = settings?.find((s) => s.key === "MONEDA_SIMBOLO")?.value ?? "$";

  const fmt = (n: number) => formatMoney(n, currencySymbol);

  const handleRegisterPayment = async () => {
    const amount = parseFloat(paymentAmount);
    if (!amount || amount <= 0) {
      toast.error("Ingresa un monto válido");
      return;
    }
    const balance = purchase?.accountsPayable?.balance ?? 0;
    if (amount > balance) {
      toast.error(`El monto no puede superar el saldo (${fmt(balance)})`);
      return;
    }
    try {
      await registerPaymentMutation.mutateAsync({
        purchaseId,
        data: { amount, paymentMethod, reference: paymentReference || undefined },
      });
      toast.success("Pago registrado exitosamente");
      setShowPaymentForm(false);
      setPaymentAmount("");
      setPaymentMethod("CASH");
      setPaymentReference("");
    } catch (err: any) {
      toast.error(err?.response?.data?.error ?? "Error al registrar pago");
    }
  };

  const handleUpdateStatus = async () => {
    if (!newStatus) return;
    try {
      await updateStatusMutation.mutateAsync({ id: purchaseId, status: newStatus });
      toast.success("Estado actualizado");
      setShowStatusForm(false);
      setNewStatus("");
    } catch (err: any) {
      toast.error(err?.response?.data?.error ?? "Error al actualizar estado");
    }
  };

  if (isLoading) return <Loading />;
  if (error || !purchase) {
    return (
      <EmptyState
        icon={<TriangleAlert className="h-5 w-5" strokeWidth={2} />}
        title="No se pudo cargar la compra"
        description="El registro no existe o la consulta al servidor falló."
        action={
          <Button variant="primary" onClick={() => navigate("/compras/lista")}>
            Volver a la lista
          </Button>
        }
      />
    );
  }

  const ap = purchase.accountsPayable;
  const status = PURCHASE_STATUS[purchase.status];

  const purchaseDate = new Date(purchase.date).toLocaleDateString("es-HN", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div>
        <BackButton to="/compras/lista" />
        <PageHeader
          eyebrow={`Compra · ${purchaseDate}`}
          title={`Compra #${purchase.id}`}
          action={
            <>
              <Badge tone={status.tone}>{status.label}</Badge>
              {purchase.status !== "PAID" && purchase.status !== "CANCELLED" && (
                <Button
                  size="sm"
                  onClick={() => {
                    setShowStatusForm(!showStatusForm);
                    setShowPaymentForm(false);
                  }}
                  icon={<RefreshCw className="h-3.5 w-3.5" strokeWidth={2} />}
                >
                  Estado
                </Button>
              )}
              {ap && ap.balance > 0 && (
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => {
                    setShowPaymentForm(!showPaymentForm);
                    setShowStatusForm(false);
                  }}
                  icon={<CreditCard className="h-3.5 w-3.5" strokeWidth={2} />}
                >
                  Registrar pago
                </Button>
              )}
            </>
          }
        />
      </div>

      {/* Cambiar estado (en línea) */}
      {showStatusForm && (
        <Card className="animate-scale-in">
          <CardBody className="flex flex-wrap items-end gap-3">
            <Select
              label="Nuevo estado"
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value)}
              className="min-w-[180px]"
            >
              <option value="">Seleccionar…</option>
              {Object.entries(PURCHASE_STATUS)
                .filter(([k]) => k !== purchase.status)
                .map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
            </Select>
            <div className="flex gap-2">
              <Button
                variant="primary"
                onClick={handleUpdateStatus}
                disabled={!newStatus || updateStatusMutation.isPending}
                icon={<Save className="h-4 w-4" strokeWidth={2} />}
              >
                {updateStatusMutation.isPending ? "Guardando…" : "Guardar"}
              </Button>
              <Button
                variant="ghost"
                onClick={() => setShowStatusForm(false)}
                icon={<X className="h-4 w-4" strokeWidth={2} />}
              >
                Cancelar
              </Button>
            </div>
          </CardBody>
        </Card>
      )}

      {/* Registrar pago (en línea) */}
      {showPaymentForm && (
        <Card className="animate-scale-in">
          <CardHeader
            eyebrow="Cuenta por pagar"
            title="Registrar pago"
            action={
              <span className="tabular text-[13px] text-muted">
                Saldo {fmt(ap?.balance ?? 0)}
              </span>
            }
          />
          <CardBody className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Input
                label="Monto"
                type="number"
                min="0.01"
                step="0.01"
                placeholder="0.00"
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
              />
              <Select
                label="Método"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
              >
                {Object.entries(PAYMENT_METHOD_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </Select>
              <Input
                label="Referencia"
                type="text"
                placeholder="Nº cheque, transferencia…"
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
              />
            </div>
            <div className="flex gap-2">
              <Button
                variant="primary"
                onClick={handleRegisterPayment}
                disabled={registerPaymentMutation.isPending}
                icon={<Save className="h-4 w-4" strokeWidth={2} />}
              >
                {registerPaymentMutation.isPending ? "Guardando…" : "Confirmar pago"}
              </Button>
              <Button
                variant="ghost"
                onClick={() => setShowPaymentForm(false)}
                icon={<X className="h-4 w-4" strokeWidth={2} />}
              >
                Cancelar
              </Button>
            </div>
          </CardBody>
        </Card>
      )}

      {/* Información general */}
      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-line bg-surface px-5 py-4">
          <dt className="eyebrow">Proveedor</dt>
          <dd className="mt-2 font-medium text-ink">{purchase.supplier.name}</dd>
        </div>
        <div className="rounded-xl border border-line bg-surface px-5 py-4">
          <dt className="eyebrow">Vencimiento</dt>
          <dd className="tabular mt-2 font-medium text-ink">
            {new Date(purchase.dueDate).toLocaleDateString("es-HN")}
          </dd>
        </div>
        <div className="rounded-xl border border-line bg-surface px-5 py-4">
          <dt className="eyebrow">Total</dt>
          <dd className="tabular mt-2 text-[1.375rem] font-semibold leading-none tracking-[-0.025em] text-ink">
            {fmt(purchase.total)}
          </dd>
        </div>
      </dl>

      {/* Detalle de productos */}
      <section className="space-y-3">
        <h2 className="eyebrow">Productos</h2>
        <Table>
          <THead>
            <Tr>
              <Th>Código</Th>
              <Th>Producto</Th>
              <Th align="right">Cantidad</Th>
              <Th align="right">Precio unit.</Th>
              <Th align="right">Subtotal</Th>
            </Tr>
          </THead>
          <TBody>
            {purchase.details.map((d) => (
              <Tr key={d.id}>
                <Td className="font-mono text-[12px] text-faint">{d.product.code}</Td>
                <Td strong>{d.product.name}</Td>
                <Td numeric>{d.quantity}</Td>
                <Td numeric>{fmt(d.unitPrice)}</Td>
                <Td numeric className="font-semibold text-ink">
                  {fmt(d.quantity * d.unitPrice)}
                </Td>
              </Tr>
            ))}
          </TBody>
          <TFoot>
            <Tr>
              <Td colSpan={4} align="right" className="eyebrow">
                Total
              </Td>
              <Td numeric className="text-[15px] font-semibold text-ink">
                {fmt(purchase.total)}
              </Td>
            </Tr>
          </TFoot>
        </Table>
      </section>

      {/* Cuenta por pagar */}
      {ap && (
        <Card>
          <CardHeader eyebrow="Contabilidad" title="Cuenta por pagar" />

          <dl className="grid grid-cols-3 divide-x divide-line border-b border-line">
            <div className="px-5 py-4">
              <dt className="eyebrow">Total</dt>
              <dd className="tabular mt-2 text-lg font-semibold leading-none tracking-[-0.02em] text-ink">
                {fmt(ap.totalAmount)}
              </dd>
            </div>
            <div className="px-5 py-4">
              <dt className="eyebrow">Pagado</dt>
              <dd className="tabular mt-2 text-lg font-semibold leading-none tracking-[-0.02em] text-ink">
                {fmt(ap.paidAmount)}
              </dd>
            </div>
            <div className="px-5 py-4">
              <dt className="eyebrow">Saldo</dt>
              <dd
                className={`tabular mt-2 text-lg font-semibold leading-none tracking-[-0.02em] ${
                  ap.balance > 0 ? "text-pale-red-fg" : "text-ink"
                }`}
              >
                {fmt(ap.balance)}
              </dd>
            </div>
          </dl>

          {ap.payments && ap.payments.length > 0 ? (
            <div>
              <p className="eyebrow px-5 pb-2 pt-4">Historial de pagos</p>
              <Table containerClassName="rounded-none border-0 border-t border-line">
                <THead>
                  <Tr>
                    <Th>Fecha</Th>
                    <Th>Método</Th>
                    <Th>Referencia</Th>
                    <Th align="right">Monto</Th>
                  </Tr>
                </THead>
                <TBody>
                  {ap.payments.map((p) => (
                    <Tr key={p.id}>
                      <Td className="tabular" muted>
                        {new Date(p.date).toLocaleDateString("es-HN")}
                      </Td>
                      <Td>{PAYMENT_METHOD_LABELS[p.paymentMethod] ?? p.paymentMethod}</Td>
                      <Td muted>{p.reference ?? "—"}</Td>
                      <Td numeric className="font-semibold text-ink">
                        {fmt(p.amount)}
                      </Td>
                    </Tr>
                  ))}
                </TBody>
              </Table>
            </div>
          ) : (
            <p className="px-5 py-8 text-center text-[13px] text-muted">Sin pagos registrados.</p>
          )}
        </Card>
      )}
    </div>
  );
}
