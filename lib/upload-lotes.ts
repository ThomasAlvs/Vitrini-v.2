export const TIPOS_ACEITOS = ["image/jpeg", "image/png", "image/webp"];
export const TAMANHO_MAXIMO_BYTES = 50 * 1024 * 1024;
export const FOTOS_POR_LOTE = 20;

const ENVIOS_SIMULTANEOS = 6;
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
 * Assina, envia e registra um lote por vez. Assim os links não expiram na fila
 * e, se a aba fechar, só o lote em andamento se perde.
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
  for (const [indiceLote, lote] of lotes.entries()) {
    let uploads: { url: string; key: string }[];
    try {
      uploads = await tentar(async () => {
        const assinatura = await deps.assinar(
          lote.map(({ name, type, size }) => ({
            nome: name,
            tipo: type,
            tamanho: size,
          })),
        );
        if (!assinatura.success) {
          throw new Error(assinatura.error);
        }
        if (assinatura.uploads.length !== lote.length) {
          throw new Error("Não foi possível preparar o envio das fotos.");
        }
        return assinatura.uploads;
      });
    } catch (erro) {
      // Sem assinatura (sessão expirada, sem internet), os próximos também falhariam.
      resultado.arquivosPendentes.push(...lotes.slice(indiceLote).flat());
      resultado.erro ??= mensagemDe(erro);
      return resultado;
    }

    const keysEnviadas: string[] = [];
    let proximo = 0;
    const trabalhador = async () => {
      while (proximo < lote.length) {
        const indice = proximo++;
        try {
          await tentar(() => deps.enviar(uploads[indice].url, lote[indice]));
          keysEnviadas.push(uploads[indice].key);
        } catch (erro) {
          resultado.arquivosPendentes.push(lote[indice]);
          resultado.erro ??= mensagemDe(erro);
        }
        concluidas += 1;
        deps.aoProgredir(concluidas, total);
      }
    };
    await Promise.all(Array.from({ length: ENVIOS_SIMULTANEOS }, trabalhador));

    if (keysEnviadas.length > 0) {
      await registrarLote(keysEnviadas);
    }
  }

  return resultado;
}
