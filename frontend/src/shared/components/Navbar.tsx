import { Link, NavLink, useLocation } from "react-router-dom";
import { useAuthStore } from "@/shared/store/auth.store";
import { useThemeStore } from "@/shared/store/theme.store";
import { useState, useEffect, useRef } from "react";
import { Sun, Moon, Monitor, LogOut, Menu, X, Check } from "lucide-react";
import Button from "@/shared/components/ui/Button";
import { cn } from "@/shared/lib/cn";

const THEMES = [
  { value: "light" as const, label: "Claro", Icon: Sun },
  { value: "dark" as const, label: "Oscuro", Icon: Moon },
  { value: "system" as const, label: "Sistema", Icon: Monitor },
];

export default function Navbar() {
  const { role, logout, token } = useAuthStore();
  const theme = useThemeStore((state) => state.theme);
  const setTheme = useThemeStore((state) => state.setTheme);
  const [showThemeMenu, setShowThemeMenu] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isDark, setIsDark] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const location = useLocation();

  // Cerrar menú móvil al cambiar de ruta
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  // El logo depende del tema efectivo, no del ajuste guardado:
  // con 'system' + SO oscuro antes se mostraba el logo claro.
  useEffect(() => {
    const root = document.documentElement;
    const sync = () => setIsDark(root.classList.contains("dark"));
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowThemeMenu(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setShowThemeMenu(false);
        setMobileOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  if (!token) return null;

  const ThemeIcon = theme === "light" ? Sun : theme === "dark" ? Moon : Monitor;

  const links = [
    { to: "/dashboard", label: "Dashboard", adminOnly: false },
    { to: "/pos", label: "POS", adminOnly: false },
    { to: "/inventario", label: "Inventario", adminOnly: true },
    { to: "/ventas", label: "Ventas", adminOnly: true },
    { to: "/compras", label: "Compras", adminOnly: true },
    { to: "/mantenimientos", label: "Mantenimientos", adminOnly: true },
  ].filter((link) => !link.adminOnly || role === "admin");

  // Activo = tinta plena sobre superficie apagada. Sin pastillas de color.
  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      "rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors duration-200 ease-editorial",
      isActive ? "bg-surface-2 text-ink" : "text-muted hover:bg-surface-2 hover:text-ink"
    );

  const mobileNavLinkClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      "block rounded-md px-3 py-2.5 text-sm font-medium transition-colors duration-200 ease-editorial",
      isActive ? "bg-surface-2 text-ink" : "text-muted hover:bg-surface-2 hover:text-ink"
    );

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/85 backdrop-blur-md">
      <nav className="mx-auto flex w-full max-w-[1440px] items-center gap-5 px-4 py-2.5 sm:px-6 lg:px-8">
        <Link to="/" className="flex shrink-0 items-center" aria-label="Vixo — inicio">
          <img
            src={isDark ? "/Vixo_Oscuro.svg" : "/Vixo Claro.svg"}
            alt="Vixo"
            className="h-7 w-auto"
          />
        </Link>

        <div className="hidden items-center gap-0.5 md:flex">
          {links.map((link) => (
            <NavLink key={link.to} to={link.to} className={navLinkClass}>
              {link.label}
            </NavLink>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-1.5">
          <div className="relative" ref={menuRef}>
            <button
              onClick={() => setShowThemeMenu(!showThemeMenu)}
              className="rounded-md p-2 text-muted transition-colors duration-200 ease-editorial hover:bg-surface-2 hover:text-ink"
              aria-haspopup="menu"
              aria-expanded={showThemeMenu}
              aria-label="Cambiar tema"
            >
              <ThemeIcon className="h-4 w-4" strokeWidth={2} />
            </button>

            {showThemeMenu && (
              <div
                role="menu"
                className="absolute right-0 z-50 mt-1.5 w-44 overflow-hidden rounded-lg border border-line bg-surface shadow-overlay animate-scale-in"
              >
                {THEMES.map(({ value, label, Icon }) => (
                  <button
                    key={value}
                    role="menuitemradio"
                    aria-checked={theme === value}
                    onClick={() => {
                      setTheme(value);
                      setShowThemeMenu(false);
                    }}
                    className={cn(
                      "flex w-full items-center gap-2.5 px-3 py-2 text-[13px] transition-colors duration-200 ease-editorial hover:bg-surface-2",
                      theme === value ? "text-ink" : "text-muted"
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" strokeWidth={2} />
                    {label}
                    {theme === value && <Check className="ml-auto h-3.5 w-3.5" strokeWidth={2.5} />}
                  </button>
                ))}
              </div>
            )}
          </div>

          <Button
            onClick={logout}
            variant="secondary"
            size="sm"
            className="hidden md:inline-flex"
            icon={<LogOut className="h-3.5 w-3.5" strokeWidth={2} />}
          >
            Salir
          </Button>

          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="rounded-md p-2 text-muted transition-colors duration-200 ease-editorial hover:bg-surface-2 hover:text-ink md:hidden"
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? "Cerrar menú" : "Abrir menú"}
          >
            {mobileOpen ? <X className="h-4 w-4" strokeWidth={2} /> : <Menu className="h-4 w-4" strokeWidth={2} />}
          </button>
        </div>
      </nav>

      {mobileOpen && (
        <div className="space-y-0.5 border-t border-line bg-canvas px-4 pb-4 pt-2 md:hidden">
          {links.map((link) => (
            <NavLink key={link.to} to={link.to} className={mobileNavLinkClass}>
              {link.label}
            </NavLink>
          ))}
          <div className="pt-2">
            <Button
              onClick={logout}
              variant="secondary"
              fullWidth
              icon={<LogOut className="h-3.5 w-3.5" strokeWidth={2} />}
            >
              Salir
            </Button>
          </div>
        </div>
      )}
    </header>
  );
}
