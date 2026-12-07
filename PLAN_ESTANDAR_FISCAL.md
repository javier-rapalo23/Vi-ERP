# Plan de adopción del estándar fiscal (SAR Honduras)

> Referencia normativa: [estandar-fiscal.md](estandar-fiscal.md). Este documento registra la
> auditoría de Vi-ERP contra ese estándar (06/12/2026), lo que ya se corrigió (fases 0 y 1) y el
> plan por fases para lo que falta. Los identificadores `FIS-…` son los del estándar.

---

## 1. Resumen

Antes de la fase 0, Vi-ERP **no tenía un módulo fiscal**: cada venta recibía un número
`FAC-00000001` tomado de una clave de `Setting`, el CAI eran claves de configuración editables en
cualquier momento (incluido el contador), el ISV era una tasa global sumada al subtotal, el total
guardado en `Sale` no incluía el ISV, la fecha límite del CAI se comparaba en UTC y la impresión
completaba datos fiscales faltantes con la configuración vigente. No había anulación, notas,
libros, bitácora fiscal ni permisos fiscales.

**Fase 0 (hecha en este cambio)** corrige lo que se puede sin rediseñar la base de datos: la lógica
normativa del estándar como funciones puras con sus pruebas, la numeración `EEE-PPP-TT-CCCCCCCC`
con bloqueo de fila, la evaluación del CAI en fecha de Honduras, el desglose de ISV, el snapshot
completo, la impresión solo desde el snapshot y la protección de la configuración del CAI.

**Fase 1 (hecha)** lleva el CAI, los documentos y la bitácora fiscal a tablas propias con las
garantías del §13 en la base, un único servicio de emisión, la administración de CAI con sus
reglas, la vista previa de emisión y los permisos fiscales (sección 2.2).

**Lo que falta**: datos fiscales en clientes y productos y montos decimales (fase 2), y los flujos de
anulación, notas y libros (fases 3 a 6, sección 5).

---

## 2. Qué se hizo en la fase 0

> Histórico: la fase 1 reemplazó la parte del CAI en `Setting` (contador, protección de la
> configuración y `GET /api/ventas/fiscal/estado-cai`) por tablas y rutas propias. Ver 2.2.

