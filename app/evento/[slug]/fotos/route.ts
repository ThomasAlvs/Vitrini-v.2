import { buscarFotosPublicas, FOTOS_POR_PAGINA } from "@/lib/fotos-publicas";

/** `?cursor=` traz a próxima página; `?ids=a,b` traz as fotos do carrinho. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const busca = new URL(request.url).searchParams;
  const ids = busca.get("ids")?.split(",").filter(Boolean);

  if (ids && ids.length > FOTOS_POR_PAGINA) {
    return Response.json({ error: "Fotos demais na busca." }, { status: 400 });
  }

  return Response.json(
    await buscarFotosPublicas(slug, { cursor: busca.get("cursor"), ids }),
  );
}
