import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EstadoMatricula, RolUsuario } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CrearTareaDto } from './dto/crear-tarea.dto';
import { RegistrarEntregaDto } from './dto/registrar-entrega.dto';
import { CalificarEntregaDto } from './dto/calificar-entrega.dto';
import { ActualizarTareaDto } from './dto/actualizar-tarea.dto';

@Injectable()
export class AulaVirtualService {
  constructor(private readonly prisma: PrismaService) {}

  private extraerNotaDeRetroalimentacion(
    retroalimentacion?: string | null,
    tieneEvidenciaEntrega?: boolean,
  ): number {
    if (!retroalimentacion) {
      return tieneEvidenciaEntrega ? 0 : 0;
    }

    if (/nota\s*0\.0\s*por\s*falta\s*de\s*entrega/i.test(retroalimentacion)) {
      return 0;
    }

    const match = retroalimentacion.match(/Nota:\s*(\d+(?:\.\d+)?)/i);
    if (match) {
      const parsed = Number(match[1]);
      if (!Number.isNaN(parsed) && parsed >= 0 && parsed <= 5) {
        return parsed;
      }
    }

    return 0;
  }

  async crearTarea(
    dto: CrearTareaDto,
    usuarioId: number,
    rol: RolUsuario,
  ) {
    const grupoId = Number(dto.grupoId);
    const docenteId = Number(usuarioId);
    const periodoObjetivoId =
      dto.periodoId !== undefined ? Number(dto.periodoId) : undefined;

    const grupo = await this.prisma.grupo.findUnique({
      where: { id: grupoId },
      include: { periodo: true },
    });

    if (!grupo) {
      throw new NotFoundException('Grupo no encontrado');
    }

    if (rol === RolUsuario.MAESTRO && grupo.maestroId !== docenteId) {
      throw new ForbiddenException(
        'Solo puedes crear tareas en los grupos que tienes asignados',
      );
    }

    const tareasExistentes = await this.prisma.tarea.findMany({
      where: {
        grupoId,
        ...(periodoObjetivoId !== undefined
          ? { grupo: { periodoId: periodoObjetivoId } }
          : {}),
      },
    });

    if (tareasExistentes.length >= 10) {
      throw new BadRequestException(
        'Cada periodo permite un maximo de 10 tareas o evaluaciones por grupo',
      );
    }

    const sumaPorcentajesActual = tareasExistentes.reduce(
      (acumulado, t) => acumulado + Number(t.porcentajePeso),
      0,
    );

    if (sumaPorcentajesActual + dto.porcentaje > 100) {
      throw new BadRequestException(
        `La suma de porcentajes del periodo no puede superar el 100% (actual: ${sumaPorcentajesActual}%)`,
      );
    }

    return this.prisma.tarea.create({
      data: {
        grupoId,
        titulo: dto.titulo,
        instrucciones: dto.descripcion ?? '',
        categoria: dto.categoria,
        porcentajePeso: dto.porcentaje,
        fechaEntrega: new Date(dto.fechaEntrega),
      },
    });
  }

  async registrarEntrega(
    tareaId: number,
    estudianteId: number,
    dto: RegistrarEntregaDto,
  ) {
    const idTarea = Number(tareaId);
    const idEstudiante = Number(estudianteId);

    if (!dto.urlEntrega && !dto.archivoUrl && !dto.comentario) {
      throw new BadRequestException(
        'Debes enviar un enlace (urlEntrega), archivo (archivoUrl) o comentario',
      );
    }

    const tarea = await this.prisma.tarea.findUnique({
      where: { id: idTarea },
      include: {
        grupo: {
          include: {
            matriculas: {
              where: {
                estudianteId: idEstudiante,
                estado: EstadoMatricula.INSCRITO,
              },
            },
          },
        },
      },
    });

    if (!tarea) {
      throw new NotFoundException('Tarea no encontrada');
    }

    if (tarea.grupo.matriculas.length === 0) {
      throw new ForbiddenException(
        'No estas inscrito en el grupo de esta tarea',
      );
    }

    const entregaPrevia = await this.prisma.entrega.findUnique({
      where: {
        tareaId_estudianteId: {
          tareaId: idTarea,
          estudianteId: idEstudiante,
        },
      },
    });

    if (entregaPrevia) {
      return this.prisma.entrega.update({
        where: { id: entregaPrevia.id },
        data: {
          urlEnlace: dto.urlEntrega ?? entregaPrevia.urlEnlace,
          urlArchivo: dto.archivoUrl ?? entregaPrevia.urlArchivo,
          contenidoTexto: dto.comentario ?? entregaPrevia.contenidoTexto,
          activo: true,
          eliminadoEn: null,
        },
      });
    }

    return this.prisma.entrega.create({
      data: {
        tareaId: idTarea,
        estudianteId: idEstudiante,
        urlEnlace: dto.urlEntrega ?? null,
        urlArchivo: dto.archivoUrl ?? null,
        contenidoTexto: dto.comentario ?? null,
      },
    });
  }

