-- CreateEnum
CREATE TYPE "RolUsuario" AS ENUM ('RECTOR', 'COORDINADOR', 'MAESTRO', 'ESTUDIANTE');

-- CreateEnum
CREATE TYPE "EstadoOperativo" AS ENUM ('PENDIENTE_APROBACION', 'ACTIVO', 'SUSPENDIDO_MORA', 'INACTIVO');

-- CreateEnum
CREATE TYPE "CategoriaActividad" AS ENUM ('TAREA', 'EXAMEN', 'EXPOSICION', 'TALLER');

-- CreateEnum
CREATE TYPE "DiaSemana" AS ENUM ('LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES');

-- CreateEnum
CREATE TYPE "FranjaHoraria" AS ENUM ('BLOQUE_0730_0930', 'BLOQUE_1000_1200');

-- CreateEnum
CREATE TYPE "EstadoMatricula" AS ENUM ('INSCRITO', 'RETIRADO', 'ANULADO');

-- CreateEnum
CREATE TYPE "ConceptoObligacion" AS ENUM ('MATRICULA_ANUAL', 'MENSUALIDAD', 'OTRO');

-- CreateEnum
CREATE TYPE "EstadoObligacion" AS ENUM ('PENDIENTE', 'PAGADA', 'VENCIDA', 'ANULADA');

-- CreateEnum
CREATE TYPE "MetodoPago" AS ENUM ('ELECTRONICO', 'TARJETA', 'EFECTIVO');

-- CreateEnum
CREATE TYPE "EstadoValidacionPago" AS ENUM ('PENDIENTE', 'APROBADO', 'RECHAZADO');

-- CreateTable
CREATE TABLE "usuarios" (
    "id" TEXT NOT NULL,
    "correo" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "nombre_completo" TEXT NOT NULL,
    "telefono" TEXT NOT NULL,
    "direccion" TEXT NOT NULL,
    "rol" "RolUsuario" NOT NULL,
    "estado_operativo" "EstadoOperativo" NOT NULL DEFAULT 'PENDIENTE_APROBACION',
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "usuarios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "perfiles_estudiante" (
    "usuario_id" TEXT NOT NULL,
    "codigo_matricula" TEXT NOT NULL,
    "grado" TEXT NOT NULL,
    "matricula_completa" BOOLEAN NOT NULL DEFAULT false,
    "nombre_acudiente" TEXT NOT NULL,
    "telefono_acudiente" TEXT NOT NULL,

    CONSTRAINT "perfiles_estudiante_pkey" PRIMARY KEY ("usuario_id")
);

-- CreateTable
CREATE TABLE "perfiles_docente" (
    "usuario_id" TEXT NOT NULL,
    "especialidad" TEXT NOT NULL,
    "fecha_contratacion" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "perfiles_docente_pkey" PRIMARY KEY ("usuario_id")
);

