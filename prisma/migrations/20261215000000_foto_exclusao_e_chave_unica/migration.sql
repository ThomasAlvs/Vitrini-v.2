-- AlterTable
ALTER TABLE "Foto" ADD COLUMN     "excluida_em" TIMESTAMP(3);

-- CreateIndex
CREATE UNIQUE INDEX "Foto_url_original_key" ON "Foto"("url_original");

