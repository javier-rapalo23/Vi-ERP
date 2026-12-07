-- Estándar fiscal, fase 0: numeración EEE-PPP-TT-CCCCCCCC y configuración del CAI.
-- Solo datos de configuración; no cambia tablas. Ver PLAN_ESTANDAR_FISCAL.md en la raíz del repositorio.

-- Segmentos del número fiscal (FIS-NUM-01) y umbrales de alerta del CAI (§4.1).
-- El SAR autoriza estos códigos junto con el CAI: revisarlos antes de la primera venta.
INSERT INTO "Setting" ("key", "name", "value", "description", "group", "isActive", "createdAt", "updatedAt")
VALUES
  ('FACTURA_ESTABLECIMIENTO', 'Código de establecimiento', '001', 'Segmento EEE del número fiscal (3 dígitos, como lo autorizó el SAR)', 'FACTURA', true, NOW(), NOW()),
  ('FACTURA_PUNTO_EMISION', 'Código de punto de emisión', '001', 'Segmento PPP del número fiscal (3 dígitos, como lo autorizó el SAR)', 'FACTURA', true, NOW(), NOW()),
  ('FACTURA_TIPO_DOCUMENTO', 'Código de tipo de documento', '01', 'Segmento TT del número fiscal (2 dígitos; factura = 01)', 'FACTURA', true, NOW(), NOW()),
  ('FACTURA_ALERTA_PORCENTAJE', 'Alerta de rango consumido (%)', '80', 'Avisar cuando el rango del CAI llegue a este porcentaje (1-100)', 'FACTURA', true, NOW(), NOW()),
  ('FACTURA_ALERTA_DIAS', 'Alerta de vencimiento (días)', '30', 'Avisar estos días antes de la fecha límite del CAI (0-365)', 'FACTURA', true, NOW(), NOW()),
  ('FACTURA_CORRELATIVO_ACTUAL', 'Correlativo actual', '0', 'Último correlativo emitido. Lo administra el sistema', 'FACTURA', true, NOW(), NOW())
ON CONFLICT ("key") DO NOTHING;

UPDATE "Setting"
SET "description" = 'Último correlativo emitido. Lo administra el sistema: no se edita a mano', "updatedAt" = NOW()
WHERE "key" = 'FACTURA_CORRELATIVO_ACTUAL';

UPDATE "Setting"
SET "description" = 'Fecha límite de emisión del CAI (AAAA-MM-DD). Ese día todavía se puede facturar', "updatedAt" = NOW()
WHERE "key" = 'FACTURA_FECHA_LIMITE';

UPDATE "Setting"
SET "name" = 'Tasa de ISV (%)', "description" = 'Tasa por omisión de los productos: 0 (exento), 15 o 18', "updatedAt" = NOW()
WHERE "key" = 'IMPUESTO_TASA';

-- El número fiscal ya no usa prefijo ni longitud configurables (FIS-NUM-01).
UPDATE "Setting" SET "isActive" = false, "updatedAt" = NOW()
WHERE "key" IN ('FACTURA_PREFIJO', 'FACTURA_LONGITUD');

-- EMPRESA_RUC duplicaba a EMPRESA_RTN: se conserva el dato en RTN y se oculta RUC.
UPDATE "Setting" AS rtn
SET "value" = ruc."value", "updatedAt" = NOW()
FROM "Setting" AS ruc
WHERE rtn."key" = 'EMPRESA_RTN' AND ruc."key" = 'EMPRESA_RUC'
  AND btrim(rtn."value") = '' AND btrim(ruc."value") <> '';

UPDATE "Setting" SET "isActive" = false, "updatedAt" = NOW() WHERE "key" = 'EMPRESA_RUC';
