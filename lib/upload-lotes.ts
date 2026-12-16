export const TIPOS_ACEITOS = ["image/jpeg", "image/png", "image/webp"];
export const TAMANHO_MAXIMO_BYTES = 50 * 1024 * 1024;
export const FOTOS_POR_LOTE = 20;

// O navegador abre até 6 conexões por endereço, e os links do S3 usam dois.
export const ENVIOS_SIMULTANEOS = 12;
const TENTATIVAS = 3;

type Falha = { success: false; error: string };

export type DependenciasUpload = {
  assinar: (
    arquivos: { nome: string; tipo: string; tamanho: number }[],
  ) => Promise<{ success: true; uploads: { url: string; key: string }[] } | Falha>;
  enviar: (url: string, arquivo: File) => Promise<void>;
  registrar: (keys: string[]) => Promise<{ success: true } | Falha>;
  aoProgredir: (concluidas: number, total: number) => void;
  esperar?: (ms: number) => Promise<void>;
};

export type ResultadoUpload = {
  registradas: number;
  /** Não chegaram ao S3: precisam ser enviadas de novo. */
  arquivosPendentes: File[];
  /** Já estão no S3: basta registrar de novo, sem reenviar. */
  keysPendentes: string[];
  erro: string | null;
};

export function arquivoAceito(arquivo: { type: string; size: number }) {
  return (
    TIPOS_ACEITOS.includes(arquivo.type) &&
    arquivo.size > 0 &&
    arquivo.size <= TAMANHO_MAXIMO_BYTES
  );
}

type ItemDaFila = {
  arquivo: File;
  url: string;
  key: string;
  lote: { restantes: number; keysEnviadas: string[] };
};

function dividirEmLotes<T>(itens: T[]): T[][] {
  const lotes: T[][] = [];
  for (let i = 0; i < itens.length; i += FOTOS_POR_LOTE) {
    lotes.push(itens.slice(i, i + FOTOS_POR_LOTE));
  }
  return lotes;
}

function mensagemDe(erro: unknown) {
  return erro instanceof Error ? erro.message : "Erro inesperado no envio.";
}

/**
 * Envio contínuo: o próximo lote é assinado enquanto o atual ainda sobe, e cada
 * lote é registrado assim que termina, sem parar os demais. Os links não expiram
 * na fila e, se a aba fechar, só se perde o que ainda não foi registrado.
 */
export async function enviarEmLotes(
  arquivos: File[],
  keysJaEnviadas: string[],
  deps: DependenciasUpload,
): Promise<ResultadoUpload> {
  const esperar =
    deps.esperar ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  const total = arquivos.length + keysJaEnviadas.length;
  const resultado: ResultadoUpload = {
    registradas: 0,
    arquivosPendentes: [],
    keysPendentes: [],
    erro: null,
  };
  let concluidas = 0;

  async function tentar<T>(operacao: () => Promise<T>): Promise<T> {
    for (let tentativa = 1; ; tentativa += 1) {
      try {
        return await operacao();
      } catch (erro) {
        if (tentativa >= TENTATIVAS) {
          throw erro;
        }
        await esperar(1000 * 2 ** (tentativa - 1));
      }
    }
  }

  async function registrarLote(keys: string[]) {
    try {
      await tentar(async () => {
        const registro = await deps.registrar(keys);
        if (!registro.success) {
          throw new Error(registro.error);
        }
      });
      resultado.registradas += keys.length;
    } catch (erro) {
      resultado.keysPendentes.push(...keys);
      resultado.erro ??= mensagemDe(erro);
    }
  }

  for (const keys of dividirEmLotes(keysJaEnviadas)) {
    await registrarLote(keys);
    concluidas += keys.length;
    deps.aoProgredir(concluidas, total);
  }

  const lotes = dividirEmLotes(arquivos);
  const fila: ItemDaFila[] = [];
  const registros: Promise<void>[] = [];
  let assinando: Promise<void> | null = null;

  async function assinarProximoLote() {
    const arquivosDoLote = lotes.shift()!;
    try {
      const uploads = await tentar(async () => {
        const assinatura = await deps.assinar(
          arquivosDoLote.map(({ name, type, size }) => ({
            nome: name,
            tipo: type,
            tamanho: size,
          })),
        );
        if (!assinatura.success) {
          throw new Error(assinatura.error);
        }
        if (assinatura.uploads.length !== arquivosDoLote.length) {
          throw new Error("Não foi possível preparar o envio das fotos.");
        }
        return assinatura.uploads;
      });
      const lote = { restantes: arquivosDoLote.length, keysEnviadas: [] };
      fila.push(
        ...arquivosDoLote.map((arquivo, i) => ({ arquivo, lote, ...uploads[i] })),
      );
    } catch (erro) {
      // Sem assinatura (sessão expirada, sem internet), os próximos também falhariam.
      resultado.arquivosPendentes.push(
        ...arquivosDoLote,
        ...lotes.splice(0).flat(),
      );
      resultado.erro ??= mensagemDe(erro);
    }
  }

  async function pegarProximo(): Promise<ItemDaFila | undefined> {
    for (;;) {
      // Assina com antecedência, mas pouca, para o link não envelhecer na fila.
      if (!assinando && lotes.length > 0 && fila.length < ENVIOS_SIMULTANEOS) {
        assinando = assinarProximoLote().finally(() => {
          assinando = null;
        });
      }
      const item = fila.shift();
      if (item || !assinando) {
        return item;
      }
      await assinando;
    }
  }

  async function trabalhador() {
    for (;;) {
      const item = await pegarProximo();
      if (!item) {
        return;
      }

      const { arquivo, key, lote, url } = item;
      try {
        await tentar(() => deps.enviar(url, arquivo));
        lote.keysEnviadas.push(key);
      } catch (erro) {
        resultado.arquivosPendentes.push(arquivo);
        resultado.erro ??= mensagemDe(erro);
      }
      concluidas += 1;
      deps.aoProgredir(concluidas, total);

      lote.restantes -= 1;
      if (lote.restantes === 0 && lote.keysEnviadas.length > 0) {
        registros.push(registrarLote(lote.keysEnviadas));
      }
    }
  }

  await Promise.all(Array.from({ length: ENVIOS_SIMULTANEOS }, trabalhador));
  await Promise.all(registros);

  return resultado;
}
