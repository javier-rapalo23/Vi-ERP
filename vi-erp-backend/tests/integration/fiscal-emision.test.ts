/**
 * Integración de la fase 1 contra PostgreSQL: §14.7 (concurrencia) y constraints del §13.
 * Se ejecuta con `npm run test:integration` (ver scripts/test-integration.ts), nunca con `npm test`.
 * Las pruebas de un archivo corren en orden: la primera prepara los datos y la última cierra.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/infrastructure/database/client";
import { SaleRepository } from "../../src/infrastructure/database/repositories/VentaRepository";
import { Sale } from "../../src/core/entities/Venta";
import { fechaNegocio } from "../../src/core/fiscal/businessDate";
import { actualizarCai, crearCai, eliminarCai } from "../../src/infrastructure/fiscal/caiService";
import { tomarCorrelativo } from "../../src/infrastructure/fiscal/emisionFiscal";
import { FiscalError } from "../../src/infrastructure/fiscal/fiscalConfig";

const repo = new SaleRepository();
let customerId = 0;
let productId = 0;
let caiId = 0;

async function setting(key: string, value: string) {
  await prisma.setting.upsert({
    where: { key },
    update: { value, isActive: true },
    create: { key, name: key, value, group: "PRUEBA" },
  });
}

function venta() {
  return new Sale(customerId, "CASH", [{ id: productId, quantity: 1, price: 10 }]);
}

async function contador(id = caiId) {
  return (await prisma.fiscalCai.findUniqueOrThrow({ where: { id } })).ultimoCorrelativo;
}

test("preparación: configuración, cliente, producto y CAI de factura", async () => {
  await setting("EMPRESA_NOMBRE", "Empresa de prueba");
  await setting("EMPRESA_RTN", "08011999123456");
  await setting("EMPRESA_DIRECCION", "Tegucigalpa");
  await setting("IMPUESTO_TASA", "15");
  // Una base nueva puede traer un CAI migrado de la configuración por omisión.
  await prisma.fiscalCai.deleteMany({ where: { documentos: { none: {} } } });

  customerId = (await prisma.customer.create({ data: { name: "Cliente prueba fiscal" } })).id;
  productId = (
    await prisma.product.create({
      data: { name: "Producto prueba fiscal", code: `PF-${Date.now()}`, price: 10, cost: 5, stock: 1000 },
    })
  ).id;

  const cai = await crearCai(
    {
      tipoDocumento: "factura",
      codigo: `IT-CAI-${Date.now()}`,
      codigoEstablecimiento: "001",
      codigoPuntoEmision: "001",
      codigoTipoDocumento: "01",
      rangoDesde: 1,
      rangoHasta: 500,
      fechaLimite: "2099-12-31",
      modo: "SISTEMA",
      alertaPorcentaje: 80,
      alertaDiasPrevios: 30,
    },
    null
  );
  caiId = cai.id;
});

test("emisión: documento, control interno, total con ISV y bitácora", async () => {
  const resultado = await repo.create(venta(), { usuarioId: null });
  assert.equal(resultado.fiscalDocument?.numeroCompleto, "001-001-01-00000001");
  assert.equal(resultado.invoiceNumber, `V-${String(resultado.id).padStart(6, "0")}`);
  assert.equal(resultado.total, 11.5);

  const documento = await prisma.fiscalDocument.findUniqueOrThrow({ where: { saleTransactionId: resultado.id } });
  assert.equal(documento.total.toString(), "11.5");
  assert.equal(documento.isv15.toString(), "1.5");
  const bitacora = await prisma.fiscalAuditLog.findFirst({ where: { accion: "emision", documentoId: documento.id } });
  assert.ok(bitacora);
});

test("§14.7: emisiones simultáneas → números consecutivos distintos, sin huecos", async () => {
  const antes = await contador();
  const resultados = await Promise.all(Array.from({ length: 8 }, () => repo.create(venta())));
  const correlativos = (
    await prisma.fiscalDocument.findMany({
      where: { saleTransactionId: { in: resultados.map((r) => r.id) } },
      select: { correlativo: true },
    })
  )
    .map((d) => d.correlativo)
    .sort((a, b) => a - b);
  assert.deepEqual(correlativos, Array.from({ length: 8 }, (_, i) => antes + 1 + i));
  assert.equal(await contador(), antes + 8);
});

test("§14.7: una emisión que falla después de tomar el número no lo consume", async () => {
  const antes = await contador();
  await assert.rejects(
    prisma.$transaction(async (tx) => {
      const tomado = await tomarCorrelativo(tx, { tipoDocumento: "factura", hoy: fechaNegocio() });
      assert.equal(tomado.correlativo, antes + 1);
      throw new Error("falla después de tomar el número");
    }),
    /falla después/
  );
  assert.equal(await contador(), antes);

  const siguiente = await repo.create(venta());
  assert.equal(siguiente.fiscalDocument?.numeroCompleto, `001-001-01-${String(antes + 1).padStart(8, "0")}`);
});

test("una venta que falla por stock no consume número", async () => {
  const antes = await contador();
  await assert.rejects(repo.create(new Sale(customerId, "CASH", [{ id: productId, quantity: 999_999, price: 10 }])), /Stock insuficiente/);
  assert.equal(await contador(), antes);
});

test("FIS-CAI-06: la base rechaza borrar un CAI con documentos", async () => {
  await assert.rejects(prisma.$executeRaw`DELETE FROM "FiscalCai" WHERE "id" = ${caiId}`);
  await assert.rejects(eliminarCai(caiId, null), (e: unknown) => e instanceof FiscalError && e.status === 409);
});

test("FIS-CAI-01: la base rechaza dos CAI activos del mismo tipo", async () => {
  await assert.rejects(prisma.$executeRaw`
    INSERT INTO "FiscalCai" ("tipoDocumento", "codigo", "codigoEstablecimiento", "codigoPuntoEmision",
      "codigoTipoDocumento", "rangoDesde", "rangoHasta", "fechaLimite", "estado", "ultimoCorrelativo", "updatedAt")
    VALUES ('factura', ${`DUP-${Date.now()}`}, '001', '001', '01', 1, 10, '2099-12-31', 'activo', 0, NOW())
  `);
});

test("FIS-CAI-07: la base rechaza un contador fuera del rango", async () => {
  await assert.rejects(prisma.$executeRaw`UPDATE "FiscalCai" SET "ultimoCorrelativo" = "rangoHasta" + 1 WHERE "id" = ${caiId}`);
});

test("FIS-EMI-10: la base rechaza un documento sin transacción ni documento de origen", async () => {
  await assert.rejects(prisma.$executeRaw`
    INSERT INTO "FiscalDocument" ("caiId", "tipoDocumento", "correlativo", "numeroCompleto", "fechaEmision",
      "businessDate", "total", "moneda", "snapshot", "formatoVersion")
    VALUES (${caiId}, 'factura', 499, '001-001-01-00000499', CURRENT_DATE, CURRENT_DATE, 1, 'HNL', '{}'::jsonb, 2)
  `);
});

test("FIS-EMI-03: la base rechaza un segundo documento para la misma venta", async () => {
  const documento = await prisma.fiscalDocument.findFirstOrThrow({ where: { caiId } });
  await assert.rejects(prisma.$executeRaw`
    INSERT INTO "FiscalDocument" ("caiId", "tipoDocumento", "correlativo", "numeroCompleto", "fechaEmision",
      "businessDate", "saleTransactionId", "total", "moneda", "snapshot", "formatoVersion")
    VALUES (${caiId}, 'factura', 498, '001-001-01-00000498', CURRENT_DATE, CURRENT_DATE,
      ${documento.saleTransactionId}, 1, 'HNL', '{}'::jsonb, 2)
  `);
});

test("FIS-CAI-04: con documentos no cambia la numeración, sí la fecha límite", async () => {
  await assert.rejects(actualizarCai(caiId, { rangoHasta: 900 }, null), (e: unknown) => e instanceof FiscalError && e.code === "CAI_CON_DOCUMENTOS");
  const cambiado = await actualizarCai(caiId, { fechaLimite: "2099-06-30" }, null);
  assert.equal(cambiado.fechaLimite, "2099-06-30");
});

test("FIS-NUM-06/07: talonario dentro del rango y contador en el máximo", async () => {
  const boleta = await crearCai(
    {
      tipoDocumento: "boleta_compra",
      codigo: `IT-BOL-${Date.now()}`,
      codigoEstablecimiento: "001",
      codigoPuntoEmision: "001",
      codigoTipoDocumento: "99",
      rangoDesde: 1,
      rangoHasta: 50,
      fechaLimite: "2099-12-31",
      modo: "TALONARIO",
      alertaPorcentaje: 80,
      alertaDiasPrevios: 30,
    },
    null
  );
  const hoy = fechaNegocio();
  await prisma.$transaction((tx) => tomarCorrelativo(tx, { tipoDocumento: "boleta_compra", hoy, numeroTalonario: 5 }));
  await prisma.$transaction((tx) => tomarCorrelativo(tx, { tipoDocumento: "boleta_compra", hoy, numeroTalonario: 3 }));
  assert.equal(await contador(boleta.id), 5);
  await assert.rejects(
    prisma.$transaction((tx) => tomarCorrelativo(tx, { tipoDocumento: "boleta_compra", hoy, numeroTalonario: 51 })),
    (e: unknown) => e instanceof FiscalError && e.code === "TALONARIO_INVALIDO"
  );
  await assert.rejects(
    prisma.$transaction((tx) => tomarCorrelativo(tx, { tipoDocumento: "boleta_compra", hoy })),
    (e: unknown) => e instanceof FiscalError && e.code === "TALONARIO_INVALIDO"
  );
});

test("FIS-CAI-02/03: el alta desactiva el activo; un CAI sin usar no se duplica", async () => {
  const datos = {
    tipoDocumento: "factura" as const,
    codigoEstablecimiento: "001",
    codigoPuntoEmision: "001",
    codigoTipoDocumento: "01",
    rangoDesde: 501,
    rangoHasta: 1000,
    fechaLimite: "2099-12-31",
    modo: "SISTEMA" as const,
    alertaPorcentaje: 80,
    alertaDiasPrevios: 30,
  };
  const nuevo = await crearCai({ ...datos, codigo: `IT-CAI2-${Date.now()}` }, null);
  assert.equal(nuevo.estado, "activo");
  assert.equal(nuevo.proximoNumero, "001-001-01-00000501");
  assert.equal((await prisma.fiscalCai.findUniqueOrThrow({ where: { id: caiId } })).estado, "inactivo");

  await assert.rejects(
    crearCai({ ...datos, codigo: `IT-CAI3-${Date.now()}` }, null),
    (e: unknown) => e instanceof FiscalError && e.code === "CAI_SIN_DOCUMENTOS"
  );

  const conNuevo = await repo.create(venta());
  assert.equal(conNuevo.fiscalDocument?.numeroCompleto, "001-001-01-00000501");
});

test("cierre", async () => {
  await prisma.$disconnect();
});
