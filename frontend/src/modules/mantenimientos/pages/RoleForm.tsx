import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useCreateRole, useUpdateRole, useRole, useAssignPermissions } from "../services/roles.api";
import { usePermissions } from "../services/permissions.api";
import { toast } from "sonner";
import { useNavigate, useParams } from "react-router-dom";
import { useEffect, useState } from "react";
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
  description: z.string().optional(),
  isActive: z.boolean().optional(),
});

type FormValues = z.infer<typeof schema>;

export default function RoleForm() {
  const { id } = useParams();
  const isEditing = !!id;
  const navigate = useNavigate();
  const [selectedPermissions, setSelectedPermissions] = useState<number[]>([]);

  const { data: role, isLoading: isLoadingRole } = useRole(id ? parseInt(id) : 0);
  const { data: permissions = [], isLoading: isLoadingPermissions } = usePermissions();
  const createMutation = useCreateRole();
  const updateMutation = useUpdateRole();
  const assignPermissionsMutation = useAssignPermissions();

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
    if (role && isEditing) {
      reset({
        name: role.name,
        description: role.description || "",
        isActive: role.isActive,
      });
      if (role.permissions) {
        setSelectedPermissions(role.permissions.map((p) => p.id));
      }
    }
  }, [role, isEditing, reset]);

  const handlePermissionToggle = (permissionId: number) => {
    setSelectedPermissions((prev) =>
      prev.includes(permissionId) ? prev.filter((id) => id !== permissionId) : [...prev, permissionId]
    );
  };

  const onSubmit = async (values: FormValues) => {
    try {
      if (isEditing) {
        await updateMutation.mutateAsync({ id: parseInt(id), data: values });
        // Update permissions separately
        await assignPermissionsMutation.mutateAsync({ 
          roleId: parseInt(id), 
          permissionIds: selectedPermissions 
        });
        toast.success("Rol actualizado exitosamente");
      } else {
        const newRole = await createMutation.mutateAsync(values);
        // Assign permissions to new role
        if (selectedPermissions.length > 0) {
          await assignPermissionsMutation.mutateAsync({ 
            roleId: newRole.id, 
            permissionIds: selectedPermissions 
          });
        }
        toast.success("Rol creado exitosamente");
      }
      navigate("/mantenimientos/roles");
    } catch (error: any) {
      toast.error(error?.response?.data?.error ?? error.message ?? "Error al guardar rol");
    }
  };

  if (isEditing && isLoadingRole) return <Loading />;
  if (isLoadingPermissions) return <Loading />;

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div>
        <BackButton to="/mantenimientos/roles" />
        <PageHeader
          eyebrow={isEditing ? "Editar rol" : "Nuevo rol"}
          title={isEditing ? role?.name || "Editar rol" : "Nuevo rol"}
          description="Un rol es un paquete de permisos: define qué puede hacer quien lo tenga asignado."
        />
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <Input
          label="Nombre"
          placeholder="Administrador"
          error={errors.name?.message}
          {...register("name")}
        />

        <Textarea
          label="Descripción"
          placeholder="Descripción del rol"
          rows={3}
          error={errors.description?.message}
          {...register("description")}
        />

        <fieldset>
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <legend className="text-[13px] font-medium text-ink-2">Permisos</legend>
            <span className="tabular text-[13px] text-muted">
              {selectedPermissions.length} de {permissions.length} seleccionados
            </span>
          </div>
          <div className="max-h-72 space-y-1 overflow-y-auto rounded-md border border-line bg-surface p-2">
            {permissions.length === 0 ? (
              <p className="px-2 py-6 text-center text-[13px] text-muted">
                No hay permisos definidos todavía.
              </p>
            ) : (
              permissions.map((permission: { id: number; name: string; description?: string }) => (
                <Checkbox
                  key={permission.id}
                  label={<span className="font-mono">{permission.name}</span>}
                  description={permission.description}
                  checked={selectedPermissions.includes(permission.id)}
                  onChange={() => handlePermissionToggle(permission.id)}
                  className="px-2 py-1.5 hover:bg-surface-2"
                />
              ))
            )}
          </div>
        </fieldset>

        {isEditing && (
          <Checkbox
            label="Rol activo"
            description="Un rol inactivo deja de conceder sus permisos."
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
            onClick={() => navigate("/mantenimientos/roles")}
            icon={<X className="h-4 w-4" strokeWidth={2} />}
          >
            Cancelar
          </Button>
        </div>
      </form>
    </div>
  );
}
