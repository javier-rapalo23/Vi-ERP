import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useCrearProducto, useActualizarProducto, useProducto } from "../services/productos.api";
import { toast } from "sonner";
import { useNavigate, useParams } from "react-router-dom";
import BackButton from "@/shared/components/BackButton";
import Loading from "@/shared/components/Loading";
import { useEffect } from "react";
import { Save, X } from "lucide-react";
import PageHeader from "@/shared/components/ui/PageHeader";
import Button from "@/shared/components/ui/Button";
import Input from "@/shared/components/ui/Input";

const productCodeRegex = /^[A-Za-z0-9_-]{3,30}$/;
const barcodeRegex = /^\d{8,14}$/;

const schema = z.object({
  code: z
    .string()
    .min(1, "El código de producto es requerido")
    .refine((v) => productCodeRegex.test(v.trim()), {
      message: "Usa 3-30 caracteres: letras, números, guion (-) o guion bajo (_)"
    }),
  barcode: z
    .string()
    .trim()
    .optional()
    .or(z.literal(""))
    .refine((v) => !v || barcodeRegex.test(v), {
      message: "El código de barras debe tener solo dígitos (8 a 14)"
    }),
  name: z.string().min(1, "El nombre es requerido"),
  price: z.number().min(0, "El precio no puede ser negativo"),
  cost: z.number().min(0, "El costo no puede ser negativo"),
  stock: z.number().min(0, "El stock no puede ser negativo"),
  minStock: z.number().min(0, "El stock mínimo no puede ser negativo"),
});

type FormValues = z.infer<typeof schema>;

export default function ProductoForm() {
  const { id } = useParams();
  const isEditing = !!id;
  const productId = id ? parseInt(id, 10) : 0;

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      code: "",
      barcode: "",
      name: "",
      price: 0,
      cost: 0,
      stock: 0,
      minStock: 0,
    },
  });

  const { mutateAsync: createProduct } = useCrearProducto();
  const { mutateAsync: updateProduct } = useActualizarProducto();
  const { data: product, isLoading } = useProducto(productId);
  const navigate = useNavigate();

  useEffect(() => {
    if (product && isEditing) {
      reset({
        code: product.code,
        barcode: product.barcode ?? "",
        name: product.name,
        price: product.price,
        cost: product.cost,
        stock: product.stock,
        minStock: product.minStock ?? 0,
      });
    }
  }, [product, isEditing, reset]);

  const onSubmit = async (v: FormValues) => {
    try {
      const payload = {
        ...v,
        code: v.code.trim().toUpperCase(),
        barcode: v.barcode?.trim() ? v.barcode.trim() : null,
      };

      if (isEditing) {
        await updateProduct({ id: productId, data: payload });
        toast.success("Producto actualizado exitosamente");
      } else {
        await createProduct(payload);
        toast.success("Producto creado exitosamente");
      }
      reset();
      navigate("/inventario");
    } catch (error: any) {
      toast.error(error?.response?.data?.error ?? "Error al guardar producto");
    }
  };

  if (isEditing && isLoading) return <Loading />;

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div>
        <BackButton to="/inventario" />
        <PageHeader
          eyebrow={isEditing ? "Editar producto" : "Nuevo producto"}
          title={isEditing ? product?.name || "Editar producto" : "Nuevo producto"}
          description="El código identifica al producto en el sistema; el código de barras es el que lee el escáner del POS."
        />
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <Input
            label="Código de producto"
            placeholder="PRD-001"
            className="font-mono"
            hint="Único. 3–30 caracteres: letras, números, - o _."
            error={errors.code?.message}
            {...register("code")}
          />

          <Input
            label="Código de barras (opcional)"
            placeholder="7501031311309"
            className="font-mono"
            hint="Único. Solo dígitos, de 8 a 14."
            error={errors.barcode?.message}
            {...register("barcode")}
          />

          <Input
            label="Nombre"
            placeholder="Producto de ejemplo"
            className="md:col-span-2"
            error={errors.name?.message}
            {...register("name")}
          />
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <Input
            label="Precio"
            type="number"
            step="0.01"
            placeholder="0.00"
            error={errors.price?.message}
            {...register("price", { valueAsNumber: true })}
          />
          <Input
            label="Costo"
            type="number"
            step="0.01"
            placeholder="0.00"
            error={errors.cost?.message}
            {...register("cost", { valueAsNumber: true })}
          />
          <Input
            label="Stock (opcional)"
            type="number"
            placeholder="0"
            error={errors.stock?.message}
            {...register("stock", { valueAsNumber: true })}
          />
        </div>

        <Input
          label="Stock mínimo (opcional)"
          type="number"
          placeholder="0"
          hint="Unidades que activan la alerta de stock bajo. Por defecto: 0."
          error={errors.minStock?.message}
          {...register("minStock", { valueAsNumber: true })}
        />

        <div className="flex gap-2 border-t border-line pt-6">
          <Button
            type="submit"
            variant="primary"
            disabled={isSubmitting}
            icon={<Save className="h-4 w-4" strokeWidth={2} />}
          >
            {isSubmitting ? "Guardando…" : "Guardar"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => navigate("/inventario")}
            icon={<X className="h-4 w-4" strokeWidth={2} />}
          >
            Cancelar
          </Button>
        </div>
      </form>
    </div>
  );
}
