import { useCallback, useMemo, useSyncExternalStore } from "react";

const PREFIXO = "vitrini:carrinho:";
const ouvintes = new Set<() => void>();
// Usada quando o navegador bloqueia o localStorage (aba anônima, por exemplo).
const memoria = new Map<string, string>();

function ler(chave: string) {
  try {
    return localStorage.getItem(chave) ?? "[]";
  } catch {
    return memoria.get(chave) ?? "[]";
  }
}

function gravar(chave: string, ids: string[]) {
  const valor = JSON.stringify(ids);
  try {
    localStorage.setItem(chave, valor);
  } catch {
    memoria.set(chave, valor);
  }
  ouvintes.forEach((avisar) => avisar());
}

function assinar(avisar: () => void) {
  ouvintes.add(avisar);
  window.addEventListener("storage", avisar);
  return () => {
    ouvintes.delete(avisar);
    window.removeEventListener("storage", avisar);
  };
}

export function interpretarCarrinho(valor: string): string[] {
  try {
    const ids: unknown = JSON.parse(valor);
    return Array.isArray(ids)
      ? [...new Set(ids.filter((id): id is string => typeof id === "string"))]
      : [];
  } catch {
    return [];
  }
}

export function esvaziarCarrinho(slug: string) {
  gravar(PREFIXO + slug, []);
}

/** Carrinho do evento, guardado no aparelho do cliente. */
export function useCarrinho(slug: string) {
  const chave = PREFIXO + slug;
  const valor = useSyncExternalStore(
    assinar,
    () => ler(chave),
    () => "[]",
  );
  const ids = useMemo(() => interpretarCarrinho(valor), [valor]);

  const alternar = useCallback(
    (id: string) => {
      const atuais = interpretarCarrinho(ler(chave));
      gravar(
        chave,
        atuais.includes(id) ? atuais.filter((x) => x !== id) : [...atuais, id],
      );
    },
    [chave],
  );

  const remover = useCallback(
    (removidos: string[]) =>
      gravar(
        chave,
        interpretarCarrinho(ler(chave)).filter((id) => !removidos.includes(id)),
      ),
    [chave],
  );

  return { ids, alternar, remover };
}
