import { Users, Shield, KeyRound, Settings, FileBadge } from "lucide-react";
import PageHeader from "@/shared/components/ui/PageHeader";
import NavCard from "@/shared/components/ui/NavCard";

const modules = [
  {
    title: "Usuarios",
    description: "Altas, bajas y asignación de roles a las personas del sistema.",
    link: "/mantenimientos/usuarios",
    Icon: Users,
  },
  {
    title: "Roles",
    description: "Conjuntos de permisos que se asignan a los usuarios.",
    link: "/mantenimientos/roles",
    Icon: Shield,
  },
  {
    title: "Permisos",
    description: "Acciones concretas que un rol puede autorizar.",
    link: "/mantenimientos/permisos",
    Icon: KeyRound,
  },
  {
    title: "Configuración",
    description: "Datos del negocio, moneda, impuestos y facturación.",
    link: "/mantenimientos/configuracion",
    Icon: Settings,
  },
  {
    title: "CAI",
    description: "Autorizaciones de numeración del SAR para facturas, notas y boletas.",
    link: "/mantenimientos/cai",
    Icon: FileBadge,
  },
];

export default function MantenimientosIndex() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Módulo"
        title="Mantenimientos"
        description="Gestión de usuarios, permisos y configuraciones del sistema."
      />

      <div className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {modules.map((module) => (
          <NavCard
            key={module.link}
            to={module.link}
            title={module.title}
            description={module.description}
            icon={module.Icon}
          />
        ))}
      </div>
    </div>
  );
}
