-- Estándar fiscal, fase 1: CAI, documentos y bitácora fiscal como tablas.
-- Ver PLAN_ESTANDAR_FISCAL.md en la raíz del repositorio y estandar-fiscal.md (§4, §6, §12, §13).
--
-- Partes escritas a mano (Prisma no las modela): los CHECK, el índice único parcial
-- "FiscalCai_activo_por_tipo", la migración de datos y los permisos fiscales.

-- CreateTable
CREATE TABLE "FiscalCai" (
    "id" SERIAL NOT NULL,
    "tipoDocumento" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "codigoEstablecimiento" TEXT NOT NULL,
    "codigoPuntoEmision" TEXT NOT NULL,
    "codigoTipoDocumento" TEXT NOT NULL,
    "rangoDesde" INTEGER NOT NULL,
    "rangoHasta" INTEGER NOT NULL,
    "fechaLimite" DATE NOT NULL,
    "modo" TEXT NOT NULL DEFAULT 'SISTEMA',
    "estado" TEXT NOT NULL DEFAULT 'activo',
    "ultimoCorrelativo" INTEGER NOT NULL,
    "alertaPorcentaje" INTEGER NOT NULL DEFAULT 80,
    "alertaDiasPrevios" INTEGER NOT NULL DEFAULT 30,
    "notas" TEXT,
    "creadoPor" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FiscalCai_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FiscalDocument" (
    "id" SERIAL NOT NULL,
    "caiId" INTEGER NOT NULL,
    "tipoDocumento" TEXT NOT NULL,
    "correlativo" INTEGER NOT NULL,
    "numeroCompleto" TEXT NOT NULL,
    "estado" TEXT NOT NULL DEFAULT 'emitido',
    "fechaEmision" DATE NOT NULL,
    "businessDate" DATE NOT NULL,
    "emitidoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "emitidoPor" INTEGER,
    "saleTransactionId" INTEGER,
    "purchaseTransactionId" INTEGER,
    "documentoOrigenId" INTEGER,
    "notaMotivo" TEXT,
    "importeExento" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "importeExonerado" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "importeGravado15" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "isv15" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "importeGravado18" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "isv18" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "total" DECIMAL(12,2) NOT NULL,
    "moneda" TEXT NOT NULL,
    "snapshot" JSONB NOT NULL,
    "formatoVersion" INTEGER NOT NULL,
    "anuladoEn" TIMESTAMP(3),
    "anuladoPor" INTEGER,
    "anulacionMotivo" TEXT,
    "copiaFisicaResguardada" BOOLEAN NOT NULL DEFAULT false,
    "copiaFisicaUbicacion" TEXT,

    CONSTRAINT "FiscalDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FiscalAuditLog" (
    "id" SERIAL NOT NULL,
    "accion" TEXT NOT NULL,
    "documentoId" INTEGER,
    "caiId" INTEGER,
    "usuarioId" INTEGER,
    "detalle" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FiscalAuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "FiscalCai_codigo_key" ON "FiscalCai"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "FiscalDocument_numeroCompleto_key" ON "FiscalDocument"("numeroCompleto");

-- CreateIndex
CREATE UNIQUE INDEX "FiscalDocument_saleTransactionId_key" ON "FiscalDocument"("saleTransactionId");

-- CreateIndex
CREATE UNIQUE INDEX "FiscalDocument_purchaseTransactionId_key" ON "FiscalDocument"("purchaseTransactionId");

-- CreateIndex
CREATE INDEX "FiscalDocument_tipoDocumento_fechaEmision_idx" ON "FiscalDocument"("tipoDocumento", "fechaEmision");

-- CreateIndex
CREATE INDEX "FiscalDocument_documentoOrigenId_idx" ON "FiscalDocument"("documentoOrigenId");

-- CreateIndex
CREATE UNIQUE INDEX "FiscalDocument_caiId_correlativo_key" ON "FiscalDocument"("caiId", "correlativo");

-- CreateIndex
CREATE INDEX "FiscalAuditLog_documentoId_idx" ON "FiscalAuditLog"("documentoId");

-- CreateIndex
CREATE INDEX "FiscalAuditLog_caiId_idx" ON "FiscalAuditLog"("caiId");

-- CreateIndex
CREATE INDEX "FiscalAuditLog_createdAt_idx" ON "FiscalAuditLog"("createdAt");

-- AddForeignKey
ALTER TABLE "FiscalDocument" ADD CONSTRAINT "FiscalDocument_caiId_fkey" FOREIGN KEY ("caiId") REFERENCES "FiscalCai"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FiscalDocument" ADD CONSTRAINT "FiscalDocument_saleTransactionId_fkey" FOREIGN KEY ("saleTransactionId") REFERENCES "Sale"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FiscalDocument" ADD CONSTRAINT "FiscalDocument_purchaseTransactionId_fkey" FOREIGN KEY ("purchaseTransactionId") REFERENCES "Purchase"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FiscalDocument" ADD CONSTRAINT "FiscalDocument_documentoOrigenId_fkey" FOREIGN KEY ("documentoOrigenId") REFERENCES "FiscalDocument"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- ─── Constraints del §13 ────────────────────────────────────────────────────────

-- FIS-CAI-07 y validaciones del §4.1.
ALTER TABLE "FiscalCai"
  ADD CONSTRAINT "FiscalCai_rango_check"
    CHECK ("rangoDesde" >= 1 AND "rangoHasta" >= "rangoDesde" AND "rangoHasta" <= 99999999),
  ADD CONSTRAINT "FiscalCai_ultimoCorrelativo_check"
    CHECK ("ultimoCorrelativo" >= 0 AND "ultimoCorrelativo" <= "rangoHasta"),
  ADD CONSTRAINT "FiscalCai_codigo_check"
    CHECK (char_length("codigo") BETWEEN 4 AND 50),
  ADD CONSTRAINT "FiscalCai_segmentos_check"
    CHECK ("codigoEstablecimiento" ~ '^[0-9]{3}$'
       AND "codigoPuntoEmision" ~ '^[0-9]{3}$'
       AND "codigoTipoDocumento" ~ '^[0-9]{2}$'),
  ADD CONSTRAINT "FiscalCai_modo_check" CHECK ("modo" IN ('SISTEMA', 'TALONARIO')),
  ADD CONSTRAINT "FiscalCai_estado_check" CHECK ("estado" IN ('activo', 'inactivo')),
  ADD CONSTRAINT "FiscalCai_alertas_check"
    CHECK ("alertaPorcentaje" BETWEEN 1 AND 100 AND "alertaDiasPrevios" BETWEEN 0 AND 365);

-- FIS-CAI-01: como máximo un CAI activo por tipo de documento.
CREATE UNIQUE INDEX "FiscalCai_activo_por_tipo" ON "FiscalCai"("tipoDocumento") WHERE "estado" = 'activo';

-- FIS-EMI-10: exactamente una transacción, o ninguna y un documento de origen (notas).
-- Los CHECK comprueban la forma, no el tipo: el catálogo de tipos sigue en código (FIS-CAT-01).
ALTER TABLE "FiscalDocument"
  ADD CONSTRAINT "FiscalDocument_origen_check"
    CHECK ((num_nonnulls("saleTransactionId", "purchaseTransactionId") = 1 AND "documentoOrigenId" IS NULL)
        OR (num_nonnulls("saleTransactionId", "purchaseTransactionId") = 0 AND "documentoOrigenId" IS NOT NULL)),
  ADD CONSTRAINT "FiscalDocument_nota_check"
    CHECK ("documentoOrigenId" IS NULL OR ("notaMotivo" IS NOT NULL AND "documentoOrigenId" <> "id")),
  ADD CONSTRAINT "FiscalDocument_anulacion_check"
    CHECK ("estado" <> 'anulado'
        OR ("anuladoEn" IS NOT NULL AND "anuladoPor" IS NOT NULL AND "anulacionMotivo" IS NOT NULL)),
  ADD CONSTRAINT "FiscalDocument_estado_check" CHECK ("estado" IN ('emitido', 'anulado')),
  ADD CONSTRAINT "FiscalDocument_correlativo_check" CHECK ("correlativo" BETWEEN 1 AND 99999999);

-- ─── Migración de datos ─────────────────────────────────────────────────────────

-- 1. El CAI de factura configurado en "Setting" pasa a "FiscalCai", con el contador actual.
--    Si la configuración está incompleta o inválida no se migra nada: la migración sigue y el CAI
--    se carga en Mantenimientos › CAI.
DO $$
DECLARE
  v_cai   TEXT := (SELECT btrim("value") FROM "Setting" WHERE "key" = 'FACTURA_CAI');
  v_est   TEXT := (SELECT btrim("value") FROM "Setting" WHERE "key" = 'FACTURA_ESTABLECIMIENTO');
  v_pto   TEXT := (SELECT btrim("value") FROM "Setting" WHERE "key" = 'FACTURA_PUNTO_EMISION');
  v_tt    TEXT := (SELECT btrim("value") FROM "Setting" WHERE "key" = 'FACTURA_TIPO_DOCUMENTO');
  v_desde TEXT := (SELECT btrim("value") FROM "Setting" WHERE "key" = 'FACTURA_RANGO_DESDE');
  v_hasta TEXT := (SELECT btrim("value") FROM "Setting" WHERE "key" = 'FACTURA_RANGO_HASTA');
  v_lim   TEXT := (SELECT btrim("value") FROM "Setting" WHERE "key" = 'FACTURA_FECHA_LIMITE');
  v_cnt   TEXT := (SELECT btrim("value") FROM "Setting" WHERE "key" = 'FACTURA_CORRELATIVO_ACTUAL');
  v_pct   TEXT := (SELECT btrim("value") FROM "Setting" WHERE "key" = 'FACTURA_ALERTA_PORCENTAJE');
  v_dias  TEXT := (SELECT btrim("value") FROM "Setting" WHERE "key" = 'FACTURA_ALERTA_DIAS');
  n_desde INTEGER;
  n_hasta INTEGER;
  n_cnt   INTEGER;
  n_pct   INTEGER;
  n_dias  INTEGER;
  d_lim   DATE;
  n_id    INTEGER;
BEGIN
  IF char_length(COALESCE(v_cai, '')) NOT BETWEEN 4 AND 50
     OR COALESCE(v_est, '') !~ '^[0-9]{3}$'
     OR COALESCE(v_pto, '') !~ '^[0-9]{3}$'
     OR COALESCE(v_tt, '') !~ '^[0-9]{2}$'
     OR COALESCE(v_desde, '') !~ '^[0-9]{1,8}$'
     OR COALESCE(v_hasta, '') !~ '^[0-9]{1,8}$'
     OR COALESCE(v_lim, '') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN
    RAISE NOTICE 'Fase fiscal 1: la configuración no tiene un CAI completo y válido; no se migra. Cargarlo en Mantenimientos > CAI.';
    RETURN;
  END IF;

  n_desde := v_desde::INTEGER;
  n_hasta := v_hasta::INTEGER;
  IF n_desde < 1 OR n_hasta < n_desde THEN
    RAISE NOTICE 'Fase fiscal 1: rango del CAI inválido (% a %); no se migra.', n_desde, n_hasta;
    RETURN;
  END IF;

  BEGIN
    d_lim := v_lim::DATE;
  EXCEPTION WHEN others THEN
    RAISE NOTICE 'Fase fiscal 1: fecha límite del CAI inválida (%); no se migra.', v_lim;
    RETURN;
  END;

  n_cnt  := CASE WHEN COALESCE(v_cnt, '') ~ '^[0-9]{1,9}$' THEN v_cnt::INTEGER ELSE 0 END;
  n_pct  := CASE WHEN COALESCE(v_pct, '') ~ '^[0-9]{1,3}$' THEN v_pct::INTEGER END;
  n_pct  := CASE WHEN n_pct BETWEEN 1 AND 100 THEN n_pct ELSE 80 END;
  n_dias := CASE WHEN COALESCE(v_dias, '') ~ '^[0-9]{1,3}$' THEN v_dias::INTEGER END;
  n_dias := CASE WHEN n_dias BETWEEN 0 AND 365 THEN n_dias ELSE 30 END;

  INSERT INTO "FiscalCai" (
    "tipoDocumento", "codigo", "codigoEstablecimiento", "codigoPuntoEmision", "codigoTipoDocumento",
    "rangoDesde", "rangoHasta", "fechaLimite", "modo", "estado", "ultimoCorrelativo",
    "alertaPorcentaje", "alertaDiasPrevios", "notas", "createdAt", "updatedAt"
  ) VALUES (
    'factura', v_cai, v_est, v_pto, v_tt,
    n_desde, n_hasta, d_lim, 'SISTEMA', 'activo', LEAST(GREATEST(n_cnt, n_desde - 1), n_hasta),
    n_pct, n_dias, 'Migrado de la configuración (fase fiscal 1).', NOW(), NOW()
  )
  ON CONFLICT ("codigo") DO NOTHING
  RETURNING "id" INTO n_id;

  IF n_id IS NOT NULL THEN
    INSERT INTO "FiscalAuditLog" ("accion", "caiId", "detalle", "createdAt")
    VALUES ('cai_alta', n_id, jsonb_build_object('origen', 'migracion_fase1', 'contadorAnterior', n_cnt), NOW());
  END IF;
END $$;

-- 2. CAI anteriores que solo constan en facturas con snapshot v2 (fase 0): se reconstruyen inactivos.
INSERT INTO "FiscalCai" (
  "tipoDocumento", "codigo", "codigoEstablecimiento", "codigoPuntoEmision", "codigoTipoDocumento",
  "rangoDesde", "rangoHasta", "fechaLimite", "modo", "estado", "ultimoCorrelativo",
  "notas", "createdAt", "updatedAt"
)
SELECT 'factura', f."cai", f."est", f."pto", f."tt",
       f."desde", f."hasta", f."lim", 'SISTEMA', 'inactivo', LEAST(GREATEST(f."ultimo", f."desde" - 1), f."hasta"),
       'Reconstruido de facturas emitidas (fase fiscal 1).', NOW(), NOW()
FROM (
  SELECT s."invoiceSnapshot"->'fiscal'->>'cai'                          AS "cai",
         min(split_part(s."invoiceSnapshot"->>'numeroFiscal', '-', 1))  AS "est",
         min(split_part(s."invoiceSnapshot"->>'numeroFiscal', '-', 2))  AS "pto",
         min(split_part(s."invoiceSnapshot"->>'numeroFiscal', '-', 3))  AS "tt",
         min((s."invoiceSnapshot"->'fiscal'->>'rangeStart')::INTEGER)   AS "desde",
         max((s."invoiceSnapshot"->'fiscal'->>'rangeEnd')::INTEGER)     AS "hasta",
         max((s."invoiceSnapshot"->'fiscal'->>'validUntil')::DATE)      AS "lim",
         max((s."invoiceSnapshot"->>'correlativo')::INTEGER)            AS "ultimo"
  FROM "Sale" s
  WHERE s."invoiceSnapshot"->>'formatoVersion' = '2'
    AND s."invoiceSnapshot"->'fiscal'->>'cai' IS NOT NULL
  GROUP BY 1
) f
WHERE NOT EXISTS (SELECT 1 FROM "FiscalCai" c WHERE c."codigo" = f."cai");

-- 3. Las facturas emitidas con snapshot v2 (fase 0) pasan a "FiscalDocument".
--    Las ventas "FAC-…" anteriores quedan como históricas sin documento (decisión D-3 pendiente).
INSERT INTO "FiscalDocument" (
  "caiId", "tipoDocumento", "correlativo", "numeroCompleto", "estado", "fechaEmision", "businessDate",
  "emitidoEn", "saleTransactionId",
  "importeExento", "importeExonerado", "importeGravado15", "isv15", "importeGravado18", "isv18", "total",
  "moneda", "snapshot", "formatoVersion"
)
SELECT c."id", 'factura',
       (s."invoiceSnapshot"->>'correlativo')::INTEGER,
       s."invoiceSnapshot"->>'numeroFiscal',
       'emitido',
       (s."invoiceSnapshot"->>'fechaEmision')::DATE,
       COALESCE(s."invoiceSnapshot"->>'fechaOperacion', s."invoiceSnapshot"->>'fechaEmision')::DATE,
       s."date",
       s."id",
       COALESCE((s."invoiceSnapshot"->'desglose'->>'importeExento')::NUMERIC, 0),
       COALESCE((s."invoiceSnapshot"->'desglose'->>'importeExonerado')::NUMERIC, 0),
       COALESCE((s."invoiceSnapshot"->'desglose'->>'importeGravado15')::NUMERIC, 0),
       COALESCE((s."invoiceSnapshot"->'desglose'->>'isv15')::NUMERIC, 0),
       COALESCE((s."invoiceSnapshot"->'desglose'->>'importeGravado18')::NUMERIC, 0),
       COALESCE((s."invoiceSnapshot"->'desglose'->>'isv18')::NUMERIC, 0),
       (s."invoiceSnapshot"->'desglose'->>'total')::NUMERIC,
       COALESCE(NULLIF(btrim(s."invoiceSnapshot"->'currency'->>'name'), ''), 'HNL'),
       s."invoiceSnapshot",
       2
FROM "Sale" s
JOIN "FiscalCai" c ON c."codigo" = s."invoiceSnapshot"->'fiscal'->>'cai'
WHERE s."invoiceSnapshot"->>'formatoVersion' = '2'
ON CONFLICT DO NOTHING;

-- El contador de cada CAI nunca queda por debajo de lo ya emitido (FIS-NUM-07).
UPDATE "FiscalCai" AS c
SET "ultimoCorrelativo" = LEAST(GREATEST(c."ultimoCorrelativo", d."maximo"), c."rangoHasta"), "updatedAt" = NOW()
FROM (SELECT "caiId", max("correlativo") AS "maximo" FROM "FiscalDocument" GROUP BY "caiId") AS d
WHERE d."caiId" = c."id";

-- 4. Las claves del CAI en "Setting" quedan obsoletas: se ocultan y conservan como historial.
UPDATE "Setting"
SET "isActive" = false,
    "description" = '[Obsoleto: el CAI se administra en Mantenimientos > CAI] ' || COALESCE("description", ''),
    "updatedAt" = NOW()
WHERE "key" IN (
  'FACTURA_CAI', 'FACTURA_ESTABLECIMIENTO', 'FACTURA_PUNTO_EMISION', 'FACTURA_TIPO_DOCUMENTO',
  'FACTURA_RANGO_DESDE', 'FACTURA_RANGO_HASTA', 'FACTURA_FECHA_LIMITE',
  'FACTURA_ALERTA_PORCENTAJE', 'FACTURA_ALERTA_DIAS', 'FACTURA_CORRELATIVO_ACTUAL'
) AND "isActive" = true;

-- ─── Permisos fiscales (§12.2) ──────────────────────────────────────────────────

INSERT INTO "Permission" ("name", "description") VALUES
  ('fiscal.emitir', 'Emitir documentos fiscales'),
  ('fiscal.anular', 'Anular documentos fiscales'),
  ('fiscal.nota', 'Emitir notas de crédito y débito')
ON CONFLICT ("name") DO NOTHING;

-- Los roles que hoy registran ventas siguen pudiendo facturar.
INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT DISTINCT rp."roleId", p."id"
FROM "RolePermission" rp
JOIN "Permission" venta ON venta."id" = rp."permissionId" AND venta."name" IN ('ventas.crear', 'ventas.*', 'ventas.all')
CROSS JOIN "Permission" p
WHERE p."name" = 'fiscal.emitir'
  AND NOT EXISTS (SELECT 1 FROM "RolePermission" x WHERE x."roleId" = rp."roleId" AND x."permissionId" = p."id");

-- El rol administrador recibe los tres.
INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "Role" r
CROSS JOIN "Permission" p
WHERE upper(r."name") = 'ADMIN'
  AND p."name" IN ('fiscal.emitir', 'fiscal.anular', 'fiscal.nota')
  AND NOT EXISTS (SELECT 1 FROM "RolePermission" x WHERE x."roleId" = r."id" AND x."permissionId" = p."id");
