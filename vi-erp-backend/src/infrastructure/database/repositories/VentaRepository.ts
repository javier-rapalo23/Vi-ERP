import { randomUUID } from "crypto";
import { prisma } from "../client";
import {
  ISaleRepository,
  SaleCreationContext,
  SalesHistoryFilters,
} from "../../../core/repositories/IVentaRepository";
import { Sale } from "../../../core/entities/Venta";
import { Prisma, SaleStatus } from "@prisma/client";
import { fechaNegocio } from "../../../core/fiscal/businessDate";
import { TIPO_DOCUMENTO_POR_ORIGEN } from "../../../core/fiscal/fiscal";
import {
  construirSnapshotVenta,
  monedaDelDocumento,
  type DatosDocumentoVenta,
} from "../../../core/fiscal/snapshot";
import { FiscalError, cargarConfiguracionFiscal } from "../../fiscal/fiscalConfig";
import {
  OPCIONES_TRANSACCION_FISCAL,
  emitirDocumento,
  errorDeUnicidadFiscal,
} from "../../fiscal/emisionFiscal";

/** Correlativo interno de la venta (FIS-NUM-10): no es número fiscal y se rotula aparte. */
export function controlInternoDeVenta(saleId: number) {
  return `V-${String(saleId).padStart(6, "0")}`;
}

/** Lo que se muestra del documento fiscal de una venta. */
const DOCUMENTO_FISCAL_RESUMEN = {
  select: { id: true, numeroCompleto: true, estado: true, tipoDocumento: true, fechaEmision: true },
} as const;

/**
 * Datos del documento de una venta sin numeración. Lo usan la emisión y la vista previa, así las dos
 * arman el snapshot con la misma función (FIS-SNP-05).
 */
export async function prepararDocumentoVenta(
  sale: Pick<Sale, "customerId" | "paymentMethod" | "products">,
  extra: { saleId: number | null; instante: Date; hoy: string }
): Promise<DatosDocumentoVenta> {
  const config = await cargarConfiguracionFiscal(prisma);
  const productIds = Array.from(new Set(sale.products.map((p) => p.id)));
  const [customer, products] = await Promise.all([
    prisma.customer.findUnique({ where: { id: sale.customerId } }),
    prisma.product.findMany({ where: { id: { in: productIds } }, select: { id: true, name: true, code: true } }),
  ]);
  if (!customer) throw new FiscalError(`Cliente no encontrado: ID ${sale.customerId}`, 404, "CLIENTE_NO_ENCONTRADO");
  const productById = new Map(products.map((p) => [p.id, p]));

  return {
    tipoDocumento: TIPO_DOCUMENTO_POR_ORIGEN.venta,
    saleId: extra.saleId,
    controlInterno: extra.saleId !== null ? controlInternoDeVenta(extra.saleId) : null,
    instante: extra.instante,
    fechaEmision: extra.hoy,
    fechaOperacion: extra.hoy,
    paymentMethod: sale.paymentMethod,
    cliente: {
      id: customer.id,
      nombre: customer.name,
      rtn: null, // plan, fase 2: RTN del cliente
      direccion: customer.adress ?? null,
      telefono: customer.phone,
      email: customer.email,
    },
    empresa: config.empresa,
    formato: config.formato,
    moneda: config.moneda,
    impuesto: { nombre: config.impuesto.nombre, tasa: config.impuesto.tasa },
    // Mientras los productos no tengan clasificación propia (plan, fase 2), todas las líneas usan la
    // clasificación de la tasa configurada, con el ISV sumado al precio (como hasta ahora).
    lineas: sale.products.map((p) => ({
      productId: p.id,
      nombre: productById.get(p.id)?.name ?? "Producto",
      codigo: productById.get(p.id)?.code ?? "",
      cantidad: p.quantity,
      precioUnitario: p.price,
      clasificacionFiscal: config.impuesto.clasificacionPorOmision,
      isvIncluido: false,
    })),
  };
}

