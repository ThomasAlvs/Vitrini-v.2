"use server";

import { PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { auth } from "@clerk/nextjs/server";
import { randomUUID } from "node:crypto";
import { inngest } from "@/lib/inngest/client";
import { ERRO_SEM_APROVACAO, podeVender } from "@/lib/acesso";
import { prisma } from "@/lib/prisma";
import {
  getS3BucketName,
  getS3Client,
  getS3ClientDualstack,
} from "@/lib/s3";
import { arquivoAceito, FOTOS_POR_LOTE } from "@/lib/upload-lotes";

const VALIDADE_LINK_SEGUNDOS = 15 * 60;

type ArquivoUpload = {
  nome: string;
  tipo: string;
  tamanho: number;
};

type UploadUrlsResult =
  | { success: true; uploads: { url: string; key: string }[] }
  | { success: false; error: string };

type RegistroFotosResult =
  | { success: true }
  | { success: false; error: string };

export async function gerarUrlsPresignadas(
  eventoId: string,
  arquivos: ArquivoUpload[],
): Promise<UploadUrlsResult> {
  const { userId } = await auth();
  if (!userId) {
    return { success: false, error: "Entre na sua conta para enviar fotos." };
  }

  if (
    typeof eventoId !== "string" ||
    !eventoId.trim() ||
    !Array.isArray(arquivos) ||
    arquivos.length === 0 ||
    arquivos.length > FOTOS_POR_LOTE ||
    arquivos.some(
      (arquivo) =>
        !arquivo ||
        typeof arquivo.nome !== "string" ||
        !arquivo.nome.trim() ||
        !Number.isSafeInteger(arquivo.tamanho) ||
        !arquivoAceito({ type: arquivo.tipo, size: arquivo.tamanho }),
    )
  ) {
    return {
      success: false,
      error: "Envie apenas fotos JPG, PNG ou WebP de até 50 MB.",
    };
  }

  if (!(await podeVender())) {
    return { success: false, error: ERRO_SEM_APROVACAO };
  }

  const participacao = await prisma.participacaoEvento.findFirst({
    where: { evento_id: eventoId, usuario_id: userId },
    select: { id: true },
  });

  if (!participacao) {
    return {
      success: false,
      error: "Você não tem permissão para enviar fotos a este evento.",
    };
  }

  const bucket = getS3BucketName();
  const enderecos = [getS3Client(), getS3ClientDualstack()];
  const uploads = await Promise.all(
    arquivos.map(async ({ nome, tipo, tamanho }, indice) => {
      const nomeSeguro = nome
        .split(/[\\/]/)
        .pop()!
        .normalize("NFKC")
        .replace(/[^a-zA-Z0-9._-]/g, "_")
        .slice(-120);

      const key = `${eventoId}/${userId}/${randomUUID()}-${nomeSeguro}`;
      // ContentLength entra na assinatura: o S3 recusa um arquivo de outro tamanho.
      const command = new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        ContentType: tipo,
        ContentLength: tamanho,
      });
      const url = await getSignedUrl(
        enderecos[indice % enderecos.length],
        command,
        { expiresIn: VALIDADE_LINK_SEGUNDOS },
      );

      return { url, key };
    }),
  );

  return { success: true, uploads };
}

/** Pode ser repetida com as mesmas chaves sem duplicar fotos. */
export async function registrarFotosEnviadas(
  eventoId: string,
  objectKeys: string[],
): Promise<RegistroFotosResult> {
  const { userId } = await auth();
  if (!userId) {
    return { success: false, error: "Entre na sua conta para salvar as fotos." };
  }

  const prefix = `${eventoId}/${userId}/`;
  if (
    typeof eventoId !== "string" ||
    !eventoId.trim() ||
    !Array.isArray(objectKeys) ||
    objectKeys.length === 0 ||
    objectKeys.length > FOTOS_POR_LOTE ||
    objectKeys.some(
      (key) =>
        typeof key !== "string" ||
        !key.startsWith(prefix) ||
        key.length <= prefix.length,
    )
  ) {
    return { success: false, error: "Os dados das fotos são inválidos." };
  }

  if (!(await podeVender())) {
    return { success: false, error: ERRO_SEM_APROVACAO };
  }

  const participacao = await prisma.participacaoEvento.findFirst({
    where: { evento_id: eventoId, usuario_id: userId },
    select: { id: true },
  });

  if (!participacao) {
    return {
      success: false,
      error: "Você não tem permissão para adicionar fotos a este evento.",
    };
  }

  await prisma.foto.createMany({
    data: objectKeys.map((key) => ({
      evento_id: eventoId,
      fotografo_id: userId,
      url_original: key,
    })),
    skipDuplicates: true,
  });

  // Numa repetição, reenvia à fila só o que ainda não foi processado.
  const fotos = await prisma.foto.findMany({
    where: { url_original: { in: objectKeys }, url_marca_dagua: null },
    select: { id: true, url_original: true },
  });

  if (fotos.length > 0) {
    await inngest.send(
      fotos.map((foto) => ({
        id: `foto-cadastrada-${foto.id}`,
        name: "foto/cadastrada",
        data: { fotoId: foto.id, key: foto.url_original },
      })),
    );
  }

  return { success: true };
}
