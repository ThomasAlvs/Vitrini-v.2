"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { solicitarAprovacao } from "@/app/actions/fotografos";

const CAMPOS = [
  {
    nome: "nome",
    rotulo: "Nome completo",
    autoComplete: "name",
    obrigatorio: true,
    tipo: "text",
  },
  {
    nome: "whatsapp",
    rotulo: "WhatsApp com DDD",
    autoComplete: "tel-national",
    obrigatorio: true,
    tipo: "tel",
  },
  {
    nome: "portfolio",
    rotulo: "Instagram ou portfólio (opcional)",
    autoComplete: "url",
    obrigatorio: false,
    tipo: "text",
  },
];

export function CadastroFotografo() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsLoading(true);
    setError(null);
    const dados = new FormData(event.currentTarget);

    try {
      const result = await solicitarAprovacao({
        nome: String(dados.get("nome") ?? ""),
        whatsapp: String(dados.get("whatsapp") ?? ""),
        portfolio: String(dados.get("portfolio") ?? ""),
      });
      if (!result.success) {
        setError(result.error);
        return;
      }

      router.refresh();
    } catch {
      setError("Não foi possível enviar o cadastro. Tente novamente.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="max-w-xl">
      <h1 className="text-3xl font-medium tracking-tight sm:text-4xl">
        Venda suas fotos na Vitrini
      </h1>
      <p className="mt-4 text-sm leading-6 text-gray-600">
        Conte quem você é. Analisamos cada cadastro antes de liberar a criação
        de eventos.
      </p>

      <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
        {CAMPOS.map(({ autoComplete, nome, obrigatorio, rotulo, tipo }) => (
          <div key={nome}>
            <label className="mb-2 block text-sm font-medium" htmlFor={nome}>
              {rotulo}
            </label>
            <input
              autoComplete={autoComplete}
              className="h-12 w-full rounded-md border border-gray-300 bg-transparent px-4 text-gray-900 outline-none transition focus:border-gray-900"
              id={nome}
              name={nome}
              required={obrigatorio}
              type={tipo}
            />
          </div>
        ))}

        {error && (
          <p className="text-sm text-red-700" role="alert">
            {error}
          </p>
        )}

        <button
          className="inline-flex h-12 w-full items-center justify-center rounded-md bg-black px-7 text-sm font-medium text-white transition-colors hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
          disabled={isLoading}
          type="submit"
        >
          {isLoading ? "Enviando..." : "Enviar para análise"}
        </button>
      </form>
    </div>
  );
}
