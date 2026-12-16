import { currentUser } from "@clerk/nextjs/server";
import { cache } from "react";
import { prisma } from "@/lib/prisma";

export const ERRO_SEM_APROVACAO =
  "Sua conta de fotógrafo ainda não está aprovada para vender.";

/**
 * Conta logada, com o e-mail principal. `ehDono` exige e-mail verificado e
 * presente em ADMIN_EMAILS; sem essa variável, ninguém é dono.
 */
export const buscarConta = cache(async () => {
  const usuario = await currentUser();
  const principal = usuario?.primaryEmailAddress;
  if (!usuario || !principal) {
    return null;
  }

  const email = principal.emailAddress;
  const donos = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

  return {
    id: usuario.id,
    email,
    ehDono:
      principal.verification?.status === "verified" &&
      donos.includes(email.toLowerCase()),
  };
});

/** Só o dono da plataforma e fotógrafos aprovados criam, publicam e enviam. */
export async function podeVender() {
  const conta = await buscarConta();
  if (!conta) {
    return false;
  }
  if (conta.ehDono) {
    return true;
  }

  const fotografo = await prisma.fotografo.findUnique({
    where: { usuario_id: conta.id },
    select: { status: true },
  });
  return fotografo?.status === "APROVADO";
}
