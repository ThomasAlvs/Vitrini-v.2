-- CreateEnum
CREATE TYPE "StatusFotografo" AS ENUM ('PENDENTE', 'APROVADO', 'RECUSADO', 'SUSPENSO');

-- CreateTable
CREATE TABLE "Fotografo" (
    "usuario_id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "whatsapp" TEXT NOT NULL,
    "portfolio" TEXT,
    "status" "StatusFotografo" NOT NULL DEFAULT 'PENDENTE',
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "avaliado_em" TIMESTAMP(3),

    CONSTRAINT "Fotografo_pkey" PRIMARY KEY ("usuario_id")
);

-- AddForeignKey
ALTER TABLE "Fotografo" ADD CONSTRAINT "Fotografo_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

