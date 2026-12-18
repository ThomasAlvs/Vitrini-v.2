"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { avaliarFotografo } from "@/app/actions/fotografos";
import { StatusFotografo } from "@/app/generated/prisma/enums";

type Fotografo = {
  id: string;
  nome: string;
  email: string;
  whatsapp: string;
  portfolio: string | null;
  status: StatusFotografo;
  criado_em: Date;
};

type Acao = { rotulo: string; status: StatusFotografo; confirmar?: string };

const ROTULOS: Record<StatusFotografo, string> = {
  PENDENTE: "Para avaliar",
  APROVADO: "Aprovado",
  RECUSADO: "Recusado",
  SUSPENSO: "Suspenso",
};

const APROVAR: Acao = { rotulo: "Aprovar", status: StatusFotografo.APROVADO };

const ACOES: Record<StatusFotografo, Acao[]> = {
  PENDENTE: [
    APROVAR,
    { rotulo: "Recusar", status: StatusFotografo.RECUSADO },
  ],
  APROVADO: [
    {
      rotulo: "Suspender",
      status: StatusFotografo.SUSPENSO,
      confirmar: "Todos os eventos deste fotógrafo sairão do ar. Continuar?",
    },
  ],
  RECUSADO: [APROVAR],
  SUSPENSO: [{ ...APROVAR, rotulo: "Reativar" }],
};

const dateFormatter = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
});

export function ListaFotografos({ fotografos }: { fotografos: Fotografo[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function avaliar(id: string, { confirmar, status }: Acao) {
    if (confirmar && !window.confirm(confirmar)) {
      return;
    }

    setError(null);
    startTransition(async () => {
      try {
        const result = await avaliarFotografo(id, status);
        if (!result.success) {
          setError(result.error);
          return;
        }
        router.refresh();
      } catch {
        setError("Não foi possível salvar. Tente novamente.");
      }
    });
  }

  if (fotografos.length === 0) {
    return (
      <p className="mt-12 text-sm text-gray-500">
        Nenhum fotógrafo se cadastrou ainda.
      </p>
    );
  }

  return (
    <>
      {error && (
        <p className="mt-6 text-sm text-red-700" role="alert">
          {error}
        </p>
      )}
      <ul className="mt-8 divide-y divide-gray-200 rounded-md border border-gray-200 bg-white">
        {fotografos.map((fotografo) => (
          <li
            className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
            key={fotografo.id}
          >
            <div className="min-w-0 text-sm">
              <p className="flex flex-wrap items-center gap-3 font-medium">
                {fotografo.nome}
                <span className="rounded-sm bg-gray-100 px-2.5 py-1 text-xs text-gray-600">
                  {ROTULOS[fotografo.status]}
                </span>
              </p>
              <p className="mt-2 break-all text-gray-600">{fotografo.email}</p>
              <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-gray-600">
                <a
                  className="underline underline-offset-2 hover:text-gray-900"
                  href={`https://wa.me/55${fotografo.whatsapp}`}
                  rel="noreferrer"
                  target="_blank"
                >
                  WhatsApp {fotografo.whatsapp}
                </a>
                {fotografo.portfolio && (
                  <a
                    className="break-all underline underline-offset-2 hover:text-gray-900"
                    href={fotografo.portfolio}
                    rel="noreferrer"
                    target="_blank"
                  >
                    Portfólio
                  </a>
                )}
                <span>Cadastro em {dateFormatter.format(fotografo.criado_em)}</span>
              </p>
            </div>
            <div className="flex gap-3">
              {ACOES[fotografo.status].map((acao) => (
                <button
                  className={`inline-flex h-11 items-center justify-center rounded-md px-5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                    acao.status === StatusFotografo.APROVADO
                      ? "bg-black text-white hover:bg-gray-800"
                      : "border border-gray-300 text-gray-900 hover:bg-gray-100"
                  }`}
                  disabled={isPending}
                  key={acao.status}
                  onClick={() => avaliar(fotografo.id, acao)}
                  type="button"
                >
                  {acao.rotulo}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