export class SaleRepository implements ISaleRepository {
  /**
   * Registra la venta y emite su factura en la misma transacción (estándar fiscal §5–§6).
   *
   * - Lo que no necesita el bloqueo (configuración, cliente, productos, desglose) se prepara antes
   *   de abrir la transacción, y la emisión va al final, para bloquear el CAI el menor tiempo
   *   posible (FIS-NUM-09).
   * - Si el CAI no puede emitir, la venta entera se rechaza (decisión D-1 pendiente).
   */
  async create(sale: Sale, contexto: SaleCreationContext = {}) {
    const tipoDocumento = TIPO_DOCUMENTO_POR_ORIGEN.venta;
    const instante = new Date();
    const hoy = fechaNegocio(instante);
    const base = await prepararDocumentoVenta(sale, { saleId: null, instante, hoy });
    const total = construirSnapshotVenta(base, null).desglose.total;

    const consolidatedProducts = sale.products.reduce<Map<number, { productId: number; quantity: number }>>(
      (acc, line) => {
        const current = acc.get(line.id);
        if (current) {
          current.quantity += line.quantity;
          return acc;
        }

        acc.set(line.id, { productId: line.id, quantity: line.quantity });
        return acc;
      },
      new Map()
    );

    try {
      return await prisma.$transaction(async (tx) => {
        const creada = await tx.sale.create({
          data: {
            // Provisional y único: se reemplaza por el correlativo interno en cuanto hay id.
            invoiceNumber: `TMP-${randomUUID()}`,
            customerId: sale.customerId,
            paymentMethod: sale.paymentMethod,
            date: instante,
            // El total de la venta es lo cobrado, con ISV: el mismo total del documento.
            total,
            details: {
              createMany: {
                data: sale.products.map((p) => ({
                  productId: p.id,
                  quantity: p.quantity,
                  unitPrice: p.price,
                })),
              },
            },
          },
          include: { details: { select: { id: true }, orderBy: { id: "asc" } } },
        });
        const controlInterno = controlInternoDeVenta(creada.id);
        await tx.sale.update({ where: { id: creada.id }, data: { invoiceNumber: controlInterno } });

        for (const item of consolidatedProducts.values()) {
          const updated = await tx.product.updateMany({
            where: {
              id: item.productId,
              isActive: true,
              stock: {
                gte: item.quantity,
              },
            },
            data: {
              stock: {
                decrement: item.quantity,
              },
              lastSaleDate: instante,
            },
          });

          if (updated.count === 0) {
            const product = await tx.product.findUnique({
              where: { id: item.productId },
              select: { name: true, code: true, stock: true, isActive: true },
            });

            if (!product || !product.isActive) {
              throw new Error(`Producto no disponible para la venta: ID ${item.productId}`);
            }

            throw new Error(
              `Stock insuficiente para ${product.name} (${product.code}). Disponible: ${product.stock}, solicitado: ${item.quantity}`
            );
          }

          await tx.inventoryTransaction.create({
            data: {
              productId: item.productId,
              quantity: item.quantity,
              type: "OUT",
            },
          });
        }

        const datos: DatosDocumentoVenta = {
          ...base,
          saleId: creada.id,
          controlInterno,
          lineas: base.lineas.map((l, i) => ({ ...l, id: creada.details[i]?.id ?? null })),
        };
        const documento = await emitirDocumento(tx, {
          tipoDocumento,
          origen: { saleTransactionId: creada.id },
          usuarioId: contexto.usuarioId ?? null,
          hoy,
          fechaOperacion: hoy,
          numeroTalonario: contexto.numeroTalonario,
          armar: (numeracion) => {
            const { snapshot, desglose } = construirSnapshotVenta(datos, numeracion);
            return { snapshot, desglose, moneda: monedaDelDocumento(datos.moneda) };
          },
        });

        const venta = await tx.sale.findUniqueOrThrow({
          where: { id: creada.id },
          include: {
            customer: { select: { id: true, name: true, phone: true, email: true } },
            details: { include: { product: { select: { id: true, name: true, code: true } } } },
            fiscalDocument: DOCUMENTO_FISCAL_RESUMEN,
          },
        });

        // Compatibilidad: el punto de venta imprime con `invoiceSnapshot` de la respuesta.
        return { ...venta, invoiceSnapshot: documento.snapshot };
      }, OPCIONES_TRANSACCION_FISCAL);
    } catch (error) {
      throw errorDeUnicidadFiscal(error) ?? error;
    }
  }

