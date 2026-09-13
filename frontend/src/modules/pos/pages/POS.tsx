import { useState, useRef, useEffect } from "react";
import { useRegistrarVenta } from "../services/pos.api";
import { useSettings } from "@/modules/mantenimientos/services/configuration.api";
import { useClientes } from "@/modules/ventas/services/clientes.api";
import { useCurrentShift } from "@/modules/ventas/services/shifts.api";
import ShiftStatusCard from "@/modules/ventas/components/ShiftStatusCard";
import OpenShiftDialog from "@/modules/ventas/components/OpenShiftDialog";
import CloseShiftDialog from "@/modules/ventas/components/CloseShiftDialog";
import { toast } from "sonner";
import api from "@/shared/api/axios";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Search, Plus, Minus, Trash2, ShoppingCart, CreditCard, ChevronDown,
  Banknote, ArrowLeftRight, Printer, TriangleAlert, PackageSearch,
} from "lucide-react";
import Button from "@/shared/components/ui/Button";
import Badge from "@/shared/components/ui/Badge";
import Modal from "@/shared/components/ui/Modal";
import Skeleton from "@/shared/components/ui/Skeleton";
import EmptyState from "@/shared/components/ui/EmptyState";
import { Card, CardHeader, CardBody } from "@/shared/components/ui/Card";
import { formatMoney } from "@/shared/lib/format";

type Item = {
  id: number;
  cantidad: number;
  price: number;
  name: string;
  code?: string;
  barcode?: string | null;
  stock?: number;
};

type InvoiceItem = {
  productId: number;
  name: string;
  code?: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
};

type InvoiceData = {
  saleId: number;
  invoiceNumber: string;
  invoiceFormat: "TICKET" | "PDF";
  date: string;
  paymentMethod: "CASH" | "TRANSFER" | "CARD";
  customerName: string;
  customerPhone?: string | null;
  customerEmail?: string | null;
  companyName: string;
  companyRtn?: string;
  companyAddress?: string;
  companyPhone?: string;
  fiscalCai?: string;
  fiscalValidUntil?: string;
  items: InvoiceItem[];
  subtotal: number;
  taxName: string;
  taxRate: number;
  taxAmount: number;
  total: number;
  currencySymbol: string;
  currencyName: string;
};

// Presentacion de los metodos de pago y atajos: fuera del componente,
// no dependen del estado y no deben recrearse en cada render.
const PAYMENT_METHODS = [
  { value: "CASH" as const, label: "Efectivo", Icon: Banknote },
  { value: "TRANSFER" as const, label: "Transfer.", Icon: ArrowLeftRight },
  { value: "CARD" as const, label: "Tarjeta", Icon: CreditCard },
];

const SHORTCUTS = [
  { keys: ["Ctrl", "B"], label: "Codigo de barras" },
  { keys: ["Ctrl", "F"], label: "Buscar" },
  { keys: ["Ctrl", "1-3"], label: "Pago" },
  { keys: ["Ctrl", "Enter"], label: "Cobrar" },
  { keys: ["Ctrl", "Supr"], label: "Limpiar" },
];

