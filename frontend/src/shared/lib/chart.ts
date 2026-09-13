import { useEffect, useState } from "react";

/** true cuando el documento está en modo oscuro. Reacciona al cambio de tema. */
export function useIsDark() {
  const [isDark, setIsDark] = useState(
    () => typeof document !== "undefined" && document.documentElement.classList.contains("dark")
  );

  useEffect(() => {
    const root = document.documentElement;
    const sync = () => setIsDark(root.classList.contains("dark"));
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  return isDark;
}

/**
 * Recharts necesita colores concretos, no variables CSS.
 * Esta paleta replica los tokens del sistema: una serie principal en tinta,
 * una secundaria apagada, y rejilla/ejes en gris estructural.
 */
export function useChartTheme() {
  const isDark = useIsDark();

  return {
    isDark,
    grid: isDark ? "#2F2F2D" : "#EAEAEA",
    axis: isDark ? "#9B9A97" : "#787774",
    // Serie 1: el acento verde desaturado. Serie 2: neutro cálido.
    series: isDark ? ["#A3C4A0", "#9B9A97"] : ["#346538", "#A8A69F"],
    tooltip: {
      contentStyle: {
        background: isDark ? "#20201F" : "#FFFFFF",
        border: `1px solid ${isDark ? "#2F2F2D" : "#EAEAEA"}`,
        borderRadius: 8,
        boxShadow: "0 4px 16px rgba(17,17,17,0.05)",
        fontSize: 12,
        padding: "8px 10px",
      },
      labelStyle: {
        color: isDark ? "#9B9A97" : "#787774",
        fontSize: 11,
        textTransform: "uppercase" as const,
        letterSpacing: "0.06em",
        marginBottom: 4,
      },
      itemStyle: { color: isDark ? "#F4F4F2" : "#111111", fontSize: 12 },
      cursor: { fill: isDark ? "rgba(244,244,242,0.04)" : "rgba(17,17,17,0.03)" },
    },
    axisProps: {
      tick: { fontSize: 11, fill: isDark ? "#9B9A97" : "#787774" },
      tickLine: false,
      axisLine: false,
    },
  };
}
