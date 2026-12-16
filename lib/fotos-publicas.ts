import { prisma } from "@/lib/prisma";
import { assinarPreview, chaveDaMiniatura } from "@/lib/previews";

export const FOTOS_POR_PAGINA = 48;

export type FotoPublica = {
  id: string;
  miniaturaUrl: string;
  previewUrl: string;
};

export type PaginaDeFotos = {
  fotos: FotoPublica[];
  proximoCursor: string | null;
};

type Filtro = { cursor?: string | null; ids?: string[] };

function lerCursor(cursor: string) {
  const separador = cursor.indexOf("_");
  const criadoEm = new Date(Number(cursor.slice(0, separador)));
  const id = cursor.slice(separador + 1);
  return separador > 0 && id && !Number.isNaN(criadoEm.getTime())
    ? { criadoEm, id }
    : null;
}

/** Só devolve fotos prontas, não excluídas e de evento ATIVO. */
export async function buscarFotosPublicas(
  slug: string,
  { cursor, ids }: Filtro = {},
): Promise<PaginaDeFotos> {
  const posicao = cursor ? lerCursor(cursor) : null;
  const linhas = await prisma.foto.findMany({
    where: {
      evento: { slug, status: "ATIVO" },
      excluida_em: null,
      url_marca_dagua: { not: null },
      ...(ids && { id: { in: ids } }),
      ...(posicao && {
        OR: [
          { criado_em: { lt: posicao.criadoEm } },
          { criado_em: posicao.criadoEm, id: { lt: posicao.id } },
        ],
      }),
    },
    orderBy: [{ criado_em: "desc" }, { id: "desc" }],
    take: FOTOS_POR_PAGINA + 1,
    select: { id: true, url_marca_dagua: true, criado_em: true },
  });

  const pagina = linhas.slice(0, FOTOS_POR_PAGINA);
  const ultima = pagina.at(-1);
  const fotos = await Promise.all(
    pagina.map(async ({ id, url_marca_dagua }) => {
      const [miniaturaUrl, previewUrl] = await Promise.all([
        assinarPreview(chaveDaMiniatura(url_marca_dagua!)),
        assinarPreview(url_marca_dagua!),
      ]);
      return { id, miniaturaUrl, previewUrl };
    }),
  );

  return {
    fotos,
    proximoCursor:
      ultima && linhas.length > FOTOS_POR_PAGINA
        ? `${ultima.criado_em.getTime()}_${ultima.id}`
        : null,
  };
}
