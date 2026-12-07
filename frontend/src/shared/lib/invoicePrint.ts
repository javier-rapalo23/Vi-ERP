/**
 * Impresión de facturas desde el snapshot guardado al emitir (estándar fiscal §11).
 *
 * - Lee SOLO el snapshot: nunca la configuración viva (FIS-SNP-02, FIS-IMP-03).
 * - Lectura defensiva: un campo ausente en un snapshot viejo deja la celda con guion (FIS-SNP-04,
 *   FIS-IMP-08). Los snapshots de la versión 1 (antes del estándar) se reimprimen como se emitieron.
 * - Con documento fiscal: número, tipo, CAI, rango, fecha límite, fechas, empresa y cliente con
 *   RTN, bloque de exonerado, líneas y pie fiscal de siete renglones (FIS-IMP-02, FIS-ISV-05).
 * - Sin documento fiscal: "Comprobante interno — no es documento fiscal" y sin CAI (FIS-IMP-01).
 */

export type PaymentMethod = "CASH" | "TRANSFER" | "CARD";

export type InvoiceDesglose = {
  importeExento: number;
  importeExonerado: number;
  importeGravado15: number;
  isv15: number;
  importeGravado18: number;
  isv18: number;
  total: number;
};

export type InvoiceSnapshot = {
  formatoVersion?: number;
  tipoDocumento?: string;
  tipoDocumentoEtiqueta?: string;
  saleId?: number;
  invoiceNumber: string;
  numeroFiscal?: string;
  date: string;
  fechaEmision?: string;
  fechaOperacion?: string;
  controlInterno?: string;
  paymentMethod?: PaymentMethod;
  customer?: {
    id?: number;
    name?: string;
    rtn?: string | null;
    address?: string | null;
    phone?: string | null;
    email?: string | null;
    constanciaExonerado?: string | null;
    registroSag?: string | null;
  };
  ordenCompraExenta?: string | null;
  company?: {
    name?: string;
    rtn?: string;
    address?: string;
    phone?: string;
    email?: string;
  };
  fiscal?: {
    cai?: string;
    rangoDesde?: string;
    rangoHasta?: string;
    fechaLimite?: string;
    rangeStart?: number;
    rangeEnd?: number;
    validUntil?: string;
  };
  format?: "TICKET" | "PDF";
  currency?: { symbol?: string; name?: string };
  tax?: { name?: string; rate?: number; amount?: number };
  desglose?: InvoiceDesglose;
  lines?: Array<{
    id?: number;
    productId?: number;
    productName?: string;
    productCode?: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }>;
  subtotal?: number;
  total?: number;
  /** Se escriben después de emitir: son lo único que se lee vivo (FIS-SNP-02). */
  estado?: "emitido" | "anulado";
  anulacionMotivo?: string | null;
};

/** FIS-ISV-05: los siete renglones del pie fiscal, en orden. Espejo de `PIE_FISCAL` del backend. */
const PIE_FISCAL: ReadonlyArray<{ clave: keyof InvoiceDesglose; etiqueta: string }> = [
  { clave: "importeExento", etiqueta: "Importe exento" },
  { clave: "importeExonerado", etiqueta: "Importe exonerado" },
  { clave: "importeGravado15", etiqueta: "Importe gravado 15 %" },
  { clave: "isv15", etiqueta: "ISV 15 %" },
  { clave: "importeGravado18", etiqueta: "Importe gravado 18 %" },
  { clave: "isv18", etiqueta: "ISV 18 %" },
  { clave: "total", etiqueta: "Total" },
];

const RAYA = "—";

function escapeHtml(value: unknown) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Dato desconocido → guion, nunca cero (FIS-IMP-08). */
function texto(value: unknown) {
  const s = String(value ?? "").trim();
  return s === "" ? RAYA : escapeHtml(s);
}

function paymentMethodLabel(method?: PaymentMethod) {
  if (method === "TRANSFER") return "Transferencia";
  if (method === "CARD") return "Tarjeta";
  if (method === "CASH") return "Efectivo";
  return RAYA;
}

/** `YYYY-MM-DD` (o ISO) → `DD/MM/YYYY` sin pasar por `Date`: no se corre de día por la zona horaria. */
function fechaCorta(value?: string | null) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value ?? ""));
  return match ? `${match[3]}/${match[2]}/${match[1]}` : RAYA;
}

function fechaHoraHonduras(value?: string | null) {
  if (!value) return RAYA;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return RAYA;
  return date.toLocaleString("es-HN", { timeZone: "America/Tegucigalpa" });
}

function money(value: number | undefined, symbol: string) {
  const n = Number(value);
  return Number.isFinite(n) ? `${escapeHtml(symbol)}${n.toFixed(2)}` : RAYA;
}

