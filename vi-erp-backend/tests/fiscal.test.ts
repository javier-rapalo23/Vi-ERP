/**
 * Casos de prueba de referencia del estándar fiscal (§14). Ejecutar con `npm test`.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  desgloseCuadra,
  desgloseIsv,
  desgloseNota,
  desgloseVacio,
  dentroDePlazoDeAnulacion,
  detectarHuecos,
  evaluarCai,
  formatearNumeroFiscal,
  MOTIVO_NO_EMISION,
  r2,
  validarCorrelativoTalonario,
  validarNota,
  type CaiParaEvaluar,
} from "../src/core/fiscal/fiscal";
import { diasEntre, esFechaValida, fechaNegocio, formatearFechaCorta } from "../src/core/fiscal/businessDate";

const caiBase: CaiParaEvaluar = {
  rangoDesde: 1,
  rangoHasta: 500,
  ultimoCorrelativo: 0,
  fechaLimite: "2027-12-31",
  estado: "activo",
};

test("14.1 número fiscal", () => {
  assert.equal(formatearNumeroFiscal(1, 1, 1, 123), "001-001-01-00000123");
  assert.equal(formatearNumeroFiscal("001", "002", "04", 1), "001-002-04-00000001");
});

test("14.2 evaluarCai: CAI nuevo", () => {
  const e = evaluarCai(caiBase, "2026-12-06");
  assert.equal(e.usados, 0);
  assert.equal(e.disponibles, 500);
  assert.equal(e.siguienteCorrelativo, 1);
  assert.equal(e.puedeEmitir, true);
});

test("14.2 evaluarCai: rango que no empieza en 1 con contador en 0", () => {
  const e = evaluarCai({ ...caiBase, rangoDesde: 101, rangoHasta: 200 }, "2026-12-06");
  assert.equal(e.usados, 0);
  assert.equal(e.siguienteCorrelativo, 101);
});

test("14.2 evaluarCai: alerta de rango al 80 %", () => {
  const e = evaluarCai({ ...caiBase, ultimoCorrelativo: 400, alertaPorcentaje: 80 }, "2026-12-06");
  assert.equal(e.porcentaje, 80);
  assert.equal(e.alertaRango, true);
});

test("14.2 evaluarCai: agotado", () => {
  const e = evaluarCai({ ...caiBase, ultimoCorrelativo: 500 }, "2026-12-06");
  assert.equal(e.agotado, true);
  assert.equal(e.siguienteCorrelativo, null);
  assert.equal(e.motivoNoEmision, MOTIVO_NO_EMISION.agotado);
});

test("14.2 evaluarCai: el día límite sí se puede emitir", () => {
  const e = evaluarCai({ ...caiBase, fechaLimite: "2026-12-06" }, "2026-12-06");
  assert.equal(e.diasParaVencer, 0);
  assert.equal(e.vencido, false);
  assert.equal(e.puedeEmitir, true);
});

test("14.2 evaluarCai: vencido", () => {
  const e = evaluarCai({ ...caiBase, fechaLimite: "2026-12-05" }, "2026-12-06");
  assert.equal(e.vencido, true);
  assert.equal(e.motivoNoEmision, MOTIVO_NO_EMISION.vencido);
});

test("14.2 evaluarCai: inactivo tiene prioridad sobre vencido", () => {
  const e = evaluarCai({ ...caiBase, estado: "inactivo", fechaLimite: "2026-12-05" }, "2026-12-06");
  assert.equal(e.motivoNoEmision, MOTIVO_NO_EMISION.inactivo);
});

test("14.3 ISV", () => {
  assert.deepEqual(
    pick(desgloseIsv([{ monto: 115, clasificacionFiscal: "GRAVADO_15", isvIncluido: true }])),
    { importeGravado15: 100, isv15: 15, total: 115 }
  );
  assert.deepEqual(
    pick(desgloseIsv([{ monto: 100, clasificacionFiscal: "GRAVADO_15", isvIncluido: true }])),
    { importeGravado15: 86.96, isv15: 13.04, total: 100 }
  );
  assert.deepEqual(
    pick(desgloseIsv([{ monto: 100, clasificacionFiscal: "GRAVADO_15" }])),
    { importeGravado15: 100, isv15: 15, total: 115 }
  );

  const mixto = desgloseIsv([
    { monto: 500, clasificacionFiscal: "EXENTO" },
    { monto: 200, clasificacionFiscal: "EXONERADO" },
  ]);
  assert.equal(mixto.importeExento, 500);
  assert.equal(mixto.importeExonerado, 200);
  assert.equal(mixto.total, 700);

  const conBono = desgloseIsv([{ monto: 600 }, { monto: 400 }], { totalTransaccion: 1050 });
  assert.equal(conBono.importeExento, 1050);
  assert.equal(conBono.total, 1050);
  assert.ok(desgloseCuadra(conBono));
});

test("14.3 línea sin clasificación usa la clasificación por omisión (FIS-CAT-04)", () => {
  const d = desgloseIsv([{ monto: 100 }], { clasificacionPorOmision: "GRAVADO_18" });
  assert.equal(d.importeGravado18, 100);
  assert.equal(d.isv18, 18);
  assert.equal(d.total, 118);
});

test("FIS-ISV-02: el desglose cuadra al centavo con montos incómodos", () => {
  const lineas = [0.01, 0.07, 1.005, 33.33, 99.99, 12.345].map((monto, i) => ({
    monto,
    clasificacionFiscal: (["GRAVADO_15", "GRAVADO_18", "EXENTO"] as const)[i % 3],
    isvIncluido: i % 2 === 0,
  }));
  assert.ok(desgloseCuadra(desgloseIsv(lineas)));
});

test("14.4 notas: prorrateo", () => {
  const gravado = { ...desgloseVacio(), importeGravado15: 100, isv15: 15, total: 115 };
  assert.deepEqual(pick(desgloseNota(gravado, 57.5)), { importeGravado15: 50, isv15: 7.5, total: 57.5 });

  const mixto = { ...desgloseVacio(), importeExento: 100, importeGravado15: 100, isv15: 15, total: 215 };
  const nota = desgloseNota(mixto, 50);
  assert.equal(nota.importeExento, 23.26);
  assert.equal(nota.importeGravado15, 23.25);
  assert.equal(nota.isv15, 3.49);
  assert.equal(r2(nota.importeExento + nota.importeGravado15 + nota.isv15), 50);
  assert.ok(desgloseCuadra(nota));
});

test("14.4 notas: techo de la nota de crédito", () => {
  const origen = { tipoDocumento: "factura", estado: "emitido", total: 1000 };
  const rechazo = validarNota({
    tipo: "nota_credito",
    monto: 701,
    origen,
    notasDelOrigen: [
      { tipoDocumento: "nota_credito", total: 400, estado: "emitido" },
      { tipoDocumento: "nota_debito", total: 100, estado: "emitido" },
    ],
  });
  assert.match(rechazo ?? "", /700\.00/);

  const aceptada = validarNota({
    tipo: "nota_credito",
    monto: 1000,
    origen,
    notasDelOrigen: [{ tipoDocumento: "nota_credito", total: 400, estado: "anulado" }],
  });
  assert.equal(aceptada, null);

  const sobreNota = validarNota({
    tipo: "nota_debito",
    monto: 10,
    origen: { tipoDocumento: "nota_credito", estado: "emitido", total: 50 },
    notasDelOrigen: [],
  });
  assert.match(sobreNota ?? "", /otra nota/);
});

test("14.5 plazo de anulación en fecha de Honduras", () => {
  const nov5 = new Date("2026-11-05T16:00:00Z"); // 10:00 local
  assert.equal(dentroDePlazoDeAnulacion(nov5, "2026-11-30"), true);
  assert.equal(dentroDePlazoDeAnulacion(nov5, "2026-12-01"), false);
  const nov30Noche = new Date("2026-12-01T01:00:00Z"); // 2026-11-30 19:00 local
  assert.equal(dentroDePlazoDeAnulacion(nov30Noche, "2026-11-30"), true);
});

test("14.6 huecos del libro", () => {
  assert.deepEqual(detectarHuecos([1, 2, 5, 6]), [{ desde: 3, hasta: 4, cantidad: 2 }]);
  assert.deepEqual(detectarHuecos([10, 11, 12]), []);
});

test("FIS-NUM-06: talonario dentro del rango", () => {
  assert.equal(validarCorrelativoTalonario(caiBase, 10), null);
  assert.notEqual(validarCorrelativoTalonario(caiBase, 501), null);
  assert.notEqual(validarCorrelativoTalonario(caiBase, null), null);
});

test("fecha de negocio (FIS-P-04)", () => {
  // 2026-12-07 03:00 UTC = 2026-12-06 21:00 en Honduras
  assert.equal(fechaNegocio(new Date("2026-12-07T03:00:00Z")), "2026-12-06");
  assert.equal(esFechaValida("2026-02-29"), false);
  assert.equal(esFechaValida("2028-02-29"), true);
  assert.equal(diasEntre("2026-12-06", "2027-01-05"), 30);
  assert.equal(formatearFechaCorta("2027-12-31"), "31/12/2027");
});

function pick(d: ReturnType<typeof desgloseIsv>) {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(d)) if (v !== 0) out[k] = v;
  return out;
}