  async findAll(filters?: SalesHistoryFilters) {
    const where: Prisma.SaleWhereInput = {};

    if (filters?.dateFrom || filters?.dateTo) {
      where.date = {};
      if (filters.dateFrom) where.date.gte = filters.dateFrom;
      if (filters.dateTo) where.date.lte = filters.dateTo;
    }

    if (filters?.customer) {
      where.customer = {
        name: {
          contains: filters.customer,
          mode: "insensitive",
        },
      };
    }

    if (filters?.status) {
      where.status = filters.status as SaleStatus;
    }

    if (filters?.minAmount !== undefined || filters?.maxAmount !== undefined) {
      where.total = {};
      if (filters.minAmount !== undefined) where.total.gte = filters.minAmount;
      if (filters.maxAmount !== undefined) where.total.lte = filters.maxAmount;
    }

    const page = Math.max(1, filters?.page ?? 1);
    const limit = Math.min(100, Math.max(1, filters?.limit ?? 20));
    const skip = (page - 1) * limit;

    const [total, amountResult, itemsResult, sales] = await Promise.all([
      prisma.sale.count({ where }),
      prisma.sale.aggregate({ where, _sum: { total: true } }),
      prisma.saleDetail.aggregate({ where: { sale: where }, _sum: { quantity: true } }),
      prisma.sale.findMany({
        where,
        orderBy: { date: "desc" },
        skip,
        take: limit,
        include: {
          customer: {
            select: {
              id: true,
              name: true,
              phone: true,
              email: true,
            },
          },
          details: {
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  code: true,
                },
              },
            },
          },
          fiscalDocument: DOCUMENTO_FISCAL_RESUMEN,
        },
      }),
    ]);

    return {
      data: sales,
      summary: {
        totalSales: total,
        totalAmount: Number(amountResult._sum.total ?? 0),
        totalItemsSold: Number(itemsResult._sum.quantity ?? 0),
      },
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getTotalsByPeriod() {
    const now = new Date();
    
    // Today: 00:00 to 23:59:59
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    
    // This week: Monday to Sunday
    const firstDay = now.getDate() - now.getDay();
    const weekStart = new Date(now.getFullYear(), now.getMonth(), firstDay);
    const weekEnd = new Date(now.getFullYear(), now.getMonth(), firstDay + 6, 23, 59, 59, 999);
    
    // This month: 1st to last day
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

    const [todayResult, weekResult, monthResult] = await Promise.all([
      prisma.sale.aggregate({
        where: {
          date: { gte: todayStart, lte: todayEnd },
          NOT: { status: "CANCELLED" },
        },
        _count: { id: true },
        _sum: { total: true },
      }),
      prisma.sale.aggregate({
        where: {
          date: { gte: weekStart, lte: weekEnd },
          NOT: { status: "CANCELLED" },
        },
        _count: { id: true },
        _sum: { total: true },
      }),
      prisma.sale.aggregate({
        where: {
          date: { gte: monthStart, lte: monthEnd },
          NOT: { status: "CANCELLED" },
        },
        _count: { id: true },
        _sum: { total: true },
      }),
    ]);

    return {
      today: {
        count: todayResult._count.id || 0,
        total: Number(todayResult._sum.total || 0),
      },
      thisWeek: {
        count: weekResult._count.id || 0,
        total: Number(weekResult._sum.total || 0),
      },
      thisMonth: {
        count: monthResult._count.id || 0,
        total: Number(monthResult._sum.total || 0),
      },
    };
  }

  async findById(id: number) {
    return prisma.sale.findUnique({
      where: { id },
      include: {
        customer: {
          select: {
            id: true,
            name: true,
            phone: true,
            email: true,
          },
        },
        details: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                code: true,
              },
            },
          },
        },
        fiscalDocument: DOCUMENTO_FISCAL_RESUMEN,
      },
    });
  }

  /** Snapshot del documento fiscal de la venta, con el estado vivo (FIS-SNP-02). */
  async findInvoice(id: number) {
    return prisma.sale.findUnique({
      where: { id },
      select: {
        id: true,
        invoiceNumber: true,
        invoiceSnapshot: true,
        fiscalDocument: {
          select: { id: true, caiId: true, numeroCompleto: true, estado: true, anulacionMotivo: true, snapshot: true },
        },
      },
    });
  }
}