/**
 * Reglas puras del CAI (§4) y del snapshot (§6.3) de la fase 1. Ejecutar con `npm test`.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { columnaDeFecha, fechaDeColumna } from "../src/core/fiscal/businessDate";
import {
  camposNumeracionCambiados,
  contadorInicial,
  primerNumeroDelCai,
  validarDatosCai,
  type NumeracionCai,
} from "../src/core/fiscal/cai";
import { desgloseCuadra } from "../src/core/fiscal/fiscal";
import { construirSnapshotVenta, monedaDelDocumento, type DatosDocumentoVenta } from "../src/core/fiscal/snapshot";

const cai: NumeracionCai & { fechaLimite: string } = {
  codigo: "ABC123-456789-ABCDEF-012345-6789AB-CD",
  codigoEstablecimiento: "001",
  codigoPuntoEmision: "002",
  codigoTipoDocumento: "01",
  rangoDesde: 101,
  rangoHasta: 600,
  fechaLimite: "2027-06-30",
};

test("FIS-CAI-09: primer número del CAI", () => {
  assert.equal(primerNumeroDelCai(cai), "001-002-01-00000101");
});

test("FIS-CAI-05: contador inicial = rangoDesde − 1", () => {
  assert.equal(contadorInicial(101), 100);
  assert.equal(contadorInicial(1), 0);
});

test("FIS-CAI-04: detecta cambios de numeración y no los de vigencia", () => {
  assert.deepEqual(camposNumeracionCambiados(cai, { rangoHasta: 700 }), ["rangoHasta"]);
  assert.deepEqual(camposNumeracionCambiados(cai, { rangoHasta: 600, codigoPuntoEmision: "002" }), []);
  assert.deepEqual(camposNumeracionCambiados(cai, {}), []);
});

test("§4.1: validación de datos del CAI", () => {
  assert.deepEqual(validarDatosCai(cai), []);
  assert.equal(validarDatosCai({ ...cai, rangoHasta: 100 }).length, 1);
  assert.equal(validarDatosCai({ ...cai, codigoEstablecimiento: "1" }).length, 1);
  assert.equal(validarDatosCai({ ...cai, fechaLimite: "2027-02-30" }).length, 1);
  assert.equal(validarDatosCai({ ...cai, rangoDesde: 0 }).length, 1);
});

test("columna DATE ida y vuelta sin correrse de día", () => {
  assert.equal(fechaDeColumna(columnaDeFecha("2027-12-31")), "2027-12-31");
  assert.equal(fechaDeColumna(columnaDeFecha("2026-01-01")), "2026-01-01");
});

const datosVenta: DatosDocumentoVenta = {
  tipoDocumento: "factura",
  saleId: 42,
  controlInterno: "V-000042",
  instante: "2026-12-07T15:00:00.000Z",
  fechaEmision: "2026-12-07",
  fechaOperacion: "2026-12-07",
  paymentMethod: "CASH",
  cliente: { id: 1, nombre: "Cliente", rtn: null, direccion: null, telefono: null, email: null },
  empresa: { nombre: "Empresa", rtn: "08011999123456", direccion: "Tegucigalpa", telefono: "", email: "" },
  formato: "TICKET",
  moneda: { nombre: "Lempira", simbolo: "L" },
  impuesto: { nombre: "ISV", tasa: 15 },
  lineas: [
    { productId: 1, nombre: "A", codigo: "A1", cantidad: 3, precioUnitario: 33.33, clasificacionFiscal: "GRAVADO_15", isvIncluido: false },
    { productId: 2, nombre: "B", codigo: "B1", cantidad: 1, precioUnitario: 10, clasificacionFiscal: "EXENTO", isvIncluido: false },
  ],
};

test("FIS-SNP-05: vista previa y emisión arman el mismo documento salvo la numeración", () => {
  const cai = {
    codigo: "CAI-1234",
    codigoEstablecimiento: "001",
    codigoPuntoEmision: "001",
    codigoTipoDocumento: "01",
    rangoDesde: 1,
    rangoHasta: 500,
    fechaLimite: "2027-12-31",
  };
  const previa = construirSnapshotVenta(datosVenta, { correlativo: 7, numeroFiscal: "001-001-01-00000007", esVistaPrevia: true, cai });
  const emitida = construirSnapshotVenta(datosVenta, { correlativo: 7, numeroFiscal: "001-001-01-00000007", esVistaPrevia: false, cai });
  assert.equal(previa.snapshot.esVistaPrevia, true);
  assert.equal(emitida.snapshot.esVistaPrevia, false);
  assert.deepEqual({ ...previa.snapshot, esVistaPrevia: false }, emitida.snapshot);

  assert.equal(emitida.snapshot.numeroFiscal, "001-001-01-00000007");
  assert.deepEqual(emitida.snapshot.fiscal, {
    cai: "CAI-1234",
    rangoDesde: "001-001-01-00000001",
    rangoHasta: "001-001-01-00000500",
    fechaLimite: "2027-12-31",
    rangeStart: 1,
    rangeEnd: 500,
    validUntil: "2027-12-31",
  });
  assert.equal(emitida.desglose.importeGravado15, 99.99);
  assert.equal(emitida.desglose.isv15, 15);
  assert.equal(emitida.desglose.importeExento, 10);
  assert.equal(emitida.desglose.total, 124.99);
  assert.ok(desgloseCuadra(emitida.desglose));
});

test("FIS-IMP-01: sin numeración no hay CAI y el papel es comprobante interno", () => {
  const { snapshot } = construirSnapshotVenta(datosVenta, null);
  assert.equal(snapshot.fiscal, null);
  assert.equal(snapshot.numeroFiscal, null);
  assert.equal(snapshot.invoiceNumber, "V-000042");
});

test("D-5: la moneda del documento es la configurada", () => {
  assert.equal(monedaDelDocumento({ nombre: "Lempira", simbolo: "L" }), "Lempira");
  assert.equal(monedaDelDocumento({ nombre: " ", simbolo: "$" }), "$");
  assert.equal(monedaDelDocumento({ nombre: "", simbolo: "" }), "HNL");
});
