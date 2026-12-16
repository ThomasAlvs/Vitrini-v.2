"use server";

import { DeleteObjectCommand } from "@aws-sdk/client-s3";
import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { chaveDaMiniatura } from "@/lib/previews";
import { prisma } from "@/lib/prisma";
import { getS3BucketName, getS3Client } from "@/lib/s3";

type ExcluirFotoResult =
  | { success: true }
  | { success: false; error: string };

export async function excluirFoto(fotoId: string): Promise<ExcluirFotoResult> {
  const { userId } = await auth();
  if (!userId) {
    return { success: false, error: "Entre na sua conta para excluir fotos." };
  }

  if (typeof fotoId !== "string" || !fotoId.trim()) {
    return { success: false, error: "Foto inválida." };
  }

  // O ADMIN exclui qualquer foto do evento; os demais, apenas as próprias.
  const foto = await prisma.foto.findFirst({
    where: {
      id: fotoId,
      excluida_em: null,
      OR: [
        {
          evento: {
            participacoes_evento: {
              some: { usuario_id: userId, papel: "ADMIN" },
            },
          },
        },
        {
          fotografo_id: userId,
          evento: {
            participacoes_evento: { some: { usuario_id: userId } },
          },
        },
      ],
    },
    select: {
      id: true,
      url_original: true,
      url_marca_dagua: true,
      evento: { select: { slug: true } },
    },
  });

  if (!foto) {
    return {
      success: false,
      error: "Foto não encontrada ou você não tem permissão para excluí-la.",
    };
  }

  // O banco decide antes de o S3 ser tocado. Se a foto está em algum pedido,
  // mesmo pendente, ela só é ocultada: o cliente ainda precisa do original.
  const { count: removidas } = await prisma.foto.deleteMany({
    where: { id: foto.id, itens_pedido: { none: {} } },
  });

  if (removidas === 0) {
    await prisma.foto.updateMany({
      where: { id: foto.id, excluida_em: null },
      data: { excluida_em: new Date() },
    });
  } else {
    await apagarArquivos([
      foto.url_original,
      foto.url_marca_dagua,
      foto.url_marca_dagua && chaveDaMiniatura(foto.url_marca_dagua),
    ]);
  }

  revalidatePath(`/painel/eventos/${foto.evento.slug}`);

  return { success: true };
}

async function apagarArquivos(chaves: (string | null)[]) {
  const s3 = getS3Client();
  const Bucket = getS3BucketName();
  const resultados = await Promise.allSettled(
    chaves
      .filter((Key): Key is string => Boolean(Key))
      .map((Key) => s3.send(new DeleteObjectCommand({ Bucket, Key }))),
  );

  // A foto já saiu do banco: uma falha aqui só deixa um arquivo órfão no S3.
  for (const resultado of resultados) {
    if (resultado.status === "rejected") {
      console.error("Falha ao apagar arquivo do S3.", resultado.reason);
    }
  }
}
