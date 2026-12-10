/*
  Warnings:

  - The values [MATRICULA_ANUAL,MENSUALIDAD] on the enum `ConceptoObligacion` will be removed. If these variants are still used in the database, this will fail.
  - You are about to drop the column `maxCreditos` on the `periodos_academicos` table. All the data in the column will be lost.

*/
-- CreateEnum
CREATE TYPE "TipoSemestre" AS ENUM ('SEMESTRE_A', 'SEMESTRE_B');

-- AlterEnum
BEGIN;
CREATE TYPE "ConceptoObligacion_new" AS ENUM ('MATRICULA', 'CUOTA_MENSUAL', 'OTRO');
ALTER TABLE "obligaciones_financieras" ALTER COLUMN "concepto" TYPE "ConceptoObligacion_new" USING ("concepto"::text::"ConceptoObligacion_new");
ALTER TYPE "ConceptoObligacion" RENAME TO "ConceptoObligacion_old";
ALTER TYPE "ConceptoObligacion_new" RENAME TO "ConceptoObligacion";
DROP TYPE "public"."ConceptoObligacion_old";
COMMIT;

-- AlterTable
ALTER TABLE "materias" ADD COLUMN     "costo_por_credito" DECIMAL(12,2) NOT NULL DEFAULT 100000,
ALTER COLUMN "matricula_anual" SET DEFAULT 500000,
ALTER COLUMN "mensualidad_grado" SET DEFAULT 0;

-- AlterTable
ALTER TABLE "obligaciones_financieras" ADD COLUMN     "numero_cuota" INTEGER,
ADD COLUMN     "tipo_semestre" "TipoSemestre";

-- AlterTable
ALTER TABLE "perfiles_estudiante" ADD COLUMN     "certificado_notas" TEXT,
ADD COLUMN     "comprobante_direccion" TEXT,
ADD COLUMN     "copia_documento_id" TEXT;

-- AlterTable
ALTER TABLE "periodos_academicos" DROP COLUMN "maxCreditos",
ADD COLUMN     "max_creditos" INTEGER NOT NULL DEFAULT 20,
ADD COLUMN     "tipo_semestre" "TipoSemestre" NOT NULL DEFAULT 'SEMESTRE_A';