function renderPagina(invoice: InvoiceSnapshot, leyendaCopia: string, isTicket: boolean) {
  const symbol = invoice.currency?.symbol ?? "";
  const esFiscal = Boolean(invoice.fiscal?.cai);
  const esVersionFiscal = (invoice.formatoVersion ?? 1) >= 2;
  const numero = invoice.numeroFiscal || invoice.invoiceNumber;
  const tipo = invoice.tipoDocumentoEtiqueta || "Factura";
  const anulado = invoice.estado === "anulado";

  const encabezadoDocumento = esFiscal
    ? `<div class="doc-type">${escapeHtml(tipo)}</div><div class="doc-number">No. ${texto(numero)}</div>`
    : `<div class="doc-type">Comprobante interno — no es documento fiscal</div><div class="doc-number">${texto(numero)}</div>`;

  const bloqueCai = esFiscal
    ? `
      <div class="box">
        <div><strong>CAI:</strong> ${texto(invoice.fiscal?.cai)}</div>
        <div><strong>Rango autorizado:</strong> ${
          esVersionFiscal
            ? `${texto(invoice.fiscal?.rangoDesde)} a ${texto(invoice.fiscal?.rangoHasta)}`
            : `${texto(invoice.fiscal?.rangeStart)} a ${texto(invoice.fiscal?.rangeEnd)}`
        }</div>
        <div><strong>Fecha límite de emisión:</strong> ${fechaCorta(invoice.fiscal?.fechaLimite ?? invoice.fiscal?.validUntil)}</div>
      </div>`
    : "";

  const fechas = esVersionFiscal
    ? `
        <div><strong>Fecha de emisión:</strong> ${fechaCorta(invoice.fechaEmision)}</div>
        <div><strong>Fecha de operación:</strong> ${fechaCorta(invoice.fechaOperacion)}</div>
        <div><strong>Control interno:</strong> ${texto(invoice.controlInterno)}</div>`
    : `<div><strong>Fecha:</strong> ${fechaHoraHonduras(invoice.date)}</div>`;

  // FIS-IMP-04: en factura y boleta de compra el bloque sale siempre, con raya donde falte el dato.
  const tipoDoc = invoice.tipoDocumento ?? "factura";
  const exoneradoSiempre = esFiscal && (tipoDoc === "factura" || tipoDoc === "boleta_compra");
  const hayDatoExonerado = Boolean(
    invoice.ordenCompraExenta || invoice.customer?.constanciaExonerado || invoice.customer?.registroSag
  );
  const bloqueExonerado =
    exoneradoSiempre || hayDatoExonerado
      ? `
      <div class="box">
        <div><strong>No. orden de compra exenta:</strong> ${texto(invoice.ordenCompraExenta)}</div>
        <div><strong>No. constancia de registro de exonerado:</strong> ${texto(invoice.customer?.constanciaExonerado)}</div>
        <div><strong>No. registro de la SAG:</strong> ${texto(invoice.customer?.registroSag)}</div>
      </div>`
      : "";

  const filas = (invoice.lines ?? [])
    .map(
      (line) => `
        <tr>
          <td>${texto(line.productName)}</td>
          <td class="c">${texto(line.productCode)}</td>
          <td class="c">${escapeHtml(line.quantity)}</td>
          <td class="r">${money(line.unitPrice, symbol)}</td>
          <td class="r">${money(line.lineTotal, symbol)}</td>
        </tr>`
    )
    .join("");

  const pie = invoice.desglose
    ? PIE_FISCAL.map(
        ({ clave, etiqueta }) =>
          `<div class="line${clave === "total" ? " strong" : ""}"><span>${etiqueta}</span><span>${money(
            invoice.desglose?.[clave] ?? 0,
            symbol
          )}</span></div>`
      ).join("")
    : // Snapshot v1: se reimprime con los totales que tuvo al emitirse.
      `
        <div class="line"><span>Subtotal</span><span>${money(invoice.subtotal, symbol)}</span></div>
        <div class="line"><span>${texto(invoice.tax?.name)} (${texto(invoice.tax?.rate)}%)</span><span>${money(
          invoice.tax?.amount,
          symbol
        )}</span></div>
        <div class="line strong"><span>Total</span><span>${money(invoice.total, symbol)}</span></div>`;

  return `
    <section class="page">
      ${anulado ? `<div class="anulado">ANULADO${invoice.anulacionMotivo ? ` — ${escapeHtml(invoice.anulacionMotivo)}` : ""}</div>` : ""}
      <div class="copy">${escapeHtml(leyendaCopia)}</div>
      <h1>${texto(invoice.company?.name)}</h1>
      <div class="muted">RTN: ${texto(invoice.company?.rtn)}</div>
      <div class="muted">${texto(invoice.company?.address)}</div>
      <div class="muted">Tel: ${texto(invoice.company?.phone)}${invoice.company?.email ? ` · ${escapeHtml(invoice.company.email)}` : ""}</div>

      <div class="doc">${encabezadoDocumento}</div>
      ${bloqueCai}

      <div class="${isTicket ? "stack" : "row"}">
        <div>${fechas}</div>
        <div>
          <div><strong>Cliente:</strong> ${texto(invoice.customer?.name)}</div>
          <div><strong>RTN:</strong> ${texto(invoice.customer?.rtn)}</div>
          <div><strong>Dirección:</strong> ${texto(invoice.customer?.address)}</div>
          <div><strong>Tel:</strong> ${texto(invoice.customer?.phone)}</div>
        </div>
      </div>
      ${bloqueExonerado}

      <table>
        <thead>
          <tr><th>Producto</th><th class="c">Código</th><th class="c">Cant.</th><th class="r">Precio</th><th class="r">Total</th></tr>
        </thead>
        <tbody>${filas}</tbody>
      </table>

      <div class="totals">
        ${pie}
        <div class="line"><span>Método de pago</span><span>${paymentMethodLabel(invoice.paymentMethod)}</span></div>
        <div class="line"><span>Moneda</span><span>${texto(invoice.currency?.name)}</span></div>
      </div>
    </section>`;
}

