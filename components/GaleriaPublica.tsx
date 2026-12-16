"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { checkout } from "@/app/actions/checkout";
import { FotoAmpliada } from "@/components/FotoAmpliada";
import { IconeCarrinho } from "@/components/IconeCarrinho";
import { ImagemMiniatura } from "@/components/ImagemMiniatura";
import { Modal } from "@/components/Modal";
import { useCarrinho } from "@/lib/carrinho";
import type { FotoPublica, PaginaDeFotos } from "@/lib/fotos-publicas";

type GaleriaPublicaProps = {
  eventoId: string;
  paginaInicial: PaginaDeFotos;
  precoUnitario: number;
  slug: string;
};

const IDS_POR_BUSCA = 48;
const ALT = "Foto do evento com marca d’água Vitrini";

const currencyFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

async function buscarPagina(slug: string, filtro: Record<string, string>) {
  const resposta = await fetch(
    `/evento/${encodeURIComponent(slug)}/fotos?${new URLSearchParams(filtro)}`,
  );
  if (!resposta.ok) {
    throw new Error("Não foi possível carregar as fotos.");
  }
  return (await resposta.json()) as PaginaDeFotos;
}

export function GaleriaPublica({
  eventoId,
  paginaInicial,
  precoUnitario,
  slug,
}: GaleriaPublicaProps) {
  const { ids: carrinho, alternar, remover } = useCarrinho(slug);
  const [fotos, setFotos] = useState(paginaInicial.fotos);
  const [cursor, setCursor] = useState(paginaInicial.proximoCursor);
  const [isLoading, setIsLoading] = useState(false);
  const [falhouCarregar, setFalhouCarregar] = useState(false);
  const [abertaId, setAbertaId] = useState<string | null>(null);
  // Fotos do carrinho que ainda não apareceram na rolagem.
  const [fotosExtras, setFotosExtras] = useState<FotoPublica[]>([]);
  const [carrinhoAberto, setCarrinhoAberto] = useState(false);
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fimDaListaRef = useRef<HTMLDivElement>(null);
  const carregandoRef = useRef(false);

  const carregarMais = useCallback(async () => {
    if (!cursor || carregandoRef.current) {
      return;
    }

    carregandoRef.current = true;
    setIsLoading(true);
    setFalhouCarregar(false);
    try {
      const pagina = await buscarPagina(slug, { cursor });
      setFotos((atuais) => [...atuais, ...pagina.fotos]);
      setCursor(pagina.proximoCursor);
    } catch {
      setFalhouCarregar(true);
    } finally {
      carregandoRef.current = false;
      setIsLoading(false);
    }
  }, [cursor, slug]);

  useEffect(() => {
    const fim = fimDaListaRef.current;
    if (!fim || !cursor || falhouCarregar) {
      return;
    }

    const observador = new IntersectionObserver(
      ([entrada]) => {
        if (entrada.isIntersecting) {
          void carregarMais();
        }
      },
      { rootMargin: "800px" },
    );
    observador.observe(fim);
    return () => observador.disconnect();
  }, [carregarMais, cursor, falhouCarregar]);

  const indiceAberta = fotos.findIndex(({ id }) => id === abertaId);
  const aberta = fotos[indiceAberta];

  function abrir(indice: number) {
    setAbertaId(fotos[indice].id);
    if (indice >= fotos.length - 5) {
      void carregarMais();
    }
  }

  async function abrirCarrinho() {
    setCarrinhoAberto(true);
    const conhecidas = new Set([...fotos, ...fotosExtras].map(({ id }) => id));
    const faltantes = carrinho.filter((id) => !conhecidas.has(id));
    if (faltantes.length === 0) {
      return;
    }

    try {
      const lotes: string[][] = [];
      for (let i = 0; i < faltantes.length; i += IDS_POR_BUSCA) {
        lotes.push(faltantes.slice(i, i + IDS_POR_BUSCA));
      }
      const paginas = await Promise.all(
        lotes.map((lote) => buscarPagina(slug, { ids: lote.join(",") })),
      );
      const encontradas = paginas.flatMap((pagina) => pagina.fotos);
      setFotosExtras((atuais) => [...atuais, ...encontradas]);

      const idsEncontrados = new Set(encontradas.map(({ id }) => id));
      const sumiram = faltantes.filter((id) => !idsEncontrados.has(id));
      if (sumiram.length > 0) {
        remover(sumiram);
        setError(
          "Algumas fotos saíram do ar e foram retiradas do carrinho. Confira o total.",
        );
      }
    } catch {
      setError("Não foi possível carregar todas as fotos do carrinho.");
    }
  }

  async function handleCheckout() {
    if (carrinho.length === 0 || isCheckingOut) {
      return;
    }

    setIsCheckingOut(true);
    setError(null);

    try {
      const result = await checkout(eventoId, carrinho);
      if (!result.success) {
        if (result.indisponiveis) {
          remover(result.indisponiveis);
        }
        setError(result.error);
        return;
      }

      window.location.href = result.url;
    } catch {
      setError("Não foi possível iniciar o pagamento. Tente novamente.");
    } finally {
      setIsCheckingOut(false);
    }
  }

  function alternarFoto(id: string) {
    setError(null);
    alternar(id);
  }

  const fotosPorId = new Map(
    [...fotos, ...fotosExtras].map((foto) => [foto.id, foto]),
  );
  const total = currencyFormatter.format(carrinho.length * precoUnitario);
  const contagem = `${carrinho.length} ${carrinho.length === 1 ? "foto" : "fotos"}`;

  const botaoComprar = (
    <button
      className="inline-flex h-11 flex-1 items-center justify-center rounded-md bg-black px-6 text-sm font-medium text-white transition-colors hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-60 sm:flex-none"
      disabled={isCheckingOut || carrinho.length === 0}
      onClick={handleCheckout}
      type="button"
    >
      {isCheckingOut ? "Preparando pagamento..." : "Comprar Fotos"}
    </button>
  );
  const avisoDeErro = error && (
    <p className="text-sm text-red-700" role="alert">
      {error}
    </p>
  );

  return (
    <>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4">
        {fotos.map((foto, indice) => {
          const noCarrinho = carrinho.includes(foto.id);

          return (
            <li
              className={`relative overflow-hidden rounded-md border-2 bg-white transition-colors ${
                noCarrinho
                  ? "border-gray-900"
                  : "border-gray-200 hover:border-gray-400"
              }`}
              key={foto.id}
            >
              <button
                aria-label={`Ampliar foto ${indice + 1}`}
                className="block w-full cursor-zoom-in"
                onClick={() => abrir(indice)}
                type="button"
              >
                <ImagemMiniatura alt={ALT} foto={foto} />
              </button>
              <button
                aria-label={
                  noCarrinho ? "Remover do carrinho" : "Adicionar ao carrinho"
                }
                aria-pressed={noCarrinho}
                className={`absolute bottom-2 right-2 flex h-11 w-11 items-center justify-center rounded-md shadow-sm transition-colors ${
                  noCarrinho
                    ? "bg-gray-900 text-white"
                    : "bg-white/90 text-gray-900 hover:bg-white"
                }`}
                onClick={() => alternarFoto(foto.id)}
                type="button"
              >
                <IconeCarrinho noCarrinho={noCarrinho} />
              </button>
            </li>
          );
        })}
      </ul>

      <div className="py-8 text-center text-sm text-gray-500" ref={fimDaListaRef}>
        {isLoading && "Carregando mais fotos..."}
        {falhouCarregar && (
          <button
            className="underline underline-offset-2 hover:text-gray-900"
            onClick={() => void carregarMais()}
            type="button"
          >
            Não foi possível carregar mais fotos. Tentar novamente
          </button>
        )}
      </div>

      {aberta && (
        <FotoAmpliada
          foto={aberta}
          noCarrinho={carrinho.includes(aberta.id)}
          onAlternar={() => alternarFoto(aberta.id)}
          onAnterior={
            indiceAberta > 0 ? () => abrir(indiceAberta - 1) : undefined
          }
          onClose={() => setAbertaId(null)}
          onProxima={
            indiceAberta < fotos.length - 1
              ? () => abrir(indiceAberta + 1)
              : undefined
          }
          preco={currencyFormatter.format(precoUnitario)}
        />
      )}

      {carrinhoAberto && (
        <Modal
          className="m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-2xl rounded-md bg-white p-0 text-gray-900 backdrop:bg-black/60"
          onClose={() => setCarrinhoAberto(false)}
          titulo="Carrinho"
        >
          <div className="flex items-center justify-between border-b border-gray-200 px-5 py-3">
            <h2 className="text-lg font-medium">Carrinho</h2>
            <button
              aria-label="Fechar carrinho"
              className="flex h-11 w-11 items-center justify-center rounded-md text-3xl leading-none transition-colors hover:bg-gray-100"
              onClick={() => setCarrinhoAberto(false)}
              type="button"
            >
              ×
            </button>
          </div>
          {carrinho.length === 0 ? (
            <p className="px-5 py-12 text-center text-sm text-gray-500">
              Seu carrinho está vazio.
            </p>
          ) : (
            <ul className="grid grid-cols-3 gap-3 p-5 sm:grid-cols-4">
              {carrinho.map((id) => {
                const foto = fotosPorId.get(id);
                return (
                  <li key={id}>
                    {foto ? (
                      <ImagemMiniatura alt={ALT} foto={foto} />
                    ) : (
                      <div className="aspect-square animate-pulse bg-gray-100" />
                    )}
                    <button
                      className="h-10 w-full text-xs text-gray-600 underline underline-offset-2 hover:text-gray-900"
                      onClick={() => alternarFoto(id)}
                      type="button"
                    >
                      Remover
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="sticky bottom-0 border-t border-gray-200 bg-white px-5 py-4">
            {avisoDeErro}
            <div className="mt-1 flex items-center justify-between gap-4">
              <p className="text-sm">
                {contagem} · <strong className="font-medium">{total}</strong>
              </p>
              {botaoComprar}
            </div>
          </div>
        </Modal>
      )}

      {(carrinho.length > 0 || error) && (
        <aside className="fixed inset-x-0 bottom-0 z-40 border-t border-gray-200 bg-white/95 px-4 py-4 shadow-[0_-4px_24px_rgba(0,0,0,0.06)] backdrop-blur sm:px-8">
          <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-gray-900">
                {contagem} no carrinho
              </p>
              <p className="mt-1 text-sm text-gray-500">Total: {total}</p>
              {avisoDeErro}
            </div>
            <div className="flex gap-3">
              <button
                className="inline-flex h-11 flex-1 items-center justify-center rounded-md border border-gray-300 px-6 text-sm font-medium text-gray-900 transition-colors hover:bg-gray-100 sm:flex-none"
                onClick={() => void abrirCarrinho()}
                type="button"
              >
                Ver carrinho
              </button>
              {botaoComprar}
            </div>
          </div>
        </aside>
      )}
    </>
  );
}
