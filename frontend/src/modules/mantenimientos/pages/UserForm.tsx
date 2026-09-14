import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useCreateUser, useUpdateUser, useUser } from "../services/users.api";
import { useRoles } from "../services/roles.api";
import { toast } from "sonner";
import { useNavigate, useParams } from "react-router-dom";
import { useEffect, useState } from "react";
import Loading from "@/shared/components/Loading";
import BackButton from "@/shared/components/BackButton";
import { Save, X, KeyRound } from "lucide-react";
import PageHeader from "@/shared/components/ui/PageHeader";
import Button from "@/shared/components/ui/Button";
import Input from "@/shared/components/ui/Input";
import Checkbox from "@/shared/components/ui/Checkbox";
import Modal from "@/shared/components/ui/Modal";
const createSchema = z.object({
  name: z.string().min(1, "El nombre es requerido"),
  email: z.string().email("Email inválido"),
  password: z.string().min(6, "La contraseña debe tener al menos 6 caracteres"),
  role: z.string().optional(),
  isActive: z.boolean().optional(),
});

const editSchema = z.object({
  name: z.string().min(1, "El nombre es requerido"),
  email: z.string().email("Email inválido"),
  role: z.string().optional(),
  isActive: z.boolean().optional(),
});

type CreateFormValues = z.infer<typeof createSchema>;
type EditFormValues = z.infer<typeof editSchema>;
type FormValues = CreateFormValues | EditFormValues;

export default function UserForm() {
  const { id } = useParams();
  const isEditing = !!id;
  const navigate = useNavigate();
  const [selectedRoles, setSelectedRoles] = useState<number[]>([]);
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const { data: user, isLoading: isLoadingUser } = useUser(id ? parseInt(id) : 0);
  const { data: roles = [], isLoading: isLoadingRoles } = useRoles();
  const createMutation = useCreateUser();
  const updateMutation = useUpdateUser();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<any>({
    resolver: zodResolver(isEditing ? editSchema : createSchema),
    defaultValues: {
      isActive: true,
    },
  });

  useEffect(() => {
    if (user && isEditing) {
      reset({
        name: user.name,
        email: user.email,
        isActive: user.isActive,
      });
      if (user.roles) {
        setSelectedRoles(user.roles.map((r) => r.id));
      }
    }
  }, [user, isEditing, reset]);

  const handleRoleToggle = (roleId: number) => {
    setSelectedRoles((prev) =>
      prev.includes(roleId) ? prev.filter((id) => id !== roleId) : [...prev, roleId]
    );
  };

  const onSubmit = async (values: FormValues) => {
    try {
      const data = {
        ...values,
        roleIds: selectedRoles,
      };

      if (isEditing) {
        await updateMutation.mutateAsync({ id: parseInt(id), data });
        toast.success("Usuario actualizado exitosamente");
      } else {
        await createMutation.mutateAsync(data as any);
        toast.success("Usuario creado exitosamente");
      }
      navigate("/mantenimientos/usuarios");
    } catch (error: any) {
      toast.error(error?.response?.data?.error ?? "Error al guardar usuario");
    }
  };

  const handleResetPassword = async () => {
    if (!id) return;
    
    if (newPassword.length < 6) {
      toast.error("La contraseña debe tener al menos 6 caracteres");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Las contraseñas no coinciden");
      return;
    }

    try {
      await updateMutation.mutateAsync({
        id: parseInt(id),
        data: { password: newPassword },
      });
      toast.success("Contraseña actualizada exitosamente");
      setShowResetPassword(false);
      setNewPassword("");
      setConfirmPassword("");
    } catch (error: any) {
      toast.error(error?.response?.data?.error ?? "Error al actualizar contraseña");
    }
  };


  if (isEditing && isLoadingUser) return <Loading />;
  if (isLoadingRoles) return <Loading />;

  const closeResetPassword = () => {
    setShowResetPassword(false);
    setNewPassword("");
    setConfirmPassword("");
  };

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div>
        <BackButton to="/mantenimientos/usuarios" />
        <PageHeader
          eyebrow={isEditing ? "Editar usuario" : "Nuevo usuario"}
          title={isEditing ? user?.name || "Editar usuario" : "Nuevo usuario"}
          description="Los roles determinan a qué módulos entra la persona y qué puede hacer en ellos."
          action={
            isEditing && (
              <Button
                type="button"
                size="sm"
                onClick={() => setShowResetPassword(true)}
                icon={<KeyRound className="h-3.5 w-3.5" strokeWidth={2} />}
              >
                Resetear contraseña
              </Button>
            )
          }
        />
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <Input
            label="Nombre"
            placeholder="Juan Pérez"
            error={errors.name?.message ? String(errors.name.message) : undefined}
            {...register("name")}
          />
          <Input
            label="Email"
            type="email"
            placeholder="juan@example.com"
            error={errors.email?.message ? String(errors.email.message) : undefined}
            {...register("email")}
          />
        </div>

        {!isEditing && (
          <Input
            label="Contraseña"
            type="password"
            placeholder="••••••"
            hint="Mínimo 6 caracteres."
            error={errors.password?.message ? String(errors.password.message) : undefined}
            {...register("password")}
          />
        )}

        <fieldset>
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <legend className="text-[13px] font-medium text-ink-2">Roles</legend>
            <span className="tabular text-[13px] text-muted">
              {selectedRoles.length} de {roles.length} seleccionados
            </span>
          </div>
          {roles.length === 0 ? (
            <p className="rounded-md border border-line bg-surface px-3 py-6 text-center text-[13px] text-muted">
              No hay roles definidos todavía.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              {roles.map((role) => (
                <Checkbox
                  key={role.id}
                  boxed
                  label={role.name}
                  description={role.description}
                  checked={selectedRoles.includes(role.id)}
                  onChange={() => handleRoleToggle(role.id)}
                />
              ))}
            </div>
          )}
        </fieldset>

        {isEditing && (
          <Checkbox
            label="Usuario activo"
            description="Un usuario inactivo no puede iniciar sesión."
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
            onClick={() => navigate("/mantenimientos/usuarios")}
            icon={<X className="h-4 w-4" strokeWidth={2} />}
          >
            Cancelar
          </Button>
        </div>
      </form>

      <Modal
        open={showResetPassword}
        onClose={closeResetPassword}
        eyebrow={user?.name}
        title="Resetear contraseña"
        footer={
          <>
            <Button
              variant="primary"
              onClick={handleResetPassword}
              disabled={updateMutation.isPending}
              icon={<Save className="h-4 w-4" strokeWidth={2} />}
            >
              {updateMutation.isPending ? "Guardando…" : "Actualizar"}
            </Button>
            <Button variant="ghost" onClick={closeResetPassword}>
              Cancelar
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input
            label="Nueva contraseña"
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="••••••"
            hint="Mínimo 6 caracteres."
          />
          <Input
            label="Confirmar contraseña"
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="••••••"
          />
        </div>
      </Modal>
    </div>
  );
}
