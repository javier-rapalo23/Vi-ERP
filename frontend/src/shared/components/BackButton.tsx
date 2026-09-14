import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

interface BackButtonProps {
  to?: string;
  label?: string;
}

export default function BackButton({ to, label = "Volver" }: BackButtonProps) {
  const navigate = useNavigate();

  return (
    <button
      type="button"
      onClick={() => (to ? navigate(to) : navigate(-1))}
      className="group -ml-1 mb-4 inline-flex items-center gap-1.5 rounded-sm px-1 py-0.5 text-[13px] text-muted transition-colors duration-200 ease-editorial hover:text-ink"
    >
      <ArrowLeft
        className="h-3.5 w-3.5 transition-transform duration-200 ease-editorial group-hover:-translate-x-0.5"
        strokeWidth={2}
      />
      {label}
    </button>
  );
}
