import { redirect } from "next/navigation";
import { Suspense } from "react";
import { FormularioEvento } from "@/components/FormularioEvento";
import { podeVender } from "@/lib/acesso";

async function NovoEventoConteudo() {
  if (!(await podeVender())) {
    redirect("/painel");
  }

  return <FormularioEvento />;
}

export default function NovoEventoPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#FAFAFA] px-6 py-16 text-sm text-gray-500 sm:px-10">
          Carregando...
        </main>
      }
    >
      <NovoEventoConteudo />
    </Suspense>
  );
}