-- CreateTable
CREATE TABLE "periodos_academicos" (
    "id" TEXT NOT NULL,
    "anio_escolar" INTEGER NOT NULL,
    "numero_periodo" INTEGER NOT NULL,
    "nombre" TEXT NOT NULL,
    "fecha_inicio" TIMESTAMP(3) NOT NULL,
    "fecha_fin" TIMESTAMP(3) NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "periodos_academicos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "materias" (
    "id" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "grado" TEXT NOT NULL,
    "matricula_anual" DECIMAL(12,2) NOT NULL,
    "mensualidad_grado" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "materias_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "grupos" (
    "id" TEXT NOT NULL,
    "periodo_id" TEXT NOT NULL,
    "materia_id" TEXT NOT NULL,
    "maestro_id" TEXT NOT NULL,
    "codigo_grupo" TEXT NOT NULL,
    "cupo_maximo" INTEGER NOT NULL DEFAULT 25,

    CONSTRAINT "grupos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bloques_horario" (
    "id" TEXT NOT NULL,
    "grupo_id" TEXT NOT NULL,
    "dia_semana" "DiaSemana" NOT NULL,
    "franja_horaria" "FranjaHoraria" NOT NULL,
    "hora_inicio" TEXT NOT NULL,
    "hora_fin" TEXT NOT NULL,

    CONSTRAINT "bloques_horario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "matriculas" (
    "id" TEXT NOT NULL,
    "estudiante_id" TEXT NOT NULL,
    "grupo_id" TEXT NOT NULL,
    "estado" "EstadoMatricula" NOT NULL DEFAULT 'INSCRITO',
    "inscrito_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "matriculas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "obligaciones_financieras" (
    "id" TEXT NOT NULL,
    "estudiante_id" TEXT NOT NULL,
    "anio_escolar" INTEGER NOT NULL,
    "mes_cobro" INTEGER,
    "concepto" "ConceptoObligacion" NOT NULL,
    "monto_base" DECIMAL(12,2) NOT NULL,
    "fecha_vencimiento" TIMESTAMP(3) NOT NULL,
    "estado" "EstadoObligacion" NOT NULL DEFAULT 'PENDIENTE',
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "obligaciones_financieras_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pagos" (
    "id" TEXT NOT NULL,
    "obligacion_id" TEXT NOT NULL,
    "monto_pagado" DECIMAL(12,2) NOT NULL,
    "metodo_pago" "MetodoPago" NOT NULL,
    "pago_verificado" BOOLEAN NOT NULL DEFAULT false,
    "estado_validacion" "EstadoValidacionPago" NOT NULL DEFAULT 'PENDIENTE',
    "referencia_externa" TEXT,
    "verificado_por_id" TEXT,
    "verificado_en" TIMESTAMP(3),
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pagos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tareas" (
    "id" TEXT NOT NULL,
    "grupo_id" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "instrucciones" TEXT NOT NULL,
    "categoria" "CategoriaActividad" NOT NULL,
    "porcentaje_peso" DECIMAL(5,2) NOT NULL,
    "fecha_entrega" TIMESTAMP(3) NOT NULL,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tareas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "entregas" (
    "id" TEXT NOT NULL,
    "tarea_id" TEXT NOT NULL,
    "estudiante_id" TEXT NOT NULL,
    "contenido_texto" TEXT,
    "url_enlace" TEXT,
    "url_archivo" TEXT,
    "calificacion" DECIMAL(3,1) NOT NULL DEFAULT 0.0,
    "retroalimentacion" TEXT,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "entregado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "nota_ingresada_por_id" TEXT,
    "nota_ingresada_en" TIMESTAMP(3),
    "nota_ajustada_por_id" TEXT,
    "nota_ajustada_en" TIMESTAMP(3),
    "eliminado_por_id" TEXT,
    "eliminado_en" TIMESTAMP(3),

    CONSTRAINT "entregas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "registros_auditoria" (
    "id" TEXT NOT NULL,
    "usuario_id" TEXT,
    "metodo_http" TEXT NOT NULL,
    "ruta" TEXT NOT NULL,
    "entidad" TEXT,
    "registro_id" TEXT,
    "detalle" TEXT,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "registros_auditoria_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_correo_key" ON "usuarios"("correo");

-- CreateIndex
CREATE UNIQUE INDEX "perfiles_estudiante_codigo_matricula_key" ON "perfiles_estudiante"("codigo_matricula");

-- CreateIndex
CREATE UNIQUE INDEX "periodos_academicos_anio_escolar_numero_periodo_key" ON "periodos_academicos"("anio_escolar", "numero_periodo");

-- CreateIndex
CREATE UNIQUE INDEX "materias_codigo_key" ON "materias"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "grupos_periodo_id_materia_id_codigo_grupo_key" ON "grupos"("periodo_id", "materia_id", "codigo_grupo");

-- CreateIndex
CREATE UNIQUE INDEX "bloques_horario_grupo_id_dia_semana_franja_horaria_key" ON "bloques_horario"("grupo_id", "dia_semana", "franja_horaria");

-- CreateIndex
CREATE UNIQUE INDEX "matriculas_estudiante_id_grupo_id_key" ON "matriculas"("estudiante_id", "grupo_id");

-- CreateIndex
CREATE UNIQUE INDEX "entregas_tarea_id_estudiante_id_key" ON "entregas"("tarea_id", "estudiante_id");

-- AddForeignKey
ALTER TABLE "perfiles_estudiante" ADD CONSTRAINT "perfiles_estudiante_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "perfiles_docente" ADD CONSTRAINT "perfiles_docente_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grupos" ADD CONSTRAINT "grupos_periodo_id_fkey" FOREIGN KEY ("periodo_id") REFERENCES "periodos_academicos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grupos" ADD CONSTRAINT "grupos_materia_id_fkey" FOREIGN KEY ("materia_id") REFERENCES "materias"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grupos" ADD CONSTRAINT "grupos_maestro_id_fkey" FOREIGN KEY ("maestro_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bloques_horario" ADD CONSTRAINT "bloques_horario_grupo_id_fkey" FOREIGN KEY ("grupo_id") REFERENCES "grupos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matriculas" ADD CONSTRAINT "matriculas_estudiante_id_fkey" FOREIGN KEY ("estudiante_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matriculas" ADD CONSTRAINT "matriculas_grupo_id_fkey" FOREIGN KEY ("grupo_id") REFERENCES "grupos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "obligaciones_financieras" ADD CONSTRAINT "obligaciones_financieras_estudiante_id_fkey" FOREIGN KEY ("estudiante_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pagos" ADD CONSTRAINT "pagos_obligacion_id_fkey" FOREIGN KEY ("obligacion_id") REFERENCES "obligaciones_financieras"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pagos" ADD CONSTRAINT "pagos_verificado_por_id_fkey" FOREIGN KEY ("verificado_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tareas" ADD CONSTRAINT "tareas_grupo_id_fkey" FOREIGN KEY ("grupo_id") REFERENCES "grupos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entregas" ADD CONSTRAINT "entregas_tarea_id_fkey" FOREIGN KEY ("tarea_id") REFERENCES "tareas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entregas" ADD CONSTRAINT "entregas_estudiante_id_fkey" FOREIGN KEY ("estudiante_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entregas" ADD CONSTRAINT "entregas_nota_ingresada_por_id_fkey" FOREIGN KEY ("nota_ingresada_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entregas" ADD CONSTRAINT "entregas_nota_ajustada_por_id_fkey" FOREIGN KEY ("nota_ajustada_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entregas" ADD CONSTRAINT "entregas_eliminado_por_id_fkey" FOREIGN KEY ("eliminado_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registros_auditoria" ADD CONSTRAINT "registros_auditoria_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;
