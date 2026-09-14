import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useCrearCliente, useActualizarCliente, useCliente } from "../services/clientes.api";
import { toast } from "sonner";
import { useNavigate, useParams } from "react-router-dom";
import { useEffect } from "react";
import Loading from "@/shared/components/Loading";
import BackButton from "@/shared/components/BackButton";
import { Save, X } from "lucide-react";
import PageHeader from "@/shared/components/ui/PageHeader";
import Button from "@/shared/components/ui/Button";
import Input from "@/shared/components/ui/Input";

const schema = z.object({
  name: z.string().min(1, "El nombre es requerido"),
  phone: z.string().optional(),
  email: z.string().email("Email inválido").optional().or(z.literal("")),
  adress: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

export default function ClienteForm() {
  const { id } = useParams();
  const isEditing = !!id;
  const navigate = useNavigate();

  const { data: cliente, isLoading } = useCliente(id ? parseInt(id) : 0);
  const crearMutation = useCrearCliente();
  const actualizarMutation = useActualizarCliente();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
  });

  useEffect(() => {
    if (cliente && isEditing) {
      reset({
        name: cliente.name,
        phone: cliente.phone || "",
        email: cliente.email || "",
        adress: cliente.adress || "",
      });
    }
  }, [cliente, isEditing, reset]);

  const onSubmit = async (values: FormValues) => {
    try {
      if (isEditing) {
        await actualizarMutation.mutateAsync({ id: parseInt(id), data: values });
        toast.success("Cliente actualizado exitosamente");
      } else {
        await crearMutation.mutateAsync(values);
        toast.success("Cliente creado exitosamente");
      }
      navigate("/ventas/clientes");
    } catch (error: any) {
      toast.error(error?.response?.data?.error ?? "Error al guardar cliente");
    }
  };

  if (isEditing && isLoading) return <Loading />;

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div>
        <BackButton to="/ventas/clientes" />
        <PageHeader
          eyebrow={isEditing ? "Editar cliente" : "Nuevo cliente"}
          title={isEditing ? cliente?.name || "Editar cliente" : "Nuevo cliente"}
          description="Solo el nombre es obligatorio; el resto agiliza la facturación y el contacto."
        />
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <Input
          label="Nombre *"
          placeholder="Juan Pérez"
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
            placeholder="cliente@ejemplo.com"
            error={errors.email?.message ? String(errors.email.message) : undefined}
            {...register("email")}
          />
        </div>

        <Input
          label="Dirección"
          placeholder="Av. Principal 123"
          error={errors.adress?.message ? String(errors.adress.message) : undefined}
          {...register("adress")}
        />

        <div className="flex gap-2 border-t border-line pt-6">
          <Button
            type="submit"
            variant="primary"
            disabled={isSubmitting}
            icon={<Save className="h-4 w-4" strokeWidth={2} />}
          >
            {isSubmitting ? "Guardando…" : isEditing ? "Actualizar" : "Guardar"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => navigate("/ventas/clientes")}
            icon={<X className="h-4 w-4" strokeWidth={2} />}
          >
            Cancelar
          </Button>
        </div>
      </form>
    </div>
  );
}
