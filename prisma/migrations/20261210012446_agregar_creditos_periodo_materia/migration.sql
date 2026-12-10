-- AlterTable
ALTER TABLE "materias" ADD COLUMN     "creditos" INTEGER NOT NULL DEFAULT 3;

-- AlterTable
ALTER TABLE "periodos_academicos" ADD COLUMN     "maxCreditos" INTEGER NOT NULL DEFAULT 24;
