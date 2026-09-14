import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useCreateSupplier, useUpdateSupplier, useSupplier } from "../services/suppliers.api";
import { toast } from "sonner";
import { useNavigate, useParams } from "react-router-dom";
import { useEffect } from "react";
import Loading from "@/shared/components/Loading";
import BackButton from "@/shared/components/BackButton";
import { Save, X } from "lucide-react";
import PageHeader from "@/shared/components/ui/PageHeader";
import Button from "@/shared/components/ui/Button";
import Input from "@/shared/components/ui/Input";
import Textarea from "@/shared/components/ui/Textarea";
import Checkbox from "@/shared/components/ui/Checkbox";

const schema = z.object({
  name: z.string().min(1, "El nombre es requerido"),
  phone: z.string().optional(),
  email: z.string().email("Email inválido").optional().or(z.literal("")),
  adress: z.string().optional(),
  isActive: z.boolean().optional(),
});

type FormValues = z.infer<typeof schema>;

export default function SupplierForm() {
  const { id } = useParams();
  const isEditing = !!id;
  const navigate = useNavigate();

  const { data: supplier, isLoading } = useSupplier(id ? parseInt(id) : 0);
  const createMutation = useCreateSupplier();
  const updateMutation = useUpdateSupplier();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      isActive: true,
    },
  });

  useEffect(() => {
    if (supplier && isEditing) {
      reset({
        name: supplier.name,
        phone: supplier.phone || "",
        email: supplier.email || "",
        adress: supplier.adress || "",
        isActive: supplier.isActive,
      });
    }
  }, [supplier, isEditing, reset]);

  const onSubmit = async (values: FormValues) => {
    try {
      if (isEditing) {
        await updateMutation.mutateAsync({ id: parseInt(id), data: values });
        toast.success("Proveedor actualizado exitosamente");
      } else {
        await createMutation.mutateAsync(values);
        toast.success("Proveedor creado exitosamente");
      }
      navigate("/compras/proveedores");
    } catch (error: any) {
      toast.error(error?.response?.data?.error ?? "Error al guardar proveedor");
    }
  };

  if (isEditing && isLoading) return <Loading />;

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div>
        <BackButton to="/compras/proveedores" />
        <PageHeader
          eyebrow={isEditing ? "Editar proveedor" : "Nuevo proveedor"}
          title={isEditing ? supplier?.name || "Editar proveedor" : "Nuevo proveedor"}
          description="Los datos de contacto son opcionales, pero agilizan el seguimiento de las cuentas por pagar."
        />
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <Input
          label="Nombre *"
          placeholder="Distribuidora ABC"
          error={errors.name?.message ? String(errors.name.message) : undefined}
          {...register("name")}
        />

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <Input
            label="Teléfono"
            placeholder="+51 999 888 777"
            error={errors.phone?.message ? String(errors.phone.message) : undefined}
            {...register("phone")}
          />
          <Input
            label="Email"
            type="email"
            placeholder="contacto@proveedor.com"
            error={errors.email?.message ? String(errors.email.message) : undefined}
            {...register("email")}
          />
        </div>

        <Textarea
          label="Dirección"
          placeholder="Av. Principal 123, Lima"
          rows={2}
          error={errors.adress?.message ? String(errors.adress.message) : undefined}
          {...register("adress")}
        />

        {isEditing && (
          <Checkbox
            label="Proveedor activo"
            description="Solo los proveedores activos aparecen al registrar una compra."
            {...register("isActive")}
          />
        )}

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
            onClick={() => navigate("/compras/proveedores")}
            icon={<X className="h-4 w-4" strokeWidth={2} />}
          >
            Cancelar
          </Button>
        </div>
      </form>
    </div>
  );
}
