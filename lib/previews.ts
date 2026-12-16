import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getS3BucketName, getS3Client } from "@/lib/s3";

const JANELA_SEGUNDOS = 6 * 60 * 60;

/** A miniatura fica ao lado da prévia grande, com o mesmo nome e sufixo "-mini". */
export function chaveDaMiniatura(chavePreview: string) {
  return chavePreview.replace(/\.webp$/, "-mini.webp");
}

/**
 * Assina sempre com o início da janela de 6 h. Assim a URL se repete entre
 * visitas e o navegador usa o cache, em vez de baixar a foto de novo do S3.
 */
export function assinarPreview(chave: string) {
  const janela = JANELA_SEGUNDOS * 1000;
  return getSignedUrl(
    getS3Client(),
    new GetObjectCommand({
      Bucket: getS3BucketName(),
      Key: chave,
      ResponseCacheControl: `private, max-age=${JANELA_SEGUNDOS}`,
    }),
    {
      expiresIn: 2 * JANELA_SEGUNDOS,
      signingDate: new Date(Math.floor(Date.now() / janela) * janela),
    },
  );
}
