import { Outlet } from "react-router-dom";
import { Suspense } from "react";
import Navbar from "@/shared/components/Navbar";
import Loading from "@/shared/components/Loading";
import ThemeInitializer from "@/shared/components/ThemeInitializer";

export default function App() {
  return (
    <>
      <ThemeInitializer />
      <div className="min-h-dvh bg-canvas text-ink">
        {/* Punto de luz cálido fijo: da profundidad sin ensuciar el scroll */}
        <div className="ambient-warm pointer-events-none fixed inset-0 -z-10" aria-hidden="true" />
        <Navbar />
        <main className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8">
          <Suspense fallback={<Loading />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </>
  );
}
