"use client";

import { useState } from "react";
import { renderSVG } from "uqr";

type LinkEventoProps = {
  nome: string;
  slug: string;
  url: string;
};

const ESTILO_ACAO =
  "inline-flex h-11 items-center justify-center rounded-md border border-gray-300 px-5 text-sm font-medium text-gray-900 transition-colors hover:bg-gray-100";

export function LinkEvento({ nome, slug, url }: LinkEventoProps) {
  const [aviso, setAviso] = useState("");
  const qrCode = `data:image/svg+xml;utf8,${encodeURIComponent(renderSVG(url, { border: 2 }))}`;
  const mensagem = `As fotos de ${nome} já estão no ar! Encontre as suas: ${url}`;

  async function copiar() {
    try {
      await navigator.clipboard.writeText(url);
      setAviso("Link copiado!");
    } catch {
      setAviso("Não foi possível copiar. Selecione o link e copie.");
    }
  }

  return (
    <section
      aria-label="Link do evento"
      className="mt-8 flex flex-col gap-6 rounded-md border border-gray-200 bg-white p-5 sm:flex-row sm:items-center"
    >
      <div className="min-w-0 flex-1">
        <h2 className="text-sm font-medium">Evento no ar. Compartilhe o link:</h2>
        <p className="mt-2 select-all break-all text-sm text-gray-600">{url}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button
            className="inline-flex h-11 items-center justify-center rounded-md bg-black px-5 text-sm font-medium text-white transition-colors hover:bg-gray-800"
            onClick={() => void copiar()}
            type="button"
          >
            Copiar link
          </button>
          <a
            className={ESTILO_ACAO}
            href={`https://wa.me/?text=${encodeURIComponent(mensagem)}`}
            rel="noreferrer"
            target="_blank"
          >
            Enviar no WhatsApp
          </a>
          <a
            className={ESTILO_ACAO}
            href={`/evento/${slug}`}
            rel="noreferrer"
            target="_blank"
          >
            Ver página
          </a>
        </div>
        <p aria-live="polite" className="mt-2 min-h-5 text-sm text-gray-600">
          {aviso}
        </p>
      </div>
      <div className="text-center">
        <img alt={`QR code de ${nome}`} className="mx-auto h-36 w-36" src={qrCode} />
        <a
          className="mt-2 inline-block text-sm text-gray-600 underline underline-offset-2 hover:text-gray-900"
          download={`qrcode-${slug}.svg`}
          href={qrCode}
        >
          Baixar QR code
        </a>
      </div>
    </section>
  );
}