export function buildInvoiceHtml(invoice: InvoiceSnapshot): string {
  const isTicket = invoice.format !== "PDF";
  const numero = invoice.numeroFiscal || invoice.invoiceNumber;

  // FIS-IMP-05: A4 = dos hojas en un solo trabajo; papel continuo = una hoja con ambas leyendas.
  const paginas = isTicket
    ? renderPagina(invoice, "Original: Cliente · Copia: Control interno", true)
    : renderPagina(invoice, "Original — Cliente", false) + renderPagina(invoice, "Copia — Control interno", false);

  return `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <title>${escapeHtml(invoice.tipoDocumentoEtiqueta || "Factura")} ${escapeHtml(numero)}</title>
    <style>
      @page { size: ${isTicket ? "80mm auto" : "A4"}; margin: ${isTicket ? "4mm" : "14mm"}; }
      body { font-family: Arial, sans-serif; margin: 0; color: #111; font-size: ${isTicket ? "11px" : "13px"}; max-width: ${isTicket ? "72mm" : "none"}; }
      h1 { margin: 0; font-size: ${isTicket ? "16px" : "22px"}; }
      .page + .page { page-break-before: always; }
      .muted { color: #555; }
      .copy { text-align: right; font-size: 10px; text-transform: uppercase; letter-spacing: .04em; color: #555; }
      .doc { margin-top: 12px; padding: 8px 0; border-top: 2px solid #111; border-bottom: 1px solid #ccc; }
      .doc-type { font-size: 11px; text-transform: uppercase; letter-spacing: .05em; }
      .doc-number { font-size: ${isTicket ? "15px" : "20px"}; font-weight: 700; }
      .box { margin-top: 8px; padding: 6px 8px; border: 1px solid #ccc; }
      .row { display: flex; justify-content: space-between; gap: 16px; margin-top: 10px; }
      .stack > div { margin-top: 8px; }
      table { width: 100%; border-collapse: collapse; margin-top: 12px; }
      th { text-align: left; padding: 6px 4px; border-bottom: 2px solid #111; }
      td { padding: 6px 4px; border-bottom: 1px solid #e5e5e5; }
      .c { text-align: center; } .r { text-align: right; }
      .totals { margin-top: 12px; margin-left: ${isTicket ? "0" : "auto"}; width: ${isTicket ? "100%" : "320px"}; }
      .totals .line { display: flex; justify-content: space-between; padding: 3px 0; }
      .totals .strong { font-weight: 700; font-size: ${isTicket ? "13px" : "16px"}; border-top: 1px solid #999; margin-top: 4px; padding-top: 6px; }
      .anulado { border: 3px solid #b91c1c; color: #b91c1c; font-weight: 700; font-size: 18px; text-align: center; padding: 6px; margin-bottom: 8px; }
    </style>
  </head>
  <body>${paginas}</body>
</html>`;
}

/** Abre la ventana de impresión. Devuelve `false` si el navegador la bloqueó. */
export function printInvoice(invoice: InvoiceSnapshot): boolean {
  const printWindow = window.open("", "_blank", "width=900,height=700");
  if (!printWindow) return false;
  printWindow.document.open();
  printWindow.document.write(buildInvoiceHtml(invoice));
  printWindow.document.close();
  printWindow.focus();
  printWindow.print();
  return true;
}