  async calificarOEditarEntrega(
    entregaId: number,
    dto: CalificarEntregaDto,
    docenteId: number,
    rol: RolUsuario,
  ) {
    const idEntrega = Number(entregaId);
    const idDocente = Number(docenteId);

    if (dto.nota < 0 || dto.nota > 5) {
      throw new BadRequestException('La calificacion debe estar entre 0.0 y 5.0');
    }

    const entrega = await this.prisma.entrega.findUnique({
      where: { id: idEntrega },
      include: {
        tarea: {
          include: {
            grupo: true,
          },
        },
      },
    });

    if (!entrega) {
      throw new NotFoundException('Entrega no encontrada');
    }

    if (
      rol === RolUsuario.MAESTRO &&
      entrega.tarea.grupo.maestroId !== idDocente
    ) {
      throw new ForbiddenException(
        'No tienes permiso para calificar entregas de este grupo',
      );
    }

    const tieneEvidenciaEntrega = Boolean(
      entrega.urlEnlace || entrega.urlArchivo || entrega.contenidoTexto,
    );

    const notaFinal = tieneEvidenciaEntrega ? dto.nota : 0;

    return this.prisma.entrega.update({
      where: { id: idEntrega },
      data: {
        retroalimentacion:
          dto.retroalimentacion ??
          `Nota: ${notaFinal.toFixed(1)}${
            dto.motivoCambio ? ` | Motivo: ${dto.motivoCambio}` : ''
          } (Docente: ${idDocente})`,
        activo: true,
        eliminadoEn: null,
      },
    });
  }

  async registrarCeroPorNoEntrega(
    tareaId: number,
    estudianteId: number,
    docenteId: number,
    rol: RolUsuario,
    motivo?: string,
  ) {
    const idTarea = Number(tareaId);
    const idEstudiante = Number(estudianteId);
    const idDocente = Number(docenteId);

    const tarea = await this.prisma.tarea.findUnique({
      where: { id: idTarea },
      include: { grupo: true },
    });

    if (!tarea) {
      throw new NotFoundException('Tarea no encontrada');
    }

    if (rol === RolUsuario.MAESTRO && tarea.grupo.maestroId !== idDocente) {
      throw new ForbiddenException('No asignado a este grupo');
    }

    const existente = await this.prisma.entrega.findUnique({
      where: {
        tareaId_estudianteId: {
          tareaId: idTarea,
          estudianteId: idEstudiante,
        },
      },
    });

    const detalle =
      motivo ?? `Nota 0.0 por falta de entrega (Registrado por: ${idDocente})`;

    if (existente) {
      return this.prisma.entrega.update({
        where: { id: existente.id },
        data: {
          retroalimentacion: detalle,
          activo: true,
          eliminadoEn: null,
        },
      });
    }

    return this.prisma.entrega.create({
      data: {
        tareaId: idTarea,
        estudianteId: idEstudiante,
        retroalimentacion: detalle,
      },
    });
  }

