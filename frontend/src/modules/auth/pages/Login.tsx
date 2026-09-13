import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { loginApi } from "../services/auth.api";
import { useAuthStore } from "@/shared/store/auth.store";
import { useNavigate, useLocation } from "react-router-dom";
import { toast } from "sonner";
import { Mail, Lock, ArrowRight } from "lucide-react";
import Button from "@/shared/components/ui/Button";
import Input from "@/shared/components/ui/Input";

type ApiErrorShape = {
  response?: { data?: { code?: string; error?: string; retryAfter?: number } };
};

const schema = z.object({
  email: z.string().email("Email inválido"),
  password: z.string().min(4, "Mínimo 4 caracteres"),
});

type FormValues = z.infer<typeof schema>;

function formatRetrySeconds(seconds?: number): string {
  if (!seconds || seconds <= 0) return "unos minutos";
  const minutes = Math.ceil(seconds / 60);
  return `${minutes} min`;
}

export default function Login() {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  const login = useAuthStore((s) => s.login);
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname || "/";

  const onSubmit = async (v: FormValues) => {
    try {
      const data = await loginApi(v.email, v.password);
      login(data);
      toast.success("¡Bienvenido!");
      navigate(from, { replace: true });
    } catch (err) {
      const apiError = (err as ApiErrorShape)?.response?.data;
      if (apiError?.code === "LOGIN_BLOCKED") {
        toast.error(`Cuenta bloqueada temporalmente. Intenta en ${formatRetrySeconds(apiError.retryAfter)}.`);
        return;
      }
      toast.error(apiError?.error ?? "Error de autenticación");
    }
  };

  return (
    <div className="grid min-h-dvh bg-canvas lg:grid-cols-[1fr_minmax(0,30rem)]">
      {/* Panel editorial — oculto en móvil, donde el formulario manda */}
      <aside className="ambient-warm relative hidden flex-col justify-between border-r border-line bg-surface-2 p-12 lg:flex">
        <img src="/Vixo Claro.svg" alt="Vixo" className="h-7 w-auto self-start dark:hidden" />
        <img src="/Vixo_Oscuro.svg" alt="Vixo" className="hidden h-7 w-auto self-start dark:block" />

        <div className="max-w-md">
          <p className="eyebrow mb-5">Sistema de gestión comercial</p>
          <p className="font-serif text-[2.5rem] leading-[1.1] tracking-[-0.03em] text-ink">
            Inventario, punto de venta y contabilidad en un solo lugar.
          </p>
          <p className="mt-5 text-sm leading-relaxed text-muted">
            Control de stock en tiempo real, cierre de caja por turno y libro de ventas listo para tu contador.
          </p>
        </div>

        <dl className="grid grid-cols-3 gap-6 border-t border-line pt-8">
          <div>
            <dt className="eyebrow mb-1.5">Módulos</dt>
            <dd className="tabular text-xl font-semibold tracking-[-0.02em] text-ink">8</dd>
          </div>
          <div>
            <dt className="eyebrow mb-1.5">Cierre de caja</dt>
            <dd className="tabular text-xl font-semibold tracking-[-0.02em] text-ink">Por turno</dd>
          </div>
          <div>
            <dt className="eyebrow mb-1.5">Impuesto</dt>
            <dd className="tabular text-xl font-semibold tracking-[-0.02em] text-ink">Configurable</dd>
          </div>
        </dl>
      </aside>

      {/* Formulario */}
      <main className="flex items-center justify-center px-5 py-12 sm:px-10">
        <div className="w-full max-w-sm animate-fade-up">
          <div className="mb-9 lg:hidden">
            <img src="/Vixo Claro.svg" alt="Vixo" className="h-7 w-auto dark:hidden" />
            <img src="/Vixo_Oscuro.svg" alt="Vixo" className="hidden h-7 w-auto dark:block" />
          </div>

          <h1 className="font-serif text-[2rem] leading-[1.1] tracking-[-0.03em] text-ink">
            Iniciar sesión
          </h1>
          <p className="mt-2 text-[13px] text-muted">
            Ingresa con las credenciales de tu cuenta Vixo.
          </p>

          <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-4">
            <Input
              label="Email"
              id="email"
              type="email"
              autoComplete="email"
              placeholder="nombre@empresa.com"
              icon={<Mail className="h-4 w-4" strokeWidth={2} />}
              error={errors.email?.message}
              {...register("email")}
            />

            <Input
              label="Contraseña"
              id="password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              icon={<Lock className="h-4 w-4" strokeWidth={2} />}
              error={errors.password?.message}
              {...register("password")}
            />

            <div className="flex items-center justify-between pt-1">
              <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] text-ink-2">
                <input
                  type="checkbox"
                  className="h-3.5 w-3.5 cursor-pointer rounded-sm border-line-strong text-ink focus:ring-0 focus:ring-offset-0"
                />
                Recordarme
              </label>
              {/* Recuperación de contraseña aún no implementada: se muestra inerte
                  en lugar de como un enlace muerto a "#". */}
              <span className="cursor-not-allowed text-[13px] text-faint" title="Disponible próximamente">
                ¿Olvidaste tu contraseña?
              </span>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              disabled={isSubmitting}
              iconRight={!isSubmitting && <ArrowRight className="h-4 w-4" strokeWidth={2} />}
              className="mt-2"
            >
              {isSubmitting ? "Entrando…" : "Entrar"}
            </Button>
          </form>
        </div>
      </main>
    </div>
  );
}
