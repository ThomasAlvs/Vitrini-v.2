"use client";

import { useEffect, useRef } from "react";
import { IconeCarrinho } from "@/components/IconeCarrinho";
import { Modal } from "@/components/Modal";
import type { FotoPublica } from "@/lib/fotos-publicas";

const DESLIZE_MINIMO_PX = 50;

type FotoAmpliadaProps = {
  foto: FotoPublica;
  noCarrinho: boolean;
  onAlternar: () => void;
  onAnterior?: () => void;
  onClose: () => void;
  onProxima?: () => void;
  preco: string;
};

const ESTILO_SETA =
  "absolute top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-md bg-black/40 text-3xl leading-none text-white transition-colors hover:bg-black/70";

export function FotoAmpliada({
  foto,
  noCarrinho,
  onAlternar,
  onAnterior,
  onClose,
  onProxima,
  preco,
}: FotoAmpliadaProps) {
  const inicioDoToque = useRef<number | null>(null);

  useEffect(() => {
    const navegar = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft") onAnterior?.();
      if (event.key === "ArrowRight") onProxima?.();
    };
    window.addEventListener("keydown", navegar);
    return () => window.removeEventListener("keydown", navegar);
  }, [onAnterior, onProxima]);

  return (
    <Modal
      className="m-0 h-dvh max-h-none w-screen max-w-none bg-black text-white"
      onClose={onClose}
      titulo="Foto ampliada"
    >
      <div className="flex h-full flex-col">
        <div className="flex justify-end p-2">
          <button
            aria-label="Fechar"
            className="flex h-11 w-11 items-center justify-center rounded-md text-3xl leading-none transition-colors hover:bg-white/10"
            onClick={onClose}
            type="button"
          >
            ×
          </button>
        </div>

        <div
          className="relative min-h-0 flex-1"
          onTouchEnd={(event) => {
            const inicio = inicioDoToque.current;
            inicioDoToque.current = null;
            if (inicio === null) return;
            const distancia = event.changedTouches[0].clientX - inicio;
            if (distancia > DESLIZE_MINIMO_PX) onAnterior?.();
            if (distancia < -DESLIZE_MINIMO_PX) onProxima?.();
          }}
          onTouchStart={(event) => {
            // Com dois dedos é zoom, não troca de foto.
            inicioDoToque.current =
              event.touches.length === 1 ? event.touches[0].clientX : null;
          }}
        >
          <img
            alt="Foto do evento com marca d’água Vitrini"
            className="h-full w-full object-contain"
            key={foto.id}
            src={foto.previewUrl}
          />
          {onAnterior && (
            <button
              aria-label="Foto anterior"
              className={`${ESTILO_SETA} left-2`}
              onClick={onAnterior}
              type="button"
            >
              ‹
            </button>
          )}
          {onProxima && (
            <button
              aria-label="Próxima foto"
              className={`${ESTILO_SETA} right-2`}
              onClick={onProxima}
              type="button"
            >
              ›
            </button>
          )}
        </div>

        <div className="flex items-center justify-center gap-5 p-4">
          <span className="text-sm text-white/80">{preco}</span>
          <button
            className={`inline-flex h-12 items-center justify-center gap-2 rounded-md px-6 text-sm font-medium transition-colors ${
              noCarrinho
                ? "border border-white/50 text-white hover:bg-white/10"
                : "bg-white text-black hover:bg-gray-200"
            }`}
            onClick={onAlternar}
            type="button"
          >
            <IconeCarrinho noCarrinho={noCarrinho} />
            {noCarrinho ? "Remover do carrinho" : "Adicionar ao carrinho"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
