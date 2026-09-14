import { Users, ShoppingCart } from "lucide-react";
import PageHeader from "@/shared/components/ui/PageHeader";
import NavCard from "@/shared/components/ui/NavCard";

const modules = [
  {
    title: "Clientes",
    description: "Alta, edición y estado de los clientes registrados.",
    link: "/ventas/clientes",
    Icon: Users,
  },
  {
    title: "Historial de ventas",
    description: "Consulta, filtros, arqueo de caja y reimpresión de facturas.",
    link: "/ventas/historial",
    Icon: ShoppingCart,
  },
];

export default function VentasIndex() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Módulo"
        title="Ventas"
        description="Gestión de clientes e historial de ventas."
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
