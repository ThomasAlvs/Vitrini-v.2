"use client";

import { ChangeEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  gerarUrlsPresignadas,
  registrarFotosEnviadas,
} from "@/app/actions/upload-s3";
import {
  arquivoAceito,
  enviarEmLotes,
  TIPOS_ACEITOS,
} from "@/lib/upload-lotes";

type UploadFotosProps = {
  eventoId: string;
};

type Pendencias = { arquivos: File[]; keys: string[] };

const SEM_PENDENCIAS: Pendencias = { arquivos: [], keys: [] };

function formatarDuracao(segundos: number) {
  const total = Math.max(1, Math.round(segundos));
  const minutos = Math.floor(total / 60);
  return minutos === 0 ? `${total} s` : `${minutos} min ${total % 60} s`;
}

async function enviarAoS3(url: string, arquivo: File) {
  const response = await fetch(url, {
    method: "PUT",
    headers: { "Content-Type": arquivo.type },
    body: arquivo,
  });

  if (!response.ok) {
    throw new Error(
      `O armazenamento recusou "${arquivo.name}" (${response.status}).`,
    );
  }
}

export function UploadFotos({ eventoId }: UploadFotosProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const isUploadingRef = useRef(false);
  const router = useRouter();
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState("");
  const [avisos, setAvisos] = useState<string[]>([]);
  const [pendencias, setPendencias] = useState<Pendencias>(SEM_PENDENCIAS);
  const totalPendente = pendencias.arquivos.length + pendencias.keys.length;

  useEffect(() => {
    if (!isUploading) {
      return;
    }

    const avisarAntesDeSair = (event: BeforeUnloadEvent) =>
      event.preventDefault();
    window.addEventListener("beforeunload", avisarAntesDeSair);
    return () => window.removeEventListener("beforeunload", avisarAntesDeSair);
  }, [isUploading]);

  async function enviar({ arquivos, keys }: Pendencias, recusados: number) {
    if (isUploadingRef.current) {
      return;
    }

    const novosAvisos: string[] = [];
    if (recusados > 0) {
      novosAvisos.push(
        `${recusados} arquivo(s) ignorado(s): use JPG, PNG ou WebP de até 50 MB.`,
      );
    }
    setAvisos(novosAvisos);

    if (arquivos.length + keys.length === 0) {
      return;
    }

    isUploadingRef.current = true;
    setIsUploading(true);
    setPendencias(SEM_PENDENCIAS);
    setProgress("Preparando o envio...");
    const inicio = Date.now();

    try {
      const resultado = await enviarEmLotes(arquivos, keys, {
        assinar: (lote) => gerarUrlsPresignadas(eventoId, lote),
        enviar: enviarAoS3,
        registrar: (lote) => registrarFotosEnviadas(eventoId, lote),
        aoProgredir: (concluidas, total) => {
          const decorrido = (Date.now() - inicio) / 1000;
          const restante = (decorrido / concluidas) * (total - concluidas);
          setProgress(
            concluidas < total
              ? `${concluidas} de ${total} · faltam ${formatarDuracao(restante)}`
              : "Finalizando...",
          );
        },
      });

      setPendencias({
        arquivos: resultado.arquivosPendentes,
        keys: resultado.keysPendentes,
      });

      const falhas =
        resultado.arquivosPendentes.length + resultado.keysPendentes.length;
      if (falhas > 0) {
        setAvisos([
          ...novosAvisos,
          `${resultado.registradas} foto(s) salva(s) e ${falhas} com falha. ${resultado.erro ?? ""}`,
        ]);
      } else {
        setAvisos([
          ...novosAvisos,
          `${resultado.registradas} foto(s) enviada(s) em ${formatarDuracao((Date.now() - inicio) / 1000)}. A marca d’água aparece em instantes.`,
        ]);
      }
    } finally {
      setProgress("");
      setIsUploading(false);
      isUploadingRef.current = false;
      router.refresh();
    }
  }

  function handleFilesSelected(event: ChangeEvent<HTMLInputElement>) {
    const selecionados = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (selecionados.length === 0) {
      return;
    }

    const aceitos = selecionados.filter(arquivoAceito);
    // Mantém na fila o que falhou antes, para nada se perder em silêncio.
    void enviar(
      {
        arquivos: [...pendencias.arquivos, ...aceitos],
        keys: pendencias.keys,
      },
      selecionados.length - aceitos.length,
    );
  }

  return (
    <div className="mt-5">
      <input
        accept={TIPOS_ACEITOS.join(",")}
        className="sr-only"
        multiple
        onChange={handleFilesSelected}
        ref={inputRef}
        type="file"
      />
      <div className="flex flex-wrap gap-3">
        <button
          className="inline-flex h-11 items-center justify-center rounded-md bg-black px-6 text-sm font-medium text-white transition-colors hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-60"
          disabled={isUploading}
          onClick={() => inputRef.current?.click()}
          type="button"
        >
          {isUploading ? progress : "Selecionar Fotos"}
        </button>
        {!isUploading && totalPendente > 0 && (
          <button
            className="inline-flex h-11 items-center justify-center rounded-md border border-gray-300 bg-transparent px-6 text-sm font-medium text-gray-900 transition-colors hover:bg-gray-100"
            onClick={() => void enviar(pendencias, 0)}
            type="button"
          >
            Tentar novamente ({totalPendente})
          </button>
        )}
      </div>
      {avisos.map((aviso) => (
        <p className="mt-3 text-sm text-gray-600" key={aviso} role="status">
          {aviso}
        </p>
      ))}
    </div>
  );
}
