import { useParams } from "react-router-dom";
import { useProductKardex } from "../services/productos.api";
import BackButton from "@/shared/components/BackButton";
import Loading from "@/shared/components/Loading";
import { ArrowDownLeft, ArrowUpRight, TriangleAlert, Inbox } from "lucide-react";
import { useState } from "react";
import { useSettings } from "@/modules/mantenimientos/services/configuration.api";
import { formatMoney, formatCount } from "@/shared/lib/format";
import PageHeader from "@/shared/components/ui/PageHeader";
import StatTile from "@/shared/components/ui/StatTile";
import EmptyState from "@/shared/components/ui/EmptyState";
import Tabs from "@/shared/components/ui/Tabs";
import { Table, THead, TBody, Tr, Th, Td, TableEmpty } from "@/shared/components/ui/Table";

const TYPE_LABELS: Record<string, string> = { IN: "Entrada", OUT: "Salida" };

export default function KardexProducto() {
  const { productId } = useParams();
  const id = productId ? parseInt(productId, 10) : 0;
  const { data: kardex, isLoading, error } = useProductKardex(id);
  const { data: settings = [] } = useSettings();
  const [filterType, setFilterType] = useState<"ALL" | "IN" | "OUT">("ALL");

  const currencySymbol =
    settings.find((s) => s.key === "MONEDA_SIMBOLO")?.value?.trim() || "$";
  const fmt = (n: number) => formatMoney(n, currencySymbol);

  if (isLoading) return <Loading />;

  if (error || !kardex) {
    return (
      <div className="mx-auto max-w-6xl">
        <BackButton to="/inventario" />
        <EmptyState
          icon={
            error ? (
              <TriangleAlert className="h-5 w-5" strokeWidth={2} />
            ) : (
              <Inbox className="h-5 w-5" strokeWidth={2} />
            )
          }
          title={error ? "No se pudo cargar el kardex" : "Sin datos disponibles"}
          description={
            error
              ? "La consulta al servidor falló. Revisa la conexión e intenta de nuevo."
              : "Este producto todavía no tiene movimientos de inventario."
          }
        />
      </div>
    );
  }

  const filteredLines =
    filterType === "ALL" ? kardex.lines : kardex.lines.filter((line) => line.type === filterType);

  const tabs = [
    { value: "ALL" as const, label: "Todos", count: kardex.lines.length },
    { value: "IN" as const, label: "Entradas", count: kardex.lines.filter((l) => l.type === "IN").length },
    { value: "OUT" as const, label: "Salidas", count: kardex.lines.filter((l) => l.type === "OUT").length },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div>
        <BackButton to="/inventario" />
        <PageHeader
          eyebrow={`Kardex · ${kardex.code}`}
          title={kardex.name}
          description={`${formatCount(kardex.lines.length)} movimiento${kardex.lines.length === 1 ? "" : "s"} registrado${kardex.lines.length === 1 ? "" : "s"}.`}
        />
      </div>

      <section>
        <h2 className="eyebrow mb-3">Posición actual</h2>
        <div className="stagger grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatTile
            label="Stock actual"
            value={formatCount(kardex.currentStock)}
            meta="Unidades en existencia"
          />
          <StatTile
            label="Costo promedio"
            value={fmt(kardex.averageCost)}
            meta="Por unidad"
          />
          <StatTile
            label="Valor total"
            value={fmt(kardex.currentStock * kardex.averageCost)}
            meta="Inventario valorizado"
          />
        </div>
      </section>

      <section>
        <h2 className="eyebrow mb-3">Movimiento acumulado</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <StatTile
            label="Entradas totales"
            value={formatCount(kardex.totalEntriesQty)}
            meta={`Valor ${fmt(kardex.totalEntriesValue)}`}
            icon={<ArrowUpRight className="h-4 w-4" strokeWidth={2} />}
          />
          <StatTile
            label="Salidas totales"
            value={formatCount(kardex.totalExitsQty)}
            meta={`Valor ${fmt(kardex.totalExitsValue)}`}
            icon={<ArrowDownLeft className="h-4 w-4" strokeWidth={2} />}
          />
        </div>
      </section>

      <section className="space-y-4">
        <Tabs items={tabs} value={filterType} onChange={setFilterType} ariaLabel="Filtrar movimientos" />

        <Table>
          <THead>
            <Tr>
              <Th>Fecha</Th>
              <Th>Referencia</Th>
              <Th>Tipo</Th>
              <Th align="right">Cantidad</Th>
              <Th align="right">Costo unit.</Th>
              <Th align="right">Valor</Th>
              <Th align="right">Saldo</Th>
              <Th>Usuario</Th>
            </Tr>
          </THead>
          <TBody>
            {filteredLines.length === 0 ? (
              <TableEmpty colSpan={8}>No hay movimientos para este filtro.</TableEmpty>
            ) : (
              filteredLines.map((line) => {
                const isIn = line.type === "IN";
                const Icon = isIn ? ArrowUpRight : ArrowDownLeft;
                return (
                  <Tr key={line.id} interactive>
                    <Td className="tabular whitespace-nowrap" muted>
                      {new Date(line.date).toLocaleString("es-HN", {
                        year: "numeric",
                        month: "2-digit",
                        day: "2-digit",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </Td>
                    <Td>
                      <span className="font-mono text-[12px] text-ink">{line.reference}</span>
                      {line.description && (
                        <span className="mt-0.5 block text-[12px] text-muted">{line.description}</span>
                      )}
                    </Td>
                    <Td>
                      <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-2">
                        <Icon
                          className={isIn ? "h-3.5 w-3.5 text-pale-green-fg" : "h-3.5 w-3.5 text-pale-red-fg"}
                          strokeWidth={2}
                        />
                        {TYPE_LABELS[line.type] ?? "Ajuste"}
                      </span>
                    </Td>
                    <Td numeric className="font-medium text-ink">
                      {formatCount(line.quantity)}
                    </Td>
                    <Td numeric>{fmt(line.costPerUnit)}</Td>
                    <Td numeric>{fmt(line.transactionValue)}</Td>
                    <Td numeric className="font-semibold text-ink">
                      {formatCount(line.runningBalance)}
                    </Td>
                    <Td muted className="text-[12px]">
                      {line.userName}
                    </Td>
                  </Tr>
                );
              })
            )}
          </TBody>
        </Table>
      </section>
    </div>
  );
}