| Cambio | Reglas | Dónde |
| --- | --- | --- |
| Módulo de dominio fiscal puro: catálogos, `formatearNumeroFiscal`, `evaluarCai` con motivos en orden, `desgloseIsv`, `PIE_FISCAL`, `desgloseNota`, `validarNota`/`saldoAcreditable`, plazo de anulación, huecos, talonario. | §3, §4.3, §5, §7, §8, §9, §10 | [fiscal.ts](vi-erp-backend/src/core/fiscal/fiscal.ts) |
| Fecha de negocio `America/Tegucigalpa`, sin pasar por la hora UTC del servidor. | FIS-P-04 | [businessDate.ts](vi-erp-backend/src/core/fiscal/businessDate.ts) |
| Pruebas con **todos** los casos de referencia del §14 (salvo concurrencia, que necesita base). `npm test` en el backend: 17/17. | §14 | [fiscal.test.ts](vi-erp-backend/tests/fiscal.test.ts) |
| La emisión toma el contador con `SELECT … FOR UPDATE` en la misma transacción que crea la venta; sin reintentos que oculten conflictos; `ReadCommitted`, `maxWait` 10 s, `timeout` 20 s. | FIS-NUM-03, -04, -07, -09 | [VentaRepository.ts:56](vi-erp-backend/src/infrastructure/database/repositories/VentaRepository.ts#L56) |
| El CAI se evalúa con `evaluarCai` en fecha de negocio y con la fila bloqueada. Corrige dos errores: el CAI **vencía 30 horas antes** (comparaba con la medianoche UTC del día anterior) y un rango que no empieza en 1 nunca emitía. | FIS-EMI-05, FIS-CAI-11, FIS-P-04 | [VentaRepository.ts:60](vi-erp-backend/src/infrastructure/database/repositories/VentaRepository.ts#L60) |
| Número fiscal `EEE-PPP-TT-CCCCCCCC` con los segmentos en configuración (`FACTURA_ESTABLECIMIENTO`, `FACTURA_PUNTO_EMISION`, `FACTURA_TIPO_DOCUMENTO`). Se retiran `FACTURA_PREFIJO` y `FACTURA_LONGITUD`. | FIS-NUM-01, FIS-CAT-03, FIS-P-05 | [VentaRepository.ts:66](vi-erp-backend/src/infrastructure/database/repositories/VentaRepository.ts#L66), [migración](vi-erp-backend/src/infrastructure/database/prisma/migrations/20261206000100_fiscal_estandar_fase0/migration.sql) |
| Desglose de ISV con redondeo por línea, verificación de que cuadra al centavo, y **`Sale.total` = total cobrado con ISV** (antes guardaba el subtotal, así que el cuadre de caja quedaba corto por el ISV). | FIS-ISV-01, -02, FIS-EMI-09 (parcial) | [VentaRepository.ts:80](vi-erp-backend/src/infrastructure/database/repositories/VentaRepository.ts#L80) |
| Snapshot versión 2: `formatoVersion`, tipo de documento, número fiscal, correlativo, fecha de emisión y de operación, control interno `V-000123`, empresa con correo, cliente con dirección, CAI con rango en formato fiscal y fecha límite `YYYY-MM-DD`, desglose. Conserva los campos de la v1. | FIS-SNP-01, -04, FIS-NUM-10 | [VentaRepository.ts:179](vi-erp-backend/src/infrastructure/database/repositories/VentaRepository.ts#L179) |
| Configuración protegida: el contador no se edita a mano (409); con facturas en el CAI vigente, la numeración no cambia salvo cargando un CAI nuevo (409); al cargar un CAI nuevo el contador vuelve a `rangoDesde − 1`; validación de cada clave fiscal; todo en una transacción con el mismo bloqueo que la emisión; alta/cambio de CAI en bitácora. | FIS-P-01, -03, FIS-CAI-04, -05, -07, -10, §4.1 | [ConfigurationController.ts](vi-erp-backend/src/presentation/controllers/ConfigurationController.ts) |
| `GET /api/ventas/fiscal/estado-cai`: estado derivado del CAI y **próximo** número, sin bloquear ni consumir. Panel en Configuración → Facturación. | FIS-EST-01, FIS-CAI-08, -09, FIS-PRV-01, -02 | [VentaController.ts:282](vi-erp-backend/src/presentation/controllers/VentaController.ts#L282), [ConfigurationPage.tsx](frontend/src/modules/mantenimientos/pages/ConfigurationPage.tsx) |
| Reimpresión registrada en bitácora (best-effort). | FIS-IMP-06 | [VentaController.ts:263](vi-erp-backend/src/presentation/controllers/VentaController.ts#L263) |
| Una sola función de impresión que lee **solo** el snapshot (el POS completaba CAI, RTN y fecha límite con la configuración vigente). Número fiscal encabezando, rango, fecha límite sin corrimiento de día, fechas de emisión y operación, RTN del cliente, bloque de exonerado, pie de siete renglones, guion para datos desconocidos, copias Original/Copia, rótulo "Comprobante interno — no es documento fiscal" sin CAI, rótulo `ANULADO` preparado. Los snapshots v1 se reimprimen como se emitieron. | FIS-SNP-02, -04, FIS-IMP-01..05, -08, FIS-ISV-05 | [invoicePrint.ts](frontend/src/shared/lib/invoicePrint.ts) |
| Vista previa del ISV en el POS con el mismo redondeo por línea que la emisión. | FIS-SNP-05 (parcial) | [POS.tsx](frontend/src/modules/pos/pages/POS.tsx) |

### 2.1 Antes de desplegar la fase 0 (lista obligatoria)

> Si las fases 0 y 1 se despliegan juntas (ninguna está desplegada aún), vale la lista 2.3 y, de
> esta, solo los puntos 2 (`IMPUESTO_TASA`) y 5 (`Sale.total`): el CAI ya no se revisa en
> Configuración sino en Mantenimientos › CAI.

La migración solo inserta y ajusta claves de `Setting`; no toca tablas. Aun así, **la caja deja de
facturar** si la configuración no queda válida. Antes de abrir caja:

1. Revisar en Configuración → Facturación que **establecimiento, punto de emisión y tipo** coincidan
   con lo autorizado por el SAR (la migración pone `001`, `001`, `01`).
2. `IMPUESTO_TASA` debe ser `0`, `15` o `18`. Cualquier otro valor bloquea la emisión.
3. `FACTURA_FECHA_LIMITE` debe estar en formato `AAAA-MM-DD` (antes se aceptaban otros formatos).
4. Confirmar en el panel de estado que dice **Emitiendo** y que el próximo número es el esperado.
   El contador **continúa** desde el último `FAC-…` emitido: si el último fue `FAC-00000057`, la
   siguiente sale `001-001-01-00000058`. Es lo correcto si esos números se imprimieron con el CAI
   vigente.
5. Desde este despliegue `Sale.total` incluye el ISV. Las ventas anteriores lo guardaron sin ISV:
   no se corrigen (decisión D-4): anotar la fecha del despliegue para leer los reportes de caja.

**Sin probar contra base de datos:** la emisión, el bloqueo y la protección de configuración
compilan y su lógica está cubierta por pruebas unitarias, pero no se ejecutaron contra PostgreSQL
(no hay una base local). Probar en un entorno de staging: una venta, dos ventas simultáneas
(`npm run test:concurrency-sale`), un intento de editar el contador y la carga de un CAI nuevo.

### 2.2 Qué se hizo en la fase 1

| Cambio | Reglas | Dónde |
| --- | --- | --- |
| Tablas `FiscalCai`, `FiscalDocument` (montos `DECIMAL(12,2)`, desglose en columnas, snapshot, campos de anulación y de copia física) y `FiscalAuditLog` (sin FK). Todos los `CHECK`, `UNIQUE`, el índice único parcial por tipo activo y las FK `ON DELETE RESTRICT` del §13, escritos a mano en la migración. | §13, FIS-P-08, FIS-CAI-01, -06, -07, FIS-NUM-02, FIS-EMI-03, -08..10, FIS-BLQ-02, FIS-AUD-02 | [schema.prisma](vi-erp-backend/src/infrastructure/database/prisma/schema.prisma), [migración](vi-erp-backend/src/infrastructure/database/prisma/migrations/20261207000100_fiscal_fase1/migration.sql) |
| Migración de datos: el CAI de `Setting` pasa a `FiscalCai` con su contador; las facturas con snapshot v2 pasan a `FiscalDocument`; las claves del CAI en `Setting` quedan inactivas. Las ventas `FAC-…` quedan sin documento (D-3). | — | misma migración |
| Servicio de emisión: `tomarCorrelativo` (única función que asigna números, modos `SISTEMA` y `TALONARIO`), `emitirDocumento` (documento + bitácora en la misma transacción), vista previa sin bloqueo. | FIS-NUM-03..09, FIS-EMI-01..07, FIS-AUD-03, FIS-PRV-01, -02 | [emisionFiscal.ts](vi-erp-backend/src/infrastructure/fiscal/emisionFiscal.ts) |
| Snapshot armado por una sola función pura para la vista previa y la emisión. | FIS-SNP-05 | [snapshot.ts](vi-erp-backend/src/core/fiscal/snapshot.ts) |
| Venta: `Sale.invoiceNumber` pasa a ser el control interno `V-000123`; el número fiscal vive en `FiscalDocument.numeroCompleto`. La emisión va al final de la transacción para bloquear el CAI lo menos posible. | FIS-NUM-10, -11, FIS-NUM-09 | [VentaRepository.ts](vi-erp-backend/src/infrastructure/database/repositories/VentaRepository.ts) |
| Administración de CAI: `GET/POST /api/fiscal/cais`, `GET/PATCH/DELETE /api/fiscal/cais/:id`, `GET /api/fiscal/cais/estado`. El alta desactiva el activo del tipo; 409 si ya hay uno sin usar; con números usados la numeración no cambia; corregir uno sin usar reinicia el contador; no se borra si usó números. Todo en bitácora (`cai_alta`, `cai_cambio`, `cai_baja`). | FIS-CAI-02..06, -10 | [caiService.ts](vi-erp-backend/src/infrastructure/fiscal/caiService.ts), [fiscalRoutes.ts](vi-erp-backend/src/presentation/routes/fiscalRoutes.ts) |
| Pantalla Mantenimientos › CAI con vista previa del primer y último número antes de guardar. | FIS-CAI-09 | [CaiPage.tsx](frontend/src/modules/mantenimientos/pages/CaiPage.tsx) |
| `POST /api/fiscal/documentos/vista-previa`: el snapshot de la venta con el número **próximo**, y si no se va a poder emitir, el motivo (incluido no tener permiso). | FIS-PRV-01..03, FIS-SNP-05 | [FiscalController.ts](vi-erp-backend/src/presentation/controllers/FiscalController.ts) |
| POS: avisa antes de cobrar si el CAI no emite, muestra la próxima factura y pide el número en modo talonario. | FIS-PRV-02, -03, FIS-NUM-06 | [POS.tsx](frontend/src/modules/pos/pages/POS.tsx) |
| Reimpresión desde `FiscalDocument.snapshot` con el estado vivo; bitácora fiscal best-effort. Historial muestra el número fiscal y el control interno. | FIS-SNP-02, FIS-IMP-06 | [VentaController.ts](vi-erp-backend/src/presentation/controllers/VentaController.ts), [HistorialVentas.tsx](frontend/src/modules/ventas/pages/HistorialVentas.tsx) |
| Permisos `fiscal.emitir`, `fiscal.anular`, `fiscal.nota` (seed, migración y respaldo por rol). Registrar una venta exige `fiscal.emitir`. La migración se lo da a todo rol que hoy crea ventas. | FIS-EMI-01, FIS-PER-01, -02 | [permissionMiddleware.ts](vi-erp-backend/src/infrastructure/middlewares/permissionMiddleware.ts), [ventaRoutes.ts](vi-erp-backend/src/presentation/routes/ventaRoutes.ts) |
| Pruebas unitarias nuevas (reglas del CAI, snapshot): `npm test` 25/25. Pruebas de integración del §14.7 y de los constraints: `npm run test:integration` (ver 2.3). | §14 | [fiscal-cai-snapshot.test.ts](vi-erp-backend/tests/fiscal-cai-snapshot.test.ts), [fiscal-emision.test.ts](vi-erp-backend/tests/integration/fiscal-emision.test.ts) |

Decisiones tomadas al implementar:

- **CAI "usado" = con documentos o con contador avanzado.** El CAI migrado puede traer números
  consumidos por facturas `FAC-…` que no tienen `FiscalDocument` (D-3). Tratarlo como usado evita
  reiniciar su contador o borrarlo y volver a imprimir números ya entregados.
- **El servicio de emisión vive en `src/infrastructure/fiscal/`** (no en `src/application/fiscal/`
  como decía el diseño): trabaja directo sobre la transacción de Prisma, como los repositorios.
- **El rol `admin` sigue teniendo todos los permisos**, también los fiscales, como indica el §12.2.
  Los permisos de respaldo por rol (`roleFallbackPermissions`) se suman a los de la base: a un
  cajero no se le puede quitar `fiscal.emitir` desde la pantalla de roles. Si se quiere que sea
  configurable del todo, hay que retirar el respaldo y depender solo de la base.

### 2.3 Antes de desplegar la fase 1 (lista obligatoria)

1. **Respaldar la base.** La migración crea tablas y mueve datos.
2. Tras migrar, abrir Mantenimientos › CAI y confirmar que el CAI de factura aparece **activo**,
   con el rango, la fecha límite y el próximo número esperados. Si la configuración vieja estaba
   incompleta o inválida, la migración no crea el CAI (deja un aviso en el log de la migración) y
   **no se puede vender** hasta darlo de alta en esa pantalla.
3. Revisar en Mantenimientos › Roles que los roles que venden tengan `fiscal.emitir`.
4. Las ventas nuevas muestran como `invoiceNumber` el control interno (`V-000123`); el número fiscal
   está en `fiscalDocument.numeroCompleto`. Revisar integraciones externas que lean `invoiceNumber`.
5. **Pruebas de integración sin ejecutar:** en esta máquina no hay PostgreSQL y la instalación de una
   base embebida para pruebas no se autorizó. Correrlas antes de desplegar, contra una base de
   pruebas (nunca la de producción; el script se niega si coincide con `DATABASE_URL`):
   `TEST_DATABASE_URL=postgresql://…/vierp_test npm run test:integration`.
6. Si alguien corre `prisma migrate dev`, Prisma puede proponer borrar el índice parcial
   `FiscalCai_activo_por_tipo`: quitar esa línea de la migración generada.

---

## 3. Auditoría por regla (después de la fase 1)

`CUMPLE` · `PARCIAL` · `NO CUMPLE` · `N/A`. La fase indica dónde se resuelve. "Sin verificar en
base" = implementado y con prueba de integración escrita, pendiente de correrla (2.3, punto 5).

### Principios

| Regla | Estado | Evidencia / fase |
| --- | --- | --- |
| FIS-P-01 numeración sin saltos ni repetidos | CUMPLE (sin verificar en base) | `tomarCorrelativo` con `FOR UPDATE`, `UNIQUE (caiId, correlativo)` y `UNIQUE (numeroCompleto)`. |
| FIS-P-02 lo emitido es inmutable | PARCIAL | No hay rutas que editen ventas ni documentos; falta el bloqueo explícito (409) → fase 3. |
| FIS-P-03 un número no se libera | PARCIAL | FK `RESTRICT` impide borrar ventas y CAI con documentos; falta anulación → fase 3. |
| FIS-P-04 fecha de negocio | PARCIAL | Emisión, CAI y `fechaEmision`. Historial y totales por período usan la hora del servidor → fase 5. |
| FIS-P-05 configuración, no código | CUMPLE | CAI, segmentos y modo en `FiscalCai`. |
| FIS-P-06 rastro auditable | CUMPLE | `FiscalAuditLog` sin FK, en la misma transacción. |
| FIS-P-07 papel sin documento lo dice | CUMPLE | `invoicePrint.ts`. Hoy toda venta emite (D-1). |
| FIS-P-08 garantías en la base | CUMPLE (sin verificar en base) | Constraints del §13 en la migración de la fase 1. |

### Catálogos, CAI y número

| Regla | Estado | Evidencia / fase |
| --- | --- | --- |
| FIS-CAT-01, -02 | CUMPLE | Catálogo cerrado validado con Zod; tipo como texto; mapa origen → tipo. |
| FIS-CAT-03 | CUMPLE | `FiscalCai.codigoTipoDocumento`. |
| FIS-CAT-04 | PARCIAL | Clasificación por omisión desde `IMPUESTO_TASA`; productos sin clasificación propia → fase 2. |
| FIS-CAI-01..07, -10 | CUMPLE (sin verificar en base) | `caiService.ts`, índice parcial y `CHECK`. |
| FIS-CAI-08, -09, -11 | CUMPLE | `describirCai` en cada lectura; vista previa del primer número; motivos únicos. |
| FIS-NUM-01..09 | CUMPLE (sin verificar en base) | `emisionFiscal.ts`. |
| FIS-NUM-10, -11 | CUMPLE | `Sale.invoiceNumber` = `V-000123`, rotulado aparte del número fiscal. |

### Emisión, snapshot, bloqueo y vista previa

| Regla | Estado | Evidencia / fase |
| --- | --- | --- |
| FIS-EMI-01..08, -10, -11 | CUMPLE (sin verificar en base) | `emitirDocumento`; ruta de venta con `fiscal.emitir`. |
| FIS-EMI-09 decimales exactos | PARCIAL | `FiscalDocument` en `DECIMAL(12,2)`; `Sale`, detalles y productos siguen en `Float` → fase 2. |
| FIS-SNP-01 | PARCIAL | Falta RTN y datos de exonerado del cliente (no existen) → fase 2. |
| FIS-SNP-02, -04, -05 | CUMPLE | Reimpresión desde el documento; `construirSnapshotVenta` única. |
| FIS-SNP-03 | N/A hoy | No hay reportes fiscales → fase 5. |
| FIS-BLQ-01 | NO CUMPLE | → fase 3. |
| FIS-BLQ-02 | CUMPLE (sin verificar en base) | FK `ON DELETE RESTRICT` a `Sale` y `Purchase`. |
| FIS-PRV-01, -02 | CUMPLE | `GET /api/fiscal/cais/estado`, vista previa. |
| FIS-PRV-03 | PARCIAL | El POS y la vista previa avisan antes; si el CAI no emite la venta se rechaza entera (D-1 pendiente). |

### ISV, anulación, notas, libros, impresión, bitácora y permisos

| Regla | Estado | Evidencia / fase |
| --- | --- | --- |
| FIS-ISV-01, -02, -05 | CUMPLE | `desgloseIsv`, `desgloseCuadra`, pie de siete renglones. |
| FIS-ISV-03 | N/A hoy | No hay ajustes al pie; función lista. |
| FIS-ISV-04 | DESVIACIÓN ACEPTADA | La moneda sigue siendo configurable (D-5); cada documento guarda la suya. |
| FIS-ANU-01..11 | NO CUMPLE | Sin anulación. Columnas, `CHECK` y lógica de plazo listos → fase 3. |
| FIS-NOT-01..13 | NO CUMPLE | Sin notas. `documentoOrigenId` con sus `CHECK`; prorrateo y techo probados → fase 4. |
| FIS-LIB-01..09, FIS-PEN-*, FIS-REP-01 | NO CUMPLE | Sin reportes fiscales. `detectarHuecos` listo → fase 5. |
| FIS-EST-01 | CUMPLE | Pantalla de CAI, panel en Configuración y aviso en el POS. |
| FIS-IMP-01..05, -08 | CUMPLE | `invoicePrint.ts` (bloque de exonerado con rayas hasta la fase 2). |
| FIS-IMP-06, -07 | CUMPLE | Reimpresión en `FiscalAuditLog` (best-effort); exige `ventas.ver`. |
| FIS-AUD-01..03 | PARCIAL | `emision`, `reimpresion`, `cai_alta`, `cai_cambio` listos; `anulacion` y `nota` llegan con las fases 3 y 4. |
| FIS-PER-01 | CUMPLE | Comprobado en el servidor con 403. |
| FIS-PER-02 | PARCIAL | Configurables por rol, pero el respaldo por rol del middleware se suma y no se puede quitar (2.2). |

### 3.1 Hallazgos relacionados fuera del estándar

| # | Hallazgo | Impacto | Fase |
| --- | --- | --- | --- |
| H-1 | `Sale.shiftId` nunca se asigna al crear la venta, pero el cierre de caja suma las ventas por turno. | El esperado de caja no incluye las ventas. | 3 |
| H-2 | El precio de cada línea lo envía el cliente (`ventaValidator.ts:12`) y se imprime tal cual. | Una factura puede salir con precios que no son los del catálogo. | 2 |
| H-3 | Montos en `Float` (`Sale.total`, `SaleDetail.unitPrice`, `Product.price`, cuentas por cobrar y pagar). | Errores de centavo acumulados. | 2 |
| H-4 | `InventoryTransaction` de la venta no guarda `reference`/`referenceId`. | No se puede revertir inventario por venta al anular. | 3 |
| H-5 | `AuditLog.userId` tiene FK a `User`. | Ya no afecta a lo fiscal (`FiscalAuditLog` no tiene FK). La bitácora general sigue igual. | — |

---

## 4. Diseño objetivo

```
Sale / Purchase  ──1:0..1──▶  FiscalDocument  ◀──N:1──  FiscalCai (uno activo por tipo)
                                  │  ▲
                                  └──┘ documentoOrigenId (notas)
FiscalAuditLog (sin FKs)
```

- **`FiscalCai`**: los campos del §4.1, con `CHECK` y el índice único parcial por tipo activo.
- **`FiscalDocument`**: `caiId`, `tipoDocumento`, `correlativo`, `numeroCompleto`, `estado`,
  `fechaEmision` (`DATE`), `emitidoEn`, `emitidoPor`, `businessDate`, `saleTransactionId`,
  `purchaseTransactionId`, `documentoOrigenId`, `notaMotivo`, los siete importes en
  `DECIMAL(12,2)`, `moneda`, `snapshot`, `formatoVersion`, campos de anulación y de copia física.
  Constraints exactamente como el §13.
- **Un servicio de emisión** (hecho en `src/infrastructure/fiscal/`): `tomarCorrelativo(tx, cai, talonario?)`,
  `emitirDocumento(tx, origen)`, `emitirNota(...)`, `anularDocumento(...)`, `construirSnapshot(...)`
  (la misma función para la vista previa y la emisión). El dominio puro ya existe en
  `src/core/fiscal/`.
- **`Sale.invoiceNumber`** deja de ser el número fiscal: pasa a ser el control interno
  (`V-000123`), y el número fiscal vive en `FiscalDocument.numeroCompleto`.

---

## 5. Fases

Cada fase se puede desplegar sola. Los criterios de aceptación incluyen los casos del §14 que le
corresponden; los de concurrencia (§14.7) necesitan una base de pruebas (fase 1, paso 1).

### Fase 1 — Modelo fiscal en base de datos ✅ hecha (ver 2.2)

Pendiente de la fase: correr `npm run test:integration` contra una base de pruebas (2.3).

**Objetivo:** CAI y documentos como tablas con las garantías del §13; emisión desacoplada.

1. Base de pruebas: PostgreSQL efímero para pruebas de integración (Testcontainers o un servicio
   de CI) y `tests/integration/`.
2. Migración: `FiscalCai`, `FiscalDocument`, `FiscalAuditLog` con todos los `CHECK`, `UNIQUE`,
   índice parcial y FK `ON DELETE RESTRICT` del §13 (SQL a mano en la migración: Prisma no genera
   `CHECK` ni índices parciales).
3. Migración de datos: crear el `FiscalCai` de factura desde las claves `FACTURA_*`, con
   `ultimoCorrelativo` = `FACTURA_CORRELATIVO_ACTUAL`; crear `FiscalDocument` para las ventas con
   snapshot v2. Las ventas `FAC-…` anteriores: ver decisión D-3. Desactivar las claves `FACTURA_*`
   de `Setting`.
4. Servicio de emisión con `tomarCorrelativo` único (FIS-NUM-08), modos `SISTEMA` y `TALONARIO`.
5. API de CAI: `GET/POST /api/fiscal/cais`, `PATCH /api/fiscal/cais/:id` (alta desactiva el activo
   del mismo tipo; 409 según FIS-CAI-03/04; no borrable con documentos) y su pantalla con vista
   previa del primer número.
6. Vista previa de emisión: `POST /api/fiscal/documentos/vista-previa` con `construirSnapshot`.
7. Permisos `fiscal.emitir` (cajero y admin), `fiscal.anular` y `fiscal.nota` (solo admin): en el
   seed, en `roleFallbackPermissions` y como acciones nuevas de `requirePermission`. Revisar el
   atajo de `admin` del middleware (FIS-PER-01).
8. Bitácora fiscal en la misma transacción: `emision`, `cai_alta`, `cai_cambio`; `reimpresion`
   best-effort.

**Aceptación:** §14.1, §14.2, §14.7 (dos emisiones simultáneas, rollback que no consume número);
intento de borrar un CAI con documentos rechazado por la base.

### Fase 2 — Datos fiscales de clientes, productos y montos

1. `Customer`: `rtn` (14 dígitos, validado), `constanciaExonerado`, `registroSag`; formulario de
   clientes. Cliente "Consumidor final" por omisión.
2. `Product`: `clasificacionFiscal` (`EXENTO | EXONERADO | GRAVADO_15 | GRAVADO_18`) e
   `isvIncluido`; formulario de producto; la emisión usa la clasificación de cada línea.
3. Orden de compra exenta capturada al emitir y guardada en el documento (FIS-IMP-04).
4. Montos a `DECIMAL(12,2)` (`Sale`, `SaleDetail`, `Product`, `Purchase*`, cuentas, pagos, turnos)
   y adaptar el código que hoy suma `number`.
5. El servidor toma el precio del producto; un precio distinto exige permiso de descuento (H-2).

**Aceptación:** §14.3 completo con productos reales; factura a cliente exonerado con los tres datos
impresos; factura mixta exenta + gravada cuadra al centavo.

### Fase 3 — Anulación y bloqueo de lo emitido

1. `POST /api/fiscal/documentos/:id/anular` con permiso `fiscal.anular`, motivo, copia física,
   plazo del mes (`dentroDePlazoDeAnulacion`), rechazo con notas vigentes y con abonos.
2. Filtro reutilizable de anuladas (`NOT fiscalDocument.estado = 'anulado'`) aplicado en turnos,
   historial, dashboard, kardex, cuentas por cobrar y totales (FIS-ANU-07). Reemplaza el uso de
   `SaleStatus.CANCELLED` como fuente de verdad.
3. Reversión de inventario por `referenceId` (H-4); asignar `shiftId` a la venta (H-1); nota en la
   caja cerrada con saldo antes/después (FIS-ANU-08).
4. Toda ruta que edite o borre ventas, compras o sus líneas responde 409 `FISCAL_DOCUMENT_ISSUED`
   si hay documento (FIS-BLQ-01).
5. Reimpresión con rótulo `ANULADO` y motivo (ya soportado por `invoicePrint.ts`).

**Aceptación:** §14.5; venta anulada fuera de caja, inventario y totales; intento de anular el mes
siguiente rechazado con indicación de usar nota.

### Fase 4 — Notas de crédito y débito

1. CAI propios para `nota_credito` y `nota_debito` (códigos `TT` a confirmar, D-2).
2. `POST /api/fiscal/documentos/:id/notas` con permiso `fiscal.nota`; validación de saldo
   **después** de tomar el bloqueo del CAI (FIS-NOT-07); snapshot heredado del original; desglose
   con `desgloseNota`.
3. Anulación de notas (no mueve caja; devuelve saldo acreditable).
4. Impreso de la nota con el documento que modifica y el motivo (FIS-NOT-11).

**Aceptación:** §14.4 completo, incluidas dos notas simultáneas por el saldo total (una se rechaza).

### Fase 5 — Reportes fiscales

1. Libro de ventas (y de compras si aplica, fase 6) por fecha de emisión en fecha de negocio, con
   margen de un día (FIS-LIB-03), anulados visibles sin sumar, notas con signo en el libro del
   original, totales y detección de huecos por CAI.
2. Exportación CSV (BOM, protección contra inyección de fórmulas) y Excel (hoja de totales primero,
   encabezado fijo), montos como número, columnas en el orden de FIS-LIB-08.
3. Pendientes de emitir con días sin emitir, filtrable por sucursal (si D-1 permite ventas sin
   documento).
4. Permiso de reportes fiscales. Filtros de fecha del historial y del dashboard en fecha de negocio.

**Aceptación:** §14.6; un documento emitido a las 19:00 del último día del mes cae en ese mes.

### Fase 6 — Compras

Depende de la decisión D-6. Si el negocio emite **boletas de compra** (compras a personas sin
facturación), CAI de `boleta_compra` y emisión desde la compra con el mismo servicio. En cualquier
caso, para el libro de compras conviene registrar en cada compra el RTN del proveedor y el número y
CAI de **su** factura, que es un dato distinto del estándar (documento recibido, no emitido).

---

## 6. Decisiones

### 6.1 Tomadas (2026-12-06)

| # | Pregunta | Decisión | Efecto |
| --- | --- | --- | --- |
| D-4 | `Sale.total` de las ventas anteriores no incluye el ISV. ¿Se corrige con el total del snapshot? | **No se corrige. Los totales con ISV empiezan desde cero con este despliegue.** | Las ventas anteriores quedan como están. Los reportes de caja que crucen la fecha del despliegue mezclan totales sin ISV (antes) y con ISV (después); anotar esa fecha para leerlos. No hay script de corrección. |
| D-5 | Moneda: ¿se fija en `HNL` (FIS-ISV-04)? | **La moneda sigue siendo una elección de la configuración** (`MONEDA_NOMBRE`, `MONEDA_SIMBOLO`). | Desviación consciente de FIS-ISV-04. Cada factura guarda en su snapshot la moneda con que se emitió, así que la reimpresión no cambia si después se cambia la configuración. Los libros fiscales (fase 5) deben mostrar la moneda por documento y no sumar documentos de monedas distintas. |

### 6.2 Pendientes

| # | Pregunta | Recomendación |
| --- | --- | --- |
| D-1 | **[PENDIENTE]** Si el CAI no puede emitir (vencido, agotado), ¿se bloquea la venta (como hoy) o se registra como **comprobante interno** pendiente de emitir (FIS-PRV-03)? Mientras no se decida, se mantiene el bloqueo. | Registrar como pendiente: la caja no se detiene y el pendiente queda visible en el reporte. |
| D-2 | **[PENDIENTE — CONFIRMAR con la contadora]** Códigos `TT` de nota de crédito, nota de débito y boleta de compra. | No asumir valores; cargarlos en el CAI de cada tipo cuando el SAR los autorice. |
| D-3 | Las ventas anteriores con número `FAC-…`: ¿se migran como `FiscalDocument` o quedan como históricas sin documento? | Migrar como documentos con `formatoVersion = 1` si se imprimieron con un CAI válido; si no, dejarlas fuera. Confirmar con la contadora. |
| D-6 | ¿El negocio emite boletas de compra o solo recibe facturas de proveedores? | Define el alcance de la fase 6. |
| D-7 | **[CONFIRMAR]** Leyendas y formato exactos que exige el SAR en el impreso (p. ej. "La factura es beneficio de todos, exíjala", "Original: Cliente / Copia: Obligado tributario emisor"). | Agregarlos al impreso en cuanto la contadora los confirme; hoy usa las leyendas del estándar. |
