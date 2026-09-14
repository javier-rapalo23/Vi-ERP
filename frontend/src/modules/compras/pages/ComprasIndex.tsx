import { ShoppingCart, Users } from "lucide-react";
import PageHeader from "@/shared/components/ui/PageHeader";
import NavCard from "@/shared/components/ui/NavCard";

const modules = [
  {
    title: "Proveedores",
    description: "Alta, edición y estado de los proveedores del negocio.",
    link: "/compras/proveedores",
    Icon: Users,
  },
  {
    title: "Compras",
    description: "Registro de compras y seguimiento de cuentas por pagar.",
    link: "/compras/lista",
    Icon: ShoppingCart,
  },
];

export default function ComprasIndex() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Módulo"
        title="Compras"
        description="Gestión de proveedores, compras y cuentas por pagar."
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
