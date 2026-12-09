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

@Injectable()
export class AulaVirtualService {
  constructor(private readonly prisma: PrismaService) {}

  async crearTarea(dto: CrearTareaDto, usuarioId: string, rol: RolUsuario) {
    const grupo = await this.prisma.grupo.findUnique({
      where: { id: dto.grupoId },
      include: { periodo: true },
    });

    if (!grupo) {
      throw new NotFoundException('Grupo no encontrado');
    }

    if (rol === RolUsuario.MAESTRO && grupo.maestroId !== usuarioId) {
      throw new ForbiddenException(
        'Solo puedes crear tareas en los grupos que tienes asignados',
      );
    }

    const periodo = await this.prisma.periodoAcademico.findUnique({
      where: { id: dto.periodoId },
    });

    if (!periodo) {
      throw new NotFoundException('Periodo academico no encontrado');
    }

    const tareasExistentes = await this.prisma.tarea.findMany({
      where: {
        grupoId: dto.grupoId,
        periodoId: dto.periodoId,
      },
    });

    if (tareasExistentes.length >= 10) {
      throw new BadRequestException(
        'Cada periodo permite un maximo de 10 tareas o evaluaciones por grupo',
      );
    }

    const sumaPorcentajesActual = tareasExistentes.reduce(
      (acumulado, t) => acumulado + Number(t.porcentaje),
      0,
    );

    if (sumaPorcentajesActual + dto.porcentaje > 100) {
      throw new BadRequestException(
        `La suma de porcentajes del periodo no puede superar el 100% (actual: ${sumaPorcentajesActual}%)`,
      );
    }

    return this.prisma.tarea.create({
      data: {
        grupoId: dto.grupoId,
        periodoId: dto.periodoId,
        creadoPorId: usuarioId,
        titulo: dto.titulo,
        descripcion: dto.descripcion ?? null,
        categoria: dto.categoria,
        porcentaje: dto.porcentaje,
        fechaEntrega: new Date(dto.fechaEntrega),
      },
    });
  }

