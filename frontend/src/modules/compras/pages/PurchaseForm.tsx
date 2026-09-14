import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useCreatePurchase } from "../services/purchases.api";
import { useSuppliers } from "../services/suppliers.api";
import { useProductos } from "@/modules/inventario/services/productos.api";
import { useSettings } from "@/modules/mantenimientos/services/configuration.api";
import { useAnalyzeProductImage } from "@/shared/services/ai.api";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { useState } from "react";
import Loading from "@/shared/components/Loading";
import BackButton from "@/shared/components/BackButton";
import { Save, X, Plus, Trash2, Camera, Loader2 } from "lucide-react";
import { formatMoney } from "@/shared/lib/format";
import PageHeader from "@/shared/components/ui/PageHeader";
import Button from "@/shared/components/ui/Button";
import Input from "@/shared/components/ui/Input";
import Select from "@/shared/components/ui/Select";
import { Card, CardHeader, CardBody } from "@/shared/components/ui/Card";

const schema = z.object({
  supplierId: z.number().min(1, "Selecciona un proveedor"),
  dueDate: z.string().min(1, "La fecha de vencimiento es requerida"),
});

type FormValues = z.infer<typeof schema>;

type PurchaseDetail = {
  productId: number;
  productName: string;
  quantity: number;
  unitPrice: number;
};

export default function PurchaseForm() {
  const navigate = useNavigate();
  const [details, setDetails] = useState<PurchaseDetail[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<number>(0);
  const [quantity, setQuantity] = useState<number>(1);
  const [unitPrice, setUnitPrice] = useState<number>(0);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const { data: suppliers = [], isLoading: isLoadingSuppliers } = useSuppliers();
  const { data: products = [], isLoading: isLoadingProducts } = useProductos();
  const { data: settings } = useSettings();
  const createMutation = useCreatePurchase();

  const currencySymbol = settings?.find((s) => s.key === "MONEDA_SIMBOLO")?.value ?? "$";
  const analyzeImageMutation = useAnalyzeProductImage();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
  });

  const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validar que sea una imagen
    if (!file.type.startsWith("image/")) {
      toast.error("Por favor selecciona una imagen válida");
      return;
    }

    // Validar tamaño (máximo 5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast.error("La imagen no debe superar los 5MB");
      return;
    }

    setIsAnalyzing(true);

    try {
      // Convertir imagen a base64
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64String = reader.result as string;

        try {
          const productInfo = await analyzeImageMutation.mutateAsync(base64String);

          // Buscar producto por nombre o código
          let foundProduct = null;
          if (productInfo.codigo) {
            foundProduct = products.find(
              (p) => p.code?.toLowerCase() === productInfo.codigo?.toLowerCase()
            );
          }
          if (!foundProduct && productInfo.nombre) {
            foundProduct = products.find((p) =>
              p.name?.toLowerCase().includes(productInfo.nombre.toLowerCase())
            );
          }

          // Autocompletar campos
          if (foundProduct) {
            setSelectedProductId(foundProduct.id);
            setUnitPrice(productInfo.precio || foundProduct.cost || foundProduct.price);
            setQuantity(productInfo.cantidad || 1);
            toast.success(`Producto identificado: ${foundProduct.name}`);
          } else {
            // Si no se encuentra el producto, mostrar la información detectada
            toast.info(
              `Producto detectado: ${productInfo.nombre}. No se encontró en el inventario.`,
              { duration: 5000 }
            );
            if (productInfo.precio) setUnitPrice(productInfo.precio);
            if (productInfo.cantidad) setQuantity(productInfo.cantidad);
          }
        } catch (error: any) {
          toast.error(error?.response?.data?.error || "Error al analizar la imagen");
        } finally {
          setIsAnalyzing(false);
          // Limpiar el input para permitir subir la misma imagen nuevamente
          event.target.value = "";
        }
      };

      reader.readAsDataURL(file);
    } catch (error) {
      toast.error("Error al procesar la imagen");
      setIsAnalyzing(false);
    }
  };

  const addDetail = () => {
    if (!selectedProductId) {
      toast.error("Selecciona un producto");
      return;
    }
    if (quantity <= 0) {
      toast.error("La cantidad debe ser mayor a 0");
      return;
    }
    if (unitPrice <= 0) {
      toast.error("El precio debe ser mayor a 0");
      return;
    }

    const product = products.find((p) => p.id === selectedProductId);
    if (!product) return;

    const exists = details.find((d) => d.productId === selectedProductId);
    if (exists) {
      toast.error("Este producto ya está agregado");
      return;
    }

    setDetails([
      ...details,
      {
        productId: selectedProductId,
        productName: product.name || 'Sin nombre',
        quantity,
        unitPrice,
      },
    ]);

    setSelectedProductId(0);
    setQuantity(1);
    setUnitPrice(0);
  };

  const removeDetail = (productId: number) => {
    setDetails(details.filter((d) => d.productId !== productId));
  };

  const calculateTotal = () => {
    return details.reduce((sum, d) => sum + d.quantity * d.unitPrice, 0);
  };

  const onSubmit = async (values: FormValues) => {
    if (details.length === 0) {
      toast.error("Agrega al menos un producto");
      return;
    }

    try {
      const total = calculateTotal();
      await createMutation.mutateAsync({
        supplierId: values.supplierId,
        total,
        dueDate: values.dueDate,
        details: details.map((d) => ({
          productId: d.productId,
          quantity: d.quantity,
          unitPrice: d.unitPrice,
        })),
      });
      toast.success("Compra creada exitosamente");
      navigate("/compras");
    } catch (error: any) {
      toast.error(error?.response?.data?.error ?? "Error al crear compra");
    }
  };

  if (isLoadingSuppliers || isLoadingProducts) return <Loading />;

  const total = calculateTotal();
  const fmt = (n: number) => formatMoney(n, currencySymbol);

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div>
        <BackButton to="/compras" />
        <PageHeader
          eyebrow="Compras"
          title="Nueva compra"
          description="Registra la factura del proveedor; el inventario y la cuenta por pagar se actualizan al guardar."
        />
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* Información general */}
        <Card>
          <CardHeader eyebrow="Paso 1" title="Información general" />
          <CardBody>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <Select
                label="Proveedor *"
                error={errors.supplierId?.message ? String(errors.supplierId.message) : undefined}
                {...register("supplierId", { valueAsNumber: true })}
              >
                <option value="">Seleccionar…</option>
                {suppliers
                  .filter((s) => s.isActive)
                  .map((supplier) => (
                    <option key={supplier.id} value={supplier.id}>
                      {supplier.name}
                    </option>
                  ))}
              </Select>

              <Input
                label="Fecha de vencimiento *"
                type="date"
                error={errors.dueDate?.message ? String(errors.dueDate.message) : undefined}
                {...register("dueDate")}
              />
            </div>
          </CardBody>
        </Card>

        {/* Agregar productos */}
        <Card>
          <CardHeader
            eyebrow="Paso 2"
            title="Agregar productos"
            action={
              <>
                <input
                  type="file"
                  id="image-upload"
                  accept="image/*"
                  onChange={handleImageUpload}
                  disabled={isAnalyzing}
                  className="sr-only"
                />
                <label
                  htmlFor="image-upload"
                  className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-sm border border-line bg-surface px-2.5 text-[13px] font-medium text-ink transition-all duration-200 ease-editorial hover:border-line-strong hover:bg-surface-2 ${
                    isAnalyzing ? "pointer-events-none opacity-40" : ""
                  }`}
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={2} />
                      Analizando…
                    </>
                  ) : (
                    <>
                      <Camera className="h-3.5 w-3.5" strokeWidth={2} />
                      Escanear con IA
                    </>
                  )}
                </label>
              </>
            }
          />
          <CardBody>
            <div className="grid grid-cols-1 items-end gap-3 md:grid-cols-4">
              <Select
                label="Producto"
                className="md:col-span-2"
                value={selectedProductId}
                onChange={(e) => {
                  const id = parseInt(e.target.value);
                  setSelectedProductId(id);
                  const product = products.find((p) => p.id === id);
                  if (product) {
                    setUnitPrice(product.cost || product.price || 0);
                  }
                }}
              >
                <option value="">Seleccionar producto…</option>
                {products.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name || "Sin nombre"} — Stock: {product.stock ?? 0}
                  </option>
                ))}
              </Select>

              <Input
                label="Cantidad"
                type="number"
                min="1"
                value={quantity}
                onChange={(e) => setQuantity(parseInt(e.target.value) || 1)}
              />

              <div className="flex items-end gap-2">
                <Input
                  label="Precio"
                  type="number"
                  min="0"
                  step="0.01"
                  value={unitPrice}
                  onChange={(e) => setUnitPrice(parseFloat(e.target.value) || 0)}
                />
                <Button
                  type="button"
                  variant="primary"
                  onClick={addDetail}
                  aria-label="Agregar producto"
                  className="shrink-0 px-2.5"
                >
                  <Plus className="h-4 w-4" strokeWidth={2} />
                </Button>
              </div>
            </div>
          </CardBody>
        </Card>

        {/* Lista de productos */}
        {details.length > 0 && (
          <Card>
            <CardHeader eyebrow="Paso 3" title={`Productos (${details.length})`} />
            <ul className="divide-y divide-line">
              {details.map((detail) => (
                <li
                  key={detail.productId}
                  className="flex items-center justify-between gap-4 px-5 py-3"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-ink">{detail.productName}</p>
                    <p className="tabular mt-0.5 text-[13px] text-muted">
                      {detail.quantity} × {fmt(detail.unitPrice)} ={" "}
                      {fmt(detail.quantity * detail.unitPrice)}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="quiet"
                    size="sm"
                    onClick={() => removeDetail(detail.productId)}
                    aria-label={`Quitar ${detail.productName}`}
                    className="shrink-0 hover:text-pale-red-fg"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={2} />
                  </Button>
                </li>
              ))}
            </ul>
            <div className="flex items-baseline justify-between border-t border-line-strong bg-surface-2 px-5 py-4">
              <span className="eyebrow">Total</span>
              <span className="tabular text-[1.375rem] font-semibold leading-none tracking-[-0.025em] text-ink">
                {fmt(total)}
              </span>
            </div>
          </Card>
        )}

        <div className="flex gap-2 border-t border-line pt-6">
          <Button
            type="submit"
            variant="primary"
            disabled={isSubmitting || details.length === 0}
            icon={<Save className="h-4 w-4" strokeWidth={2} />}
          >
            {isSubmitting ? "Guardando…" : "Guardar compra"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => navigate("/compras")}
            icon={<X className="h-4 w-4" strokeWidth={2} />}
          >
            Cancelar
          </Button>
        </div>
      </form>
    </div>
  );
}
