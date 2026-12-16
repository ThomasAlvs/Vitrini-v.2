"use server";

import { revalidatePath } from "next/cache";
import { StatusFotografo } from "@/app/generated/prisma/enums";
import { buscarConta } from "@/lib/acesso";
import {
  validarCadastro,
  type CadastroFotografo,
} from "@/lib/cadastro-fotografo";
import { prisma } from "@/lib/prisma";

type Resultado = { success: true } | { success: false; error: string };

export async function solicitarAprovacao(
  entrada: CadastroFotografo,
): Promise<Resultado> {
  const conta = await buscarConta();
  if (!conta) {
    return { success: false, error: "Entre na sua conta para continuar." };
  }

  const cadastro = validarCadastro(entrada);
  if (!cadastro.success) {
    return cadastro;
  }

  const { id, email } = conta;
  await prisma.usuario.upsert({
    where: { id },
    create: { id, email, nome: cadastro.dados.nome },
    update: { email },
  });

  // Um pedido já existente não muda: nem recusado nem suspenso se reabre sozinho.
  await prisma.fotografo.createMany({
    data: { usuario_id: id, ...cadastro.dados },
    skipDuplicates: true,
  });

  revalidatePath("/painel");
  return { success: true };
}

export async function avaliarFotografo(
  usuarioId: string,
  status: StatusFotografo,
): Promise<Resultado> {
  const conta = await buscarConta();
  if (!conta?.ehDono) {
    return { success: false, error: "Você não tem permissão para isso." };
  }

  if (
    typeof usuarioId !== "string" ||
    (status !== StatusFotografo.APROVADO &&
      status !== StatusFotografo.RECUSADO &&
      status !== StatusFotografo.SUSPENSO)
  ) {
    return { success: false, error: "Os dados enviados são inválidos." };
  }

  const atualizados = await prisma.$transaction(async (transaction) => {
    const { count } = await transaction.fotografo.updateMany({
      where: { usuario_id: usuarioId },
      data: { status, avaliado_em: new Date() },
    });

    // Quem perde a aprovação sai do ar na hora, com todos os seus eventos.
    if (count > 0 && status !== StatusFotografo.APROVADO) {
      await transaction.evento.updateMany({
        where: {
          status: "ATIVO",
          participacoes_evento: {
            some: { usuario_id: usuarioId, papel: "ADMIN" },
          },
        },
        data: { status: "RASCUNHO" },
      });
    }

    return count;
  });

  if (atualizados === 0) {
    return { success: false, error: "Fotógrafo não encontrado." };
  }

  revalidatePath("/painel/fotografos");
  return { success: true };
}