  async registrarEntrega(
    tareaId: string,
    estudianteId: string,
    dto: RegistrarEntregaDto,
  ) {
    if (!dto.urlEntrega && !dto.archivoUrl && !dto.comentario) {
      throw new BadRequestException(
        'Debes enviar un enlace (urlEntrega), archivo (archivoUrl) o comentario',
      );
    }

    const tarea = await this.prisma.tarea.findUnique({
      where: { id: tareaId },
      include: {
        grupo: {
          include: {
            matriculas: {
              where: {
                estudianteId,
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
          tareaId,
          estudianteId,
        },
      },
    });

    if (entregaPrevia) {
      return this.prisma.entrega.update({
        where: { id: entregaPrevia.id },
        data: {
          urlEntrega: dto.urlEntrega ?? entregaPrevia.urlEntrega,
          archivoUrl: dto.archivoUrl ?? entregaPrevia.archivoUrl,
          comentario: dto.comentario ?? entregaPrevia.comentario,
          fechaEntrega: new Date(),
        },
      });
    }

    return this.prisma.entrega.create({
      data: {
        tareaId,
        estudianteId,
        urlEntrega: dto.urlEntrega ?? null,
        archivoUrl: dto.archivoUrl ?? null,
        comentario: dto.comentario ?? null,
        nota: 0,
      },
    });
  }

  async calificarOEditarEntrega(
    entregaId: string,
    dto: CalificarEntregaDto,
    docenteId: string,
    rol: RolUsuario,
  ) {
    if (dto.nota < 0 || dto.nota > 5) {
      throw new BadRequestException('La calificacion debe estar entre 0.0 y 5.0');
    }

    const entrega = await this.prisma.entrega.findUnique({
      where: { id: entregaId },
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

    if (rol === RolUsuario.MAESTRO && entrega.tarea.grupo.maestroId !== docenteId) {
      throw new ForbiddenException(
        'No tienes permiso para calificar entregas de este grupo',
      );
    }

    const tieneEvidenciaEntrega = Boolean(
      entrega.urlEntrega || entrega.archivoUrl || entrega.comentario,
    );

    const notaFinal = tieneEvidenciaEntrega ? dto.nota : 0;

    const esEdicion = entrega.calificadoPorId !== null;

    return this.prisma.entrega.update({
      where: { id: entregaId },
      data: {
        nota: notaFinal,
        retroalimentacion: dto.retroalimentacion ?? entrega.retroalimentacion,
        motivoCambio:
          dto.motivoCambio ??
          (esEdicion ? 'Edicion de calificacion por docente' : null),
        calificadoPorId: entrega.calificadoPorId ?? docenteId,
        editadoPorId: esEdicion ? docenteId : null,
        eliminado: false,
        eliminadoPorId: null,
        fechaEliminacion: null,
      },
    });
  }

  async registrarCeroPorNoEntrega(
    tareaId: string,
    estudianteId: string,
    docenteId: string,
    rol: RolUsuario,
    motivo?: string,
  ) {
    const tarea = await this.prisma.tarea.findUnique({
      where: { id: tareaId },
      include: { grupo: true },
    });

    if (!tarea) {
      throw new NotFoundException('Tarea no encontrada');
    }

    if (rol === RolUsuario.MAESTRO && tarea.grupo.maestroId !== docenteId) {
      throw new ForbiddenException('No asignado a este grupo');
    }

    const existente = await this.prisma.entrega.findUnique({
      where: {
        tareaId_estudianteId: { tareaId, estudianteId },
      },
    });

    if (existente) {
      return this.prisma.entrega.update({
        where: { id: existente.id },
        data: {
          nota: 0,
          calificadoPorId: docenteId,
          editadoPorId: docenteId,
          motivoCambio: motivo ?? 'Calificacion 0.0 registrada por falta de entrega',
          eliminado: false,
        },
      });
    }

    return this.prisma.entrega.create({
      data: {
        tareaId,
        estudianteId,
        nota: 0,
        calificadoPorId: docenteId,
        motivoCambio: motivo ?? 'Sin entrega registrada por el estudiante',
      },
    });
  }

  async eliminarCalificacionSoft(
    entregaId: string,
    docenteId: string,
    rol: RolUsuario,
    motivoCambio?: string,
  ) {
    const entrega = await this.prisma.entrega.findUnique({
      where: { id: entregaId },
      include: {
        tarea: {
          include: { grupo: true },
        },
      },
    });

    if (!entrega) {
      throw new NotFoundException('Entrega no encontrada');
    }

    if (rol === RolUsuario.MAESTRO && entrega.tarea.grupo.maestroId !== docenteId) {
      throw new ForbiddenException('No asignado a este grupo');
    }

    if (entrega.eliminado) {
      throw new ConflictException('Esta calificacion ya fue eliminada');
    }

    return this.prisma.entrega.update({
      where: { id: entregaId },
      data: {
        eliminado: true,
        eliminadoPorId: docenteId,
        fechaEliminacion: new Date(),
        motivoCambio:
          motivoCambio ?? 'Calificacion eliminada mediante borrado logico',
      },
    });
  }

  async calcularDefinitivaAnual(estudianteId: string, anioEscolar: number) {
    const matriculas = await this.prisma.matricula.findMany({
      where: {
        estudianteId,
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
                    estudianteId,
                    eliminado: false,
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
        (acc, t) => acc + Number(t.porcentaje),
        0,
      );

      let acumuladoPonderado = 0;
      for (const tarea of tareas) {
        const entrega = tarea.entregas[0];
        const tieneEntrega = Boolean(
          entrega &&
            (entrega.urlEntrega || entrega.archivoUrl || entrega.comentario),
        );
        const nota = tieneEntrega ? Number(entrega.nota) : 0;
        acumuladoPonderado += nota * (Number(tarea.porcentaje) / 100);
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
              definitivasPorMateria.reduce((acc, m) => acc + m.definitivaAnual, 0) /
              definitivasPorMateria.length
            ).toFixed(2),
          )
        : 0;

    return {
      estudianteId,
      anioEscolar,
      promedioGeneralAnual,
      definitivasPorMateria,
      detallePorPeriodo: detalleMaterias,
    };
  }
}