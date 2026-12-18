import { UserButton } from "@clerk/nextjs";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ListaFotografos } from "@/components/ListaFotografos";
import { buscarConta } from "@/lib/acesso";
import { prisma } from "@/lib/prisma";

async function FotografosConteudo() {
  const conta = await buscarConta();
  if (!conta?.ehDono) {
    notFound();
  }

  const fotografos = await prisma.fotografo.findMany({
    // A ordem do enum põe PENDENTE primeiro.
    orderBy: [{ status: "asc" }, { criado_em: "desc" }],
    select: {
      usuario_id: true,
      nome: true,
      whatsapp: true,
      portfolio: true,
      status: true,
      criado_em: true,
      usuario: { select: { email: true } },
    },
  });

  return (
    <ListaFotografos
      fotografos={fotografos.map(({ usuario, usuario_id, ...dados }) => ({
        ...dados,
        id: usuario_id,
        email: usuario.email,
      }))}
    />
  );
}

export default function FotografosPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#FAFAFA] text-gray-900">
      <header className="border-b border-gray-200">
        <div className="mx-auto flex h-20 w-full max-w-7xl items-center justify-between px-6 sm:px-10">
          <Link
            className="text-xl font-semibold tracking-[0.18em]"
            href="/painel"
          >
            Vitrini
          </Link>
          <UserButton />
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-6 py-12 sm:px-10 sm:py-16">
        <Link
          className="text-sm text-gray-500 transition-colors hover:text-gray-900"
          href="/painel"
        >
          ← Meus Eventos
        </Link>
        <h1 className="mt-8 text-3xl font-medium tracking-tight sm:text-4xl">
          Fotógrafos
        </h1>
        <Suspense
          fallback={
            <p className="mt-12 text-sm text-gray-500">
              Carregando fotógrafos...
            </p>
          }
        >
          <FotografosConteudo />
        </Suspense>
      </main>
    </div>
  );
}
