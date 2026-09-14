import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useCreatePermission, useUpdatePermission, usePermission } from "../services/permissions.api";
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

const schema = z.object({
  name: z.string().min(1, "El nombre es requerido"),
  description: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

export default function PermissionForm() {
  const { id } = useParams();
  const isEditing = !!id;
  const navigate = useNavigate();

  const { data: permission, isLoading } = usePermission(id ? parseInt(id) : 0);
  const createMutation = useCreatePermission();
  const updateMutation = useUpdatePermission();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
  });

  useEffect(() => {
    if (permission && isEditing) {
      reset({
        name: permission.name,
        description: permission.description || "",
      });
    }
  }, [permission, isEditing, reset]);

  const onSubmit = async (values: FormValues) => {
    try {
      if (isEditing) {
        await updateMutation.mutateAsync({ id: parseInt(id), data: values });
        toast.success("Permiso actualizado exitosamente");
      } else {
        await createMutation.mutateAsync(values);
        toast.success("Permiso creado exitosamente");
      }
      navigate("/mantenimientos/permisos");
    } catch (error: any) {
      toast.error(error?.response?.data?.error ?? "Error al guardar permiso");
    }
  };

  if (isEditing && isLoading) return <Loading />;

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div>
        <BackButton to="/mantenimientos/permisos" />
        <PageHeader
          eyebrow={isEditing ? "Editar permiso" : "Nuevo permiso"}
          title={isEditing ? permission?.name || "Editar permiso" : "Nuevo permiso"}
          description="Un permiso nombra una acción concreta; los roles son los que la agrupan y la reparten."
        />
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <Input
          label="Nombre"
          placeholder="crear_producto"
          className="font-mono"
          hint="Usa minúsculas y guiones bajos, sin espacios."
          error={errors.name?.message}
          {...register("name")}
        />

        <Textarea
          label="Descripción"
          placeholder="Permite crear nuevos productos en el inventario"
          rows={3}
          error={errors.description?.message}
          {...register("description")}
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
            onClick={() => navigate("/mantenimientos/permisos")}
            icon={<X className="h-4 w-4" strokeWidth={2} />}
          >
            Cancelar
          </Button>
        </div>
      </form>
    </div>
  );
}