export default function POS() {
  const [items, setItems] = useState<Item[]>([]);
  const [query, setQuery] = useState("");
  const [barcodeQuery, setBarcodeQuery] = useState("");
  const [lastInvoice, setLastInvoice] = useState<InvoiceData | null>(null);
  const [customerQuery, setCustomerQuery] = useState("");
  const [customerDropdownOpen, setCustomerDropdownOpen] = useState(false);
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<"CASH" | "TRANSFER" | "CARD">("CASH");
  const [openShiftDialogOpen, setOpenShiftDialogOpen] = useState(false);
  const [closeShiftDialogOpen, setCloseShiftDialogOpen] = useState(false);
  const [chargeModalOpen, setChargeModalOpen] = useState(false);
  const chargeResolveRef = useRef<((value: boolean) => void) | null>(null);
  const chargeModalOpenRef = useRef(false);
  const customerRef = useRef<HTMLDivElement>(null);
  const barcodeInputRef = useRef<HTMLInputElement>(null);
  const productSearchInputRef = useRef<HTMLInputElement>(null);
  const scannerBufferRef = useRef("");
  const scannerLastKeyAtRef = useRef(0);
  const scannerResetTimerRef = useRef<number | null>(null);
  const queryClient = useQueryClient();
  const registrar = useRegistrarVenta();
  const { data: settings = [] } = useSettings();
  const { data: clientes = [], isLoading: isLoadingClientes } = useClientes();
  const { data: currentShift, isLoading: isLoadingShift } = useCurrentShift();

  function isTypingTarget(target: EventTarget | null) {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName.toLowerCase();
    return tag === "input" || tag === "textarea" || tag === "select" || target.isContentEditable;
  }

  function focusBarcodeInput(selectText = false) {
    barcodeInputRef.current?.focus();
    if (selectText) {
      barcodeInputRef.current?.select();
    }
  }

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (customerRef.current && !customerRef.current.contains(e.target as Node)) {
        setCustomerDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    function handleKeyboardShortcuts(e: KeyboardEvent) {
      if (registrar.isPending) return;

      const lowerKey = e.key.toLowerCase();
      const typingTarget = isTypingTarget(e.target);

      if (e.ctrlKey && lowerKey === "b") {
        e.preventDefault();
        focusBarcodeInput(true);
        return;
      }

      if (e.ctrlKey && lowerKey === "f") {
        e.preventDefault();
        productSearchInputRef.current?.focus();
        productSearchInputRef.current?.select();
        return;
      }

      if (e.ctrlKey && lowerKey === "1") {
        e.preventDefault();
        setPaymentMethod("CASH");
        return;
      }

      if (e.ctrlKey && lowerKey === "2") {
        e.preventDefault();
        setPaymentMethod("TRANSFER");
        return;
      }

      if (e.ctrlKey && lowerKey === "3") {
        e.preventDefault();
        setPaymentMethod("CARD");
        return;
      }

      if (e.ctrlKey && e.key === "Enter") {
        e.preventDefault();
        if (items.length > 0 && selectedCustomerId && !chargeModalOpenRef.current) {
          void cobrar();
        }
        return;
      }

      if (e.ctrlKey && e.key === "Delete") {
        e.preventDefault();
        if (items.length > 0) {
          setItems([]);
          toast.success("Carrito limpiado");
        }
        return;
      }

      if (e.key === "Escape") {
        if (chargeModalOpenRef.current) {
          handleConfirmModal(false);
          return;
        }
        setCustomerDropdownOpen(false);
        if (!typingTarget) {
          setQuery("");
          setBarcodeQuery("");
        }
      }
    }

    window.addEventListener("keydown", handleKeyboardShortcuts);
    return () => window.removeEventListener("keydown", handleKeyboardShortcuts);
  }, [items.length, selectedCustomerId, registrar.isPending]);

  useEffect(() => {
    const SCANNER_MAX_KEY_GAP_MS = 45;
    const SCANNER_CLEAR_MS = 120;
    const SCANNER_MIN_LENGTH = 4;

    function clearScannerBuffer() {
      scannerBufferRef.current = "";
      if (scannerResetTimerRef.current) {
        window.clearTimeout(scannerResetTimerRef.current);
        scannerResetTimerRef.current = null;
      }
    }

    function scheduleScannerBufferClear() {
      if (scannerResetTimerRef.current) {
        window.clearTimeout(scannerResetTimerRef.current);
      }
      scannerResetTimerRef.current = window.setTimeout(() => {
        scannerBufferRef.current = "";
        scannerResetTimerRef.current = null;
      }, SCANNER_CLEAR_MS);
    }

    function handleScannerInput(e: KeyboardEvent) {
      if (registrar.isPending) return;
      if (e.ctrlKey || e.altKey || e.metaKey) return;

      const typingTarget = isTypingTarget(e.target);
      if (typingTarget) return;

      const now = Date.now();
      const lastGap = now - scannerLastKeyAtRef.current;

      if (e.key === "Enter") {
        const candidate = scannerBufferRef.current.trim();
        if (candidate.length >= SCANNER_MIN_LENGTH) {
          e.preventDefault();
          addByBarcode(candidate);
        }
        clearScannerBuffer();
        return;
      }

      if (e.key.length !== 1) return;

      if (lastGap > SCANNER_MAX_KEY_GAP_MS) {
        scannerBufferRef.current = "";
      }

      scannerBufferRef.current += e.key;
      scannerLastKeyAtRef.current = now;
      scheduleScannerBufferClear();
    }

    window.addEventListener("keydown", handleScannerInput);
    return () => {
      window.removeEventListener("keydown", handleScannerInput);
      if (scannerResetTimerRef.current) {
        window.clearTimeout(scannerResetTimerRef.current);
      }
    };
  }, [registrar.isPending]);

  // Cargar productos reales desde la API
  const { data: productos = [], isLoading, isError, refetch: refetchProductos } = useQuery<Item[], Error>({
    queryKey: ["productos"],
    queryFn: async () => {
      const res = await api.get("/productos");
      // Mapear a Item con cantidad por defecto 1 y validar campos
      return (res.data || [])
        .filter((p: any) => p && p.id && p.name && typeof p.price === 'number')
        .map((p: any) => ({
          id: p.id,
          name: p.name,
          code: String(p.code || ""),
          barcode: p.barcode ? String(p.barcode) : null,
          price: p.price,
          cantidad: 1,
          stock: Number(p.stock ?? p.cantidad ?? 0),
        } as Item));
    },
  });

  const total = items.reduce((acc, i) => acc + i.cantidad * i.price, 0);

  const settingsMap = settings.reduce<Record<string, string>>((acc, setting) => {
    acc[setting.key] = setting.value;
    return acc;
  }, {});

  const taxName = settingsMap.IMPUESTO_NOMBRE?.trim() || "ISV";
  const rawTaxRate = Number(settingsMap.IMPUESTO_TASA);
  const taxRate = Number.isFinite(rawTaxRate) ? rawTaxRate : 15;
  const taxDecimal = taxRate / 100;
  const taxAmount = total * taxDecimal;
  const grandTotal = total + taxAmount;

  const currencySymbol = settingsMap.MONEDA_SIMBOLO?.trim() || "$";
  const currencyName = settingsMap.MONEDA_NOMBRE?.trim() || "Dolar";
  const selectedCustomer = clientes.find((cliente) => cliente.id === selectedCustomerId) ?? null;

  function resolveSaleErrorMessage(error: any) {
    const apiError = String(error?.response?.data?.error || "").toLowerCase();

    if (apiError.includes("stock") || apiError.includes("insuficiente")) {
      return "No se pudo completar el cobro por falta de stock. Revisa cantidades y vuelve a intentar.";
    }

    if (apiError.includes("cliente")) {
      return "No se pudo completar el cobro porque el cliente no es valido. Selecciona un cliente e intenta de nuevo.";
    }

    if (apiError.includes("turno") || apiError.includes("caja")) {
      return "No hay una caja activa para cobrar. Abre turno e intenta nuevamente.";
    }

    if (error?.code === "ECONNABORTED" || !error?.response) {
      return "No hay conexion con el servidor. Verifica internet/red local e intenta nuevamente.";
    }

    return error?.response?.data?.error ?? "No se pudo registrar la venta. Intenta nuevamente.";
  }

  function confirmCharge(): Promise<boolean> {
    return new Promise((resolve) => {
      chargeResolveRef.current = resolve;
      chargeModalOpenRef.current = true;
      setChargeModalOpen(true);
    });
  }

  function handleConfirmModal(confirmed: boolean) {
    chargeModalOpenRef.current = false;
    setChargeModalOpen(false);
    chargeResolveRef.current?.(confirmed);
    chargeResolveRef.current = null;
  }

  function getInCartQty(productId: number) {
    return items.find((item) => item.id === productId)?.cantidad ?? 0;
  }

  function getAvailableStock(product: Item) {
    if (typeof product.stock !== "number") return Number.POSITIVE_INFINITY;
    return Math.max(0, product.stock - getInCartQty(product.id));
  }

  function addProduct(p: Item) {
    if (getAvailableStock(p) <= 0) {
      toast.error(`Sin stock para ${p.name}. Ajusta cantidades o actualiza inventario.`);
      return;
    }

    setItems((s) => {
      const found = s.find((x) => x.id === p.id);
      if (found) {
        return s.map((x) => (x.id === p.id ? { ...x, cantidad: x.cantidad + 1 } : x));
      }
      return [...s, { ...p }];
    });
  }

  function addByBarcode(scannedCode?: string) {
    const normalizedCode = (scannedCode ?? barcodeQuery).trim().toLowerCase();

    if (!normalizedCode) {
      toast.error("Ingresa o escanea un código de barras");
      focusBarcodeInput(true);
      return;
    }

    const found = (productos as Item[]).find((p) => {
      const barcodeValue = String(p.barcode || "").trim().toLowerCase();
      const productCodeValue = String(p.code || "").trim().toLowerCase();
      return barcodeValue === normalizedCode || productCodeValue === normalizedCode;
    });

    if (!found) {
      toast.error("No se encontró un producto con ese código");
      focusBarcodeInput(true);
      return;
    }

    addProduct(found);
    setBarcodeQuery("");
    focusBarcodeInput();
  }

  function updateQty(index: number, qty: number) {
    if (qty <= 0) return removeItem(index);

    const item = items[index];
    const maxQty = typeof item?.stock === "number" ? item.stock : Number.POSITIVE_INFINITY;
    const safeQty = Math.min(qty, maxQty);

    if (qty > maxQty) {
      toast.error(`Stock disponible para ${item.name}: ${maxQty}. Se ajusto la cantidad automaticamente.`);
    }

    setItems((s) => s.map((it, i) => (i === index ? { ...it, cantidad: safeQty } : it)));
  }

  function removeItem(index: number) {
    setItems((s) => s.filter((_, i) => i !== index));
  }

  function escapeHtml(value: string) {
    return value
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function paymentMethodLabel(method: "CASH" | "TRANSFER" | "CARD") {
    if (method === "TRANSFER") return "Transferencia";
    if (method === "CARD") return "Tarjeta";
    return "Efectivo";
  }

  function printInvoice(invoice: InvoiceData) {
    const printWindow = window.open("", "_blank", "width=900,height=700");

    if (!printWindow) {
      toast.error("No se pudo abrir la ventana de impresión");
      return;
    }

    const invoiceRows = invoice.items
      .map(
        (item) => `
          <tr>
            <td style="padding:8px;border-bottom:1px solid #e2e8f0;">${escapeHtml(item.name)}</td>
            <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:center;">${escapeHtml(item.code || "-")}</td>
            <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:center;">${item.quantity}</td>
            <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">${invoice.currencySymbol}${item.unitPrice.toFixed(2)}</td>
            <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">${invoice.currencySymbol}${item.lineTotal.toFixed(2)}</td>
          </tr>
        `
      )
      .join("");

    const companyName = invoice.companyName;
    const companyAddress = invoice.companyAddress || "";
    const companyPhone = invoice.companyPhone || "";
    const isTicket = invoice.invoiceFormat === "TICKET";

    const printContent = `
      <!doctype html>
      <html lang="es">
        <head>
          <meta charset="utf-8" />
          <title>Factura ${escapeHtml(invoice.invoiceNumber)}</title>
          <style>
            @page { size: ${isTicket ? "80mm auto" : "A4"}; margin: ${isTicket ? "8mm" : "16mm"}; }
            body { font-family: Arial, sans-serif; margin: ${isTicket ? "0" : "24px"}; color: #0f172a; max-width: ${isTicket ? "78mm" : "none"}; }
            h1 { margin: 0; font-size: 24px; }
            .muted { color: #475569; }
            .row { display: flex; justify-content: space-between; gap: 12px; margin-top: 8px; }
            table { width: 100%; border-collapse: collapse; margin-top: 16px; }
            .totals { margin-top: 16px; margin-left: ${isTicket ? "0" : "auto"}; width: ${isTicket ? "100%" : "320px"}; }
            .totals .line { display: flex; justify-content: space-between; padding: 4px 0; }
            .totals .strong { font-weight: 700; font-size: 18px; border-top: 1px solid #cbd5e1; margin-top: 6px; padding-top: 8px; }
          </style>
        </head>
        <body>
          <h1>${escapeHtml(companyName)}</h1>
          ${invoice.companyRtn ? `<div class="muted">RTN: ${escapeHtml(invoice.companyRtn)}</div>` : ""}
          ${companyAddress ? `<div class="muted">${escapeHtml(companyAddress)}</div>` : ""}
          ${companyPhone ? `<div class="muted">Tel: ${escapeHtml(companyPhone)}</div>` : ""}
          ${invoice.fiscalCai ? `<div class="muted">CAI: ${escapeHtml(invoice.fiscalCai)}</div>` : ""}
          ${invoice.fiscalValidUntil ? `<div class="muted">Limite fiscal: ${new Date(invoice.fiscalValidUntil).toLocaleDateString("es-HN")}</div>` : ""}

          <div class="row" style="margin-top:16px;">
            <div>
              <div><strong>Factura:</strong> ${escapeHtml(invoice.invoiceNumber)}</div>
              <div><strong>Fecha:</strong> ${new Date(invoice.date).toLocaleString("es-HN")}</div>
            </div>
            <div>
              <div><strong>Cliente:</strong> ${escapeHtml(invoice.customerName)}</div>
              ${invoice.customerPhone ? `<div><strong>Tel:</strong> ${escapeHtml(invoice.customerPhone)}</div>` : ""}
              ${invoice.customerEmail ? `<div><strong>Email:</strong> ${escapeHtml(invoice.customerEmail)}</div>` : ""}
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th style="text-align:left;padding:8px;border-bottom:2px solid #0f172a;">Producto</th>
                <th style="text-align:center;padding:8px;border-bottom:2px solid #0f172a;">Código</th>
                <th style="text-align:center;padding:8px;border-bottom:2px solid #0f172a;">Cant.</th>
                <th style="text-align:right;padding:8px;border-bottom:2px solid #0f172a;">Precio</th>
                <th style="text-align:right;padding:8px;border-bottom:2px solid #0f172a;">Total</th>
              </tr>
            </thead>
            <tbody>
              ${invoiceRows}
            </tbody>
          </table>

          <div class="totals">
            <div class="line"><span>Subtotal</span><span>${invoice.currencySymbol}${invoice.subtotal.toFixed(2)}</span></div>
            <div class="line"><span>${escapeHtml(invoice.taxName)} (${invoice.taxRate}%)</span><span>${invoice.currencySymbol}${invoice.taxAmount.toFixed(2)}</span></div>
            <div class="line strong"><span>Total</span><span>${invoice.currencySymbol}${invoice.total.toFixed(2)}</span></div>
            <div class="line"><span>Metodo de pago</span><span>${paymentMethodLabel(invoice.paymentMethod)}</span></div>
            <div class="line"><span>Moneda</span><span>${escapeHtml(invoice.currencyName)}</span></div>
          </div>
        </body>
      </html>
    `;

    printWindow.document.open();
    printWindow.document.write(printContent);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
  }

  async function cobrar() {
    if (items.length === 0) {
      toast.error("Agrega al menos un producto");
      return;
    }

    if (!selectedCustomer) {
      toast.error("Selecciona un cliente para registrar la venta");
      return;
    }

    if (!await confirmCharge()) {
      toast.message("Cobro cancelado", {
        description: "La venta no fue procesada.",
      });
      return;
    }

    try {
      const cartSnapshot = [...items];

      // Revalidar stock al momento de cobrar con datos frescos del servidor.
      const latestProductsResponse = await refetchProductos();
      const latestProducts = (latestProductsResponse.data || []) as Item[];
      const latestStockByProduct = new Map<number, number>(
        latestProducts.map((product) => [product.id, Number(product.stock ?? 0)])
      );

      for (const cartItem of cartSnapshot) {
        const latestStock = latestStockByProduct.get(cartItem.id);

        if (latestStock === undefined) {
          toast.error(`El producto ${cartItem.name} ya no esta disponible. Actualiza la lista e intenta nuevamente.`);
          await queryClient.invalidateQueries({ queryKey: ["productos"] });
          return;
        }

        if (cartItem.cantidad > latestStock) {
          toast.error(
            `Stock insuficiente para ${cartItem.name}. Disponible: ${latestStock}, solicitado: ${cartItem.cantidad}. Ajusta el carrito antes de cobrar.`
          );
          await queryClient.invalidateQueries({ queryKey: ["productos"] });
          return;
        }
      }

      const payload = {
        customerId: selectedCustomer.id,
        paymentMethod,
        products: items.map((it) => ({ id: it.id, quantity: it.cantidad, price: it.price })),
      };

      const response = await registrar.mutateAsync(payload);
      const saleData = response?.data;
      const snapshot = saleData?.invoiceSnapshot;

      const invoiceItems: InvoiceItem[] = cartSnapshot.map((item) => ({
        productId: item.id,
        name: item.name,
        code: item.code,
        quantity: item.cantidad,
        unitPrice: item.price,
        lineTotal: item.cantidad * item.price,
      }));

      const subtotal = invoiceItems.reduce((acc, current) => acc + current.lineTotal, 0);
      const computedTax = subtotal * taxDecimal;
      const computedTotal = subtotal + computedTax;

      const invoice: InvoiceData = {
        saleId: saleData?.id ?? Date.now(),
        invoiceNumber: String(saleData?.invoiceNumber || `#${saleData?.id ?? Date.now()}`),
        invoiceFormat: snapshot?.format === "PDF" ? "PDF" : "TICKET",
        date: saleData?.date ?? new Date().toISOString(),
        paymentMethod: snapshot?.paymentMethod || saleData?.paymentMethod || paymentMethod,
        customerName: selectedCustomer.name,
        customerPhone: selectedCustomer.phone,
        customerEmail: selectedCustomer.email,
        companyName: snapshot?.company?.name || settingsMap.EMPRESA_NOMBRE?.trim() || "Vi-ERP",
        companyRtn: snapshot?.company?.rtn || settingsMap.EMPRESA_RTN?.trim() || "",
        companyAddress: snapshot?.company?.address || settingsMap.EMPRESA_DIRECCION?.trim() || "",
        companyPhone: snapshot?.company?.phone || settingsMap.EMPRESA_TELEFONO?.trim() || "",
        fiscalCai: snapshot?.fiscal?.cai || settingsMap.FACTURA_CAI?.trim() || "",
        fiscalValidUntil: snapshot?.fiscal?.validUntil || settingsMap.FACTURA_FECHA_LIMITE?.trim() || "",
        items: invoiceItems,
        subtotal,
        taxName: snapshot?.tax?.name || taxName,
        taxRate: typeof snapshot?.tax?.rate === "number" ? snapshot.tax.rate : taxRate,
        taxAmount: typeof snapshot?.tax?.amount === "number" ? snapshot.tax.amount : computedTax,
        total: typeof snapshot?.total === "number" ? snapshot.total : saleData?.total ?? computedTotal,
        currencySymbol: snapshot?.currency?.symbol || currencySymbol,
        currencyName: snapshot?.currency?.name || currencyName,
      };

      setLastInvoice(invoice);
      toast.success("Venta registrada exitosamente");
      setItems([]);
      focusBarcodeInput(true);
      await queryClient.invalidateQueries({ queryKey: ["productos"] });
    } catch (error: any) {
      toast.error(resolveSaleErrorMessage(error));
    }
  }

  const filtered = (productos as Item[]).filter(
    (p) => p.name?.toLowerCase().includes(query.toLowerCase()) || query.trim() === ""
  );
  const normalizedCustomerQuery = customerQuery.trim().toLowerCase();
  const filteredCustomers = clientes.filter((cliente) => {
    if (!normalizedCustomerQuery) return true;

    return [cliente.name, cliente.phone, cliente.email]
      .filter(Boolean)
      .some((value) => value!.toLowerCase().includes(normalizedCustomerQuery));
  });

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="eyebrow mb-2">Terminal de venta</p>
          <h1 className="font-serif text-[2.25rem] leading-[1.05] tracking-[-0.03em] text-ink">
            Punto de venta
          </h1>
        </div>

        <dl className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {SHORTCUTS.map((s) => (
            <div key={s.label} className="flex items-center gap-1.5">
              <dt className="flex items-center gap-1">
                {s.keys.map((k) => (
                  <kbd key={k} className="kbd">{k}</kbd>
                ))}
              </dt>
              <dd className="text-[11px] text-muted">{s.label}</dd>
            </div>
          ))}
        </dl>
      </header>

      <ShiftStatusCard
        shift={currentShift}
        isLoading={isLoadingShift}
        onOpenClick={() => setOpenShiftDialogOpen(true)}
        onCloseClick={() => setCloseShiftDialogOpen(true)}
        currencySymbol={currencySymbol}
      />

      {/* Columna de trabajo + carrito fijo. Densidad de terminal, no de landing. */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="min-w-0 space-y-4">
          {/* Entrada rápida: el escáner primero, es el gesto más frecuente */}
          <Card>
            <CardBody className="grid gap-4 sm:grid-cols-2">
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="pos-barcode" className="text-[13px] font-medium text-ink-2">
                    Código de barras
                  </label>
                  <kbd className="kbd">Ctrl B</kbd>
                </div>
                <div className="flex gap-2">
                  <input
                    id="pos-barcode"
                    ref={barcodeInputRef}
                    autoFocus
                    value={barcodeQuery}
                    onChange={(e) => setBarcodeQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addByBarcode();
                      }
                    }}
                    placeholder="Escanear o escribir código"
                    autoComplete="off"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    className="h-9 w-full rounded-md border border-line bg-surface px-3 font-mono text-sm text-ink placeholder:font-sans placeholder:text-faint transition-colors duration-200 ease-editorial hover:border-line-strong focus:border-ink focus:outline-none"
                    aria-label="Código de barras"
                  />
                  <Button variant="primary" onClick={() => addByBarcode()}>
                    Agregar
                  </Button>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-ink-2">
                  Cliente de la venta
                </label>
                <div className="relative" ref={customerRef}>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomerDropdownOpen((prev) => !prev);
                      if (!customerDropdownOpen) setCustomerQuery("");
                    }}
                    aria-haspopup="listbox"
                    aria-expanded={customerDropdownOpen}
                    className={`flex h-9 w-full items-center justify-between gap-2 rounded-md border bg-surface px-3 text-left transition-colors duration-200 ease-editorial ${
                      customerDropdownOpen ? "border-ink" : "border-line hover:border-line-strong"
                    }`}
                  >
                    {selectedCustomer ? (
                      <span className="min-w-0 flex-1 truncate text-sm text-ink">
                        {selectedCustomer.name}
                      </span>
                    ) : (
                      <span className="text-sm text-faint">
                        {isLoadingClientes ? "Cargando clientes…" : "Selecciona un cliente"}
                      </span>
                    )}
                    <span className="flex shrink-0 items-center gap-2">
                      {selectedCustomer && (
                        <span
                          role="button"
                          tabIndex={0}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedCustomerId(null);
                            setCustomerQuery("");
                            setCustomerDropdownOpen(false);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              e.stopPropagation();
                              setSelectedCustomerId(null);
                              setCustomerQuery("");
                              setCustomerDropdownOpen(false);
                            }
                          }}
                          className="text-[11px] font-medium uppercase tracking-[0.06em] text-muted transition-colors hover:text-pale-red-fg"
                        >
                          Quitar
                        </span>
                      )}
                      <ChevronDown
                        className={`h-3.5 w-3.5 text-faint transition-transform duration-200 ${customerDropdownOpen ? "rotate-180" : ""}`}
                        strokeWidth={2}
                      />
                    </span>
                  </button>

                  {customerDropdownOpen && (
                    <div className="absolute z-50 mt-1 w-full overflow-hidden rounded-lg border border-line bg-surface shadow-overlay animate-scale-in">
                      <div className="border-b border-line p-2">
                        <div className="relative">
                          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" strokeWidth={2} />
                          <input
                            autoFocus
                            value={customerQuery}
                            onChange={(e) => setCustomerQuery(e.target.value)}
                            placeholder="Buscar por nombre, teléfono o email"
                            className="h-8 w-full rounded-sm border border-line bg-surface-2 pl-8 pr-2 text-[13px] text-ink placeholder:text-faint focus:border-ink focus:outline-none"
                          />
                        </div>
                      </div>
                      <ul role="listbox" className="max-h-56 overflow-y-auto py-1">
                        {filteredCustomers.length === 0 ? (
                          <li className="px-3 py-6 text-center text-[13px] text-muted">
                            No se encontraron clientes
                          </li>
                        ) : (
                          filteredCustomers.map((cliente) => (
                            <li key={cliente.id}>
                              <button
                                type="button"
                                role="option"
                                aria-selected={selectedCustomerId === cliente.id}
                                onClick={() => {
                                  setSelectedCustomerId(cliente.id);
                                  setCustomerDropdownOpen(false);
                                }}
                                className={`w-full px-3 py-2 text-left transition-colors duration-200 hover:bg-surface-2 ${
                                  selectedCustomerId === cliente.id ? "bg-surface-2" : ""
                                }`}
                              >
                                <p className="text-[13px] font-medium text-ink">{cliente.name}</p>
                                {(cliente.phone || cliente.email) && (
                                  <p className="mt-0.5 text-[11px] text-muted">
                                    {cliente.phone || cliente.email}
                                  </p>
                                )}
                              </button>
                            </li>
                          ))
                        )}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              eyebrow="Catálogo"
              title="Productos"
              action={
                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" strokeWidth={2} />
                    <input
                      ref={productSearchInputRef}
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Buscar producto…"
                      className="h-8 w-44 rounded-md border border-line bg-surface pl-8 pr-2 text-[13px] text-ink placeholder:text-faint transition-colors duration-200 ease-editorial hover:border-line-strong focus:border-ink focus:outline-none sm:w-56"
                      aria-label="Buscar producto"
                    />
                  </div>
                  {query && (
                    <Button variant="quiet" size="sm" onClick={() => setQuery("")}>
                      Limpiar
                    </Button>
                  )}
                </div>
              }
            />

            {isLoading ? (
              <CardBody className="space-y-2">
                {Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} className="h-16 rounded-lg" />
                ))}
              </CardBody>
            ) : isError ? (
              <EmptyState
                icon={<TriangleAlert className="h-5 w-5" strokeWidth={2} />}
                title="No se pudieron cargar los productos"
                description="Revisa la conexión con el servidor e intenta nuevamente."
                action={
                  <Button variant="primary" onClick={() => refetchProductos()}>
                    Reintentar
                  </Button>
                }
              />
            ) : filtered.length === 0 ? (
              <EmptyState
                icon={<PackageSearch className="h-5 w-5" strokeWidth={2} />}
                title={query ? "Ningún producto coincide" : "No hay productos cargados"}
                description={
                  query
                    ? "Prueba con otro término de búsqueda o revisa el código del producto."
                    : "Carga productos en el módulo de inventario para poder venderlos."
                }
                action={
                  query ? (
                    <Button variant="secondary" onClick={() => setQuery("")}>
                      Limpiar búsqueda
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <CardBody>
                <div className="stagger grid max-h-[30rem] grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                  {filtered.map((p, i) => {
                    const availableStock = getAvailableStock(p);
                    const hasStock = availableStock > 0;

                    return (
                      <div
                        key={p.id}
                        style={{ ["--index" as string]: Math.min(i, 12) }}
                        className="flex items-center justify-between gap-3 rounded-lg border border-line bg-surface px-3 py-2.5 transition-all duration-200 ease-editorial hover:border-line-strong hover:shadow-lift"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-medium text-ink">
                            {p.name || "Sin nombre"}
                          </p>
                          <p className="mt-0.5 truncate font-mono text-[11px] text-faint">
                            {p.code || "—"} · {p.barcode || "sin código de barras"}
                          </p>
                          <p className="tabular mt-1 flex items-center gap-2 text-[13px] text-muted">
                            <span className="font-medium text-ink-2">{formatMoney(p.price ?? 0, currencySymbol)}</span>
                            <span className="text-faint">·</span>
                            <span className={hasStock ? "" : "text-pale-red-fg"}>
                              {Number.isFinite(availableStock) ? `${availableStock} disp.` : "sin control"}
                            </span>
                          </p>
                        </div>
                        <Button
                          size="sm"
                          variant={hasStock ? "secondary" : "ghost"}
                          onClick={() => addProduct(p)}
                          disabled={!hasStock}
                          icon={hasStock ? <Plus className="h-3.5 w-3.5" strokeWidth={2.5} /> : undefined}
                          aria-label={`Agregar ${p.name || "producto"}`}
                        >
                          {hasStock ? "Añadir" : "Sin stock"}
                        </Button>
                      </div>
                    );
                  })}
                </div>
              </CardBody>
            )}
          </Card>
        </div>

        <aside className="lg:sticky lg:top-20 lg:self-start">
          <Card className="overflow-hidden">
            <CardHeader
              eyebrow="Venta en curso"
              title="Carrito"
              action={
                items.length > 0 ? (
                  <Badge tone="neutral">
                    {items.reduce((acc, i) => acc + i.cantidad, 0)} art.
                  </Badge>
                ) : undefined
              }
            />

            <div className="border-b border-line px-5 py-3">
              <p className="eyebrow mb-1">Cliente</p>
              <p className="truncate text-[13px] font-medium text-ink">
                {selectedCustomer?.name || <span className="font-normal text-faint">Sin seleccionar</span>}
              </p>
              {(selectedCustomer?.phone || selectedCustomer?.email) && (
                <p className="mt-0.5 truncate text-[11px] text-muted">
                  {selectedCustomer.phone || selectedCustomer.email}
                </p>
              )}
            </div>

            {items.length === 0 ? (
              <EmptyState
                icon={<ShoppingCart className="h-5 w-5" strokeWidth={2} />}
                title="Carrito vacío"
                description="Escanea un código de barras o añade un producto del catálogo."
                className="py-10"
              />
            ) : (
              <ul className="max-h-72 divide-y divide-line overflow-y-auto">
                {items.map((it, idx) => (
                  <li key={it.id} className="px-5 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 flex-1 truncate text-[13px] font-medium text-ink">
                        {it.name || "Sin nombre"}
                      </p>
                      <button
                        onClick={() => removeItem(idx)}
                        className="shrink-0 rounded-sm p-1 text-faint transition-colors duration-200 hover:text-pale-red-fg"
                        aria-label={`Eliminar ${it.name || "producto"}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={2} />
                      </button>
                    </div>

                    <div className="mt-2 flex items-center justify-between gap-2">
                      <div className="flex items-center">
                        <button
                          onClick={() => updateQty(idx, it.cantidad - 1)}
                          className="flex h-7 w-7 items-center justify-center rounded-l-sm border border-line text-ink-2 transition-colors duration-200 hover:bg-surface-2"
                          aria-label={`Disminuir cantidad de ${it.name || "producto"}`}
                        >
                          <Minus className="h-3 w-3" strokeWidth={2.5} />
                        </button>
                        <input
                          type="number"
                          value={it.cantidad}
                          onChange={(e) => updateQty(idx, Number(e.target.value))}
                          className="tabular h-7 w-11 border-y border-line bg-surface text-center text-[13px] text-ink focus:border-ink focus:outline-none"
                          min={1}
                          aria-label={`Cantidad de ${it.name || "producto"}`}
                        />
                        <button
                          onClick={() => updateQty(idx, it.cantidad + 1)}
                          className="flex h-7 w-7 items-center justify-center rounded-r-sm border border-line text-ink-2 transition-colors duration-200 hover:bg-surface-2"
                          aria-label={`Aumentar cantidad de ${it.name || "producto"}`}
                        >
                          <Plus className="h-3 w-3" strokeWidth={2.5} />
                        </button>
                      </div>

                      <div className="text-right">
                        <p className="tabular text-[13px] font-medium text-ink">
                          {formatMoney(it.cantidad * (it.price ?? 0), currencySymbol)}
                        </p>
                        <p className="tabular text-[11px] text-faint">
                          {formatMoney(it.price ?? 0, currencySymbol)} c/u
                        </p>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <div className="space-y-2 border-t border-line bg-surface-2 px-5 py-4">
              <div className="flex justify-between text-[13px] text-muted">
                <span>Subtotal</span>
                <span className="tabular text-ink-2">{formatMoney(total, currencySymbol)}</span>
              </div>
              <div className="flex justify-between text-[13px] text-muted">
                <span>
                  {taxName} <span className="tabular">({taxRate}%)</span>
                </span>
                <span className="tabular text-ink-2">{formatMoney(taxAmount, currencySymbol)}</span>
              </div>
              <div className="flex items-baseline justify-between border-t border-line pt-2.5">
                <span className="eyebrow">Total</span>
                <span className="tabular text-[1.5rem] font-semibold leading-none tracking-[-0.03em] text-ink">
                  {formatMoney(grandTotal, currencySymbol)}
                </span>
              </div>
              <p className="text-[11px] text-faint">Moneda: {currencyName}</p>
            </div>

            {/* Método de pago: control segmentado, más rápido que un select */}
            <div className="border-t border-line px-5 py-4">
              <p className="eyebrow mb-2">Método de pago</p>
              <div
                role="radiogroup"
                aria-label="Método de pago"
                className="grid grid-cols-3 gap-1 rounded-md border border-line bg-surface-2 p-1"
              >
                {PAYMENT_METHODS.map((method, i) => (
                  <button
                    key={method.value}
                    type="button"
                    role="radio"
                    aria-checked={paymentMethod === method.value}
                    onClick={() => setPaymentMethod(method.value)}
                    title={`Ctrl+${i + 1}`}
                    className={`flex h-8 items-center justify-center gap-1.5 rounded-sm text-[13px] font-medium transition-all duration-200 ease-editorial ${
                      paymentMethod === method.value
                        ? "bg-surface text-ink shadow-sm"
                        : "text-muted hover:text-ink"
                    }`}
                  >
                    <method.Icon className="h-3.5 w-3.5" strokeWidth={2} />
                    {method.label}
                  </button>
                ))}
              </div>

              {!selectedCustomer && items.length > 0 && (
                <p className="mt-3 text-[13px] text-pale-red-fg">
                  Selecciona un cliente para poder cobrar.
                </p>
              )}

              <div className="mt-3 flex gap-2">
                <Button
                  variant="primary"
                  size="lg"
                  onClick={cobrar}
                  disabled={registrar.isPending || !selectedCustomer || items.length === 0}
                  className="flex-1"
                  icon={<CreditCard className="h-4 w-4" strokeWidth={2} />}
                >
                  {registrar.isPending ? "Procesando…" : "Cobrar"}
                </Button>
                <Button
                  variant="danger"
                  size="lg"
                  onClick={() => setItems([])}
                  disabled={items.length === 0}
                  aria-label="Vaciar carrito"
                >
                  <Trash2 className="h-4 w-4" strokeWidth={2} />
                </Button>
              </div>

              {lastInvoice && (
                <Button
                  variant="secondary"
                  fullWidth
                  onClick={() => printInvoice(lastInvoice)}
                  className="mt-2"
                  icon={<Printer className="h-3.5 w-3.5" strokeWidth={2} />}
                >
                  Imprimir última factura
                </Button>
              )}
            </div>
          </Card>
        </aside>
      </div>

      <Modal
        open={chargeModalOpen}
        onClose={() => handleConfirmModal(false)}
        eyebrow="Confirmación"
        title="Confirmar cobro"
        footer={
          <>
            <Button variant="secondary" className="flex-1" onClick={() => handleConfirmModal(false)}>
              Cancelar
            </Button>
            <Button
              variant="primary"
              className="flex-1"
              autoFocus
              onClick={() => handleConfirmModal(true)}
              icon={<CreditCard className="h-4 w-4" strokeWidth={2} />}
            >
              Confirmar
            </Button>
          </>
        }
      >
        <dl className="divide-y divide-line">
          <div className="flex items-baseline justify-between gap-4 py-2.5">
            <dt className="text-[13px] text-muted">Cliente</dt>
            <dd className="text-right text-[13px] font-medium text-ink">
              {selectedCustomer?.name || "Sin seleccionar"}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-4 py-2.5">
            <dt className="text-[13px] text-muted">Artículos</dt>
            <dd className="tabular text-[13px] font-medium text-ink">
              {items.reduce((acc, item) => acc + item.cantidad, 0)}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-4 py-2.5">
            <dt className="text-[13px] text-muted">Método de pago</dt>
            <dd className="text-[13px] font-medium text-ink">{paymentMethodLabel(paymentMethod)}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-4 py-3">
            <dt className="eyebrow">Total</dt>
            <dd className="tabular text-[1.5rem] font-semibold leading-none tracking-[-0.03em] text-ink">
              {formatMoney(grandTotal, currencySymbol)}
            </dd>
          </div>
        </dl>
      </Modal>

      <OpenShiftDialog
        isOpen={openShiftDialogOpen}
        onOpenChange={setOpenShiftDialogOpen}
        currencySymbol={currencySymbol}
      />

      <CloseShiftDialog
        isOpen={closeShiftDialogOpen}
        onOpenChange={setCloseShiftDialogOpen}
        shift={currentShift || null}
        currencySymbol={currencySymbol}
      />
    </div>
  );
}