  async eliminarCalificacionSoft(
    entregaId: number,
    docenteId: number,
    rol: RolUsuario,
    motivoCambio?: string,
  ) {
    const idEntrega = Number(entregaId);
    const idDocente = Number(docenteId);

    const entrega = await this.prisma.entrega.findUnique({
      where: { id: idEntrega },
      include: {
        tarea: {
          include: { grupo: true },
        },
      },
    });

    if (!entrega) {
      throw new NotFoundException('Entrega no encontrada');
    }

    if (
      rol === RolUsuario.MAESTRO &&
      entrega.tarea.grupo.maestroId !== idDocente
    ) {
      throw new ForbiddenException('No asignado a este grupo');
    }

    if (!entrega.activo || entrega.eliminadoEn) {
      throw new ConflictException('Esta calificacion ya fue eliminada');
    }

    return this.prisma.entrega.update({
      where: { id: idEntrega },
      data: {
        activo: false,
        eliminadoEn: new Date(),
        retroalimentacion:
          motivoCambio ??
          `Eliminada por borrado logico (Usuario: ${idDocente})`,
      },
    });
  }

  async calcularDefinitivaAnual(estudianteId: number, anioEscolar: number) {
    const idEstudiante = Number(estudianteId);

    const matriculas = await this.prisma.matricula.findMany({
      where: {
        estudianteId: idEstudiante,
        estado: EstadoMatricula.INSCRITO,
        grupo: {
          periodo: {
            anioEscolar,
          },
        },
      },
      include: {
        grupo: {
          include: {
            materia: true,
            periodo: true,
            tareas: {
              include: {
                entregas: {
                  where: {
                    estudianteId: idEstudiante,
                    activo: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    const detalleMaterias = matriculas.map((mat) => {
      const tareas = mat.grupo.tareas;
      const totalPorcentaje = tareas.reduce(
        (acc, t) => acc + Number(t.porcentajePeso),
        0,
      );

      let acumuladoPonderado = 0;
      for (const tarea of tareas) {
        const entrega = tarea.entregas[0];
        const tieneEvidencia = Boolean(
          entrega &&
            (entrega.urlEnlace || entrega.urlArchivo || entrega.contenidoTexto),
        );
        const nota = entrega
          ? this.extraerNotaDeRetroalimentacion(
              entrega.retroalimentacion,
              tieneEvidencia,
            )
          : 0;
        acumuladoPonderado += nota * (Number(tarea.porcentajePeso) / 100);
      }

      const notaPeriodo =
        totalPorcentaje > 0
          ? Number(((acumuladoPonderado * 100) / totalPorcentaje).toFixed(2))
          : 0;

      return {
        materia: mat.grupo.materia.nombre,
        codigoMateria: mat.grupo.materia.codigo,
        periodo: mat.grupo.periodo.nombre,
        numeroPeriodo: mat.grupo.periodo.numeroPeriodo,
        cantidadTareas: tareas.length,
        cumpleMinimo4Tareas: tareas.length >= 4,
        notaPeriodo,
      };
    });

    const porMateria = new Map<
      string,
      { codigoMateria: string; materia: string; notas: number[] }
    >();

    for (const item of detalleMaterias) {
      const actual = porMateria.get(item.codigoMateria) ?? {
        codigoMateria: item.codigoMateria,
        materia: item.materia,
        notas: [],
      };
      actual.notas.push(item.notaPeriodo);
      porMateria.set(item.codigoMateria, actual);
    }

    const definitivasPorMateria = Array.from(porMateria.values()).map((m) => {
      const suma = m.notas.reduce((a, b) => a + b, 0);
      const definitiva =
        m.notas.length > 0 ? Number((suma / m.notas.length).toFixed(2)) : 0;
      return {
        codigoMateria: m.codigoMateria,
        materia: m.materia,
        periodosEvaluados: m.notas.length,
        definitivaAnual: definitiva,
      };
    });

    const promedioGeneralAnual =
      definitivasPorMateria.length > 0
        ? Number(
            (
              definitivasPorMateria.reduce(
                (acc, m) => acc + m.definitivaAnual,
                0,
              ) / definitivasPorMateria.length
            ).toFixed(2),
          )
        : 0;

    return {
      estudianteId: idEstudiante,
      anioEscolar,
      promedioGeneralAnual,
      definitivasPorMateria,
      detallePorPeriodo: detalleMaterias,
    };
  }

  async actualizarTarea(id: number, dto: ActualizarTareaDto) {
    const tareaId = Number(id);
    const existe = await this.prisma.tarea.findUnique({
      where: { id: tareaId },
    });

    if (!existe) {
      throw new NotFoundException('Tarea no encontrada');
    }

    return this.prisma.tarea.update({
      where: { id: tareaId },
      data: {
        ...(dto.titulo !== undefined && { titulo: dto.titulo }),
        ...(dto.descripcion !== undefined && { descripcion: dto.descripcion }),
        ...(dto.porcentaje !== undefined && { porcentaje: dto.porcentaje }),
        ...(dto.categoria !== undefined && { categoria: dto.categoria }),
        ...(dto.fechaEntrega !== undefined && {
          fechaEntrega: new Date(dto.fechaEntrega),
        }),
      },
    });
  }

  async consultarDefinitivaSemestral(
    estudianteId: number,
    anioEscolar: number,
    numeroPeriodo?: number,
    semestre?: string,
  ) {
    const idEstudiante = Number(estudianteId);
    const anio = Number(anioEscolar);

    const estudiante = await this.prisma.usuario.findUnique({
      where: { id: idEstudiante },
    });

    if (!estudiante) {
      throw new NotFoundException('Estudiante no encontrado');
    }

    const filtroPeriodo: Record<string, unknown> = {
      anioEscolar: anio,
    };

    if (numeroPeriodo !== undefined) {
      filtroPeriodo.numeroPeriodo = Number(numeroPeriodo);
    }

    if (semestre) {
      filtroPeriodo.semestre = semestre;
    }

    const entregas = await this.prisma.entrega.findMany({
  where: {
    estudianteId: idEstudiante,
    tarea: {
      grupo: {
        periodo: filtroPeriodo,
      },
    },
  },
  include: {
    tarea: {
      include: {
        grupo: {
          include: {
            materia: true,
            periodo: true,
          },
        },
      },
    },
  },
});

    const porMateria = new Map<
      number,
      {
        materiaId: number;
        codigo: string;
        nombre: string;
        creditos: number;
        periodo: {
          id: number;
          anioEscolar: number;
          numeroPeriodo: number;
        };
        sumaPonderada: number;
        sumaPesos: number;
        cantidadTareas: number;
      }
    >();

for (const ent of entregas) {
      if (!ent.activo || ent.eliminadoEn) {
        continue;
      }

      const grupo = ent.tarea.grupo;
      const materia = grupo.materia;
      const periodo = grupo.periodo;
      const peso = Number(ent.tarea.porcentajePeso ?? 0);

      const tieneEvidencia = Boolean(
        ent.urlEnlace || ent.urlArchivo || ent.contenidoTexto,
      );
      const notaDesdeTexto = this.extraerNotaDeRetroalimentacion(
        ent.retroalimentacion,
        tieneEvidencia,
      );
      const notaColumna = Number(ent.calificacion ?? 0);
      const nota = notaColumna > 0 ? notaColumna : notaDesdeTexto;

      if (!porMateria.has(materia.id)) {
        porMateria.set(materia.id, {
          materiaId: materia.id,
          codigo: materia.codigo,
          nombre: materia.nombre,
          creditos: materia.creditos,
          periodo: {
            id: periodo.id,
            anioEscolar: periodo.anioEscolar,
            numeroPeriodo: periodo.numeroPeriodo,
          },
          sumaPonderada: 0,
          sumaPesos: 0,
          cantidadTareas: 0,
        });
      }

      const item = porMateria.get(materia.id)!;
      item.sumaPonderada += nota * peso;
      item.sumaPesos += peso;
      item.cantidadTareas += 1;
    }

    const materias = Array.from(porMateria.values()).map((m) => {
      const definitivaMateria =
        m.sumaPesos > 0
          ? Number((m.sumaPonderada / m.sumaPesos).toFixed(2))
          : 0;

      return {
        materiaId: m.materiaId,
        codigo: m.codigo,
        nombre: m.nombre,
        creditos: m.creditos,
        periodo: m.periodo,
        cantidadTareas: m.cantidadTareas,
        sumaPesos: m.sumaPesos,
        definitivaMateria,
      };
    });

    const totalCreditos = materias.reduce((acc, m) => acc + m.creditos, 0);
    const promedioSemestral =
      totalCreditos > 0
        ? Number(
            (
              materias.reduce(
                (acc, m) => acc + m.definitivaMateria * m.creditos,
                0,
              ) / totalCreditos
            ).toFixed(2),
          )
        : 0;

    return {
      estudianteId: idEstudiante,
      anioEscolar: anio,
      numeroPeriodo: numeroPeriodo ?? null,
      semestre: semestre ?? null,
      promedioSemestral,
      materias,
    };
  }

  async consultarTareasEstudianteConRetroalimentacion(estudianteId: number) {
    const idEstudiante = Number(estudianteId);

    const estudiante = await this.prisma.usuario.findUnique({
      where: { id: idEstudiante },
      select: {
        id: true,
        nombreCompleto: true,
        correo: true,
      },
    });

    if (!estudiante) {
      throw new NotFoundException('Estudiante no encontrado');
    }

    const matriculas = await this.prisma.matricula.findMany({
      where: {
        estudianteId: idEstudiante,
        estado: EstadoMatricula.INSCRITO,
      },
      include: {
        grupo: {
          include: {
            materia: true,
            periodo: true,
            tareas: {
              orderBy: {
                fechaEntrega: 'asc',
              },
              include: {
                entregas: {
                  where: {
                    estudianteId: idEstudiante,
                  },
                },
              },
            },
          },
        },
      },
    });

    const tareas = matriculas.flatMap((matricula) =>
      matricula.grupo.tareas.map((tarea) => {
        const entrega = tarea.entregas[0] ?? null;
        const activa = Boolean(entrega && entrega.activo && !entrega.eliminadoEn);
        const tieneEvidencia = Boolean(
          entrega &&
            (entrega.urlEnlace || entrega.urlArchivo || entrega.contenidoTexto),
        );

        const calificacionCalculada =
          entrega && activa
            ? Number(entrega.calificacion) > 0
              ? Number(entrega.calificacion)
              : this.extraerNotaDeRetroalimentacion(
                  entrega.retroalimentacion,
                  tieneEvidencia,
                )
            : null;

        return {
          tareaId: tarea.id,
          titulo: tarea.titulo,
          instrucciones: tarea.instrucciones,
          categoria: tarea.categoria,
          porcentajePeso: Number(tarea.porcentajePeso),
          fechaEntrega: tarea.fechaEntrega,
          materia: {
            id: matricula.grupo.materia.id,
            codigo: matricula.grupo.materia.codigo,
            nombre: matricula.grupo.materia.nombre,
          },
          grupo: {
            id: matricula.grupo.id,
            codigoGrupo: matricula.grupo.codigoGrupo,
          },
          periodo: {
            id: matricula.grupo.periodo.id,
            nombre: matricula.grupo.periodo.nombre,
            anioEscolar: matricula.grupo.periodo.anioEscolar,
            numeroPeriodo: matricula.grupo.periodo.numeroPeriodo,
          },
          entrega: entrega
            ? {
                entregaId: entrega.id,
                activa,
                entregadoEn: entrega.entregadoEn,
                contenidoTexto: entrega.contenidoTexto,
                urlEnlace: entrega.urlEnlace,
                urlArchivo: entrega.urlArchivo,
                calificacion: calificacionCalculada,
                retroalimentacion: activa ? entrega.retroalimentacion : null,
                eliminada: !activa,
              }
            : null,
          estado: !entrega
            ? 'SIN_ENTREGAR'
            : !activa
              ? 'CALIFICACION_ELIMINADA'
              : 'ENTREGADA',
        };
      }),
    );

    return {
      estudiante,
      totalTareas: tareas.length,
      tareas,
    };
  }
}