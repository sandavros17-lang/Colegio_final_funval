import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  DiaSemana,
  EstadoMatricula,
  EstadoOperativo,
  FranjaHoraria,
  RolUsuario,
  TipoSemestre,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ActualizarFechasPeriodoDto } from './dto/actualizar-fechas-periodo.dto';
import { AsignarBloqueHorarioDto } from './dto/asignar-bloque-horario.dto';
import { CrearGrupoDto } from './dto/crear-grupo.dto';
import { CrearMateriaDto } from './dto/crear-materia.dto';
import { MatricularEstudianteDto } from './dto/matricular-estudiante.dto';
import { ActualizarMateriaDto } from './dto/actualizar-materia.dto';
import { ActualizarGrupoDto } from './dto/actualizar-grupo.dto';
import { ActualizarHorarioDto } from './dto/actualizar-horario.dto';
import { ActualizarMatriculaDto } from './dto/actualizar-matricula.dto';

const MAX_CREDITOS_SEMESTRE = 20;
const MAX_ESTUDIANTES_POR_GRUPO = 25;
const VALOR_CREDITO_COP = 100000;

@Injectable()
export class AcademicoService {
  constructor(private readonly prisma: PrismaService) {}

  private resolverFranjaHoraria(franjaHoraria: FranjaHoraria): {
    horaInicio: string;
    horaFin: string;
  } {
    if (franjaHoraria === FranjaHoraria.BLOQUE_0730_0930) {
      return { horaInicio: '07:30', horaFin: '09:30' };
    }
    if (franjaHoraria === FranjaHoraria.BLOQUE_1000_1200) {
      return { horaInicio: '10:00', horaFin: '12:00' };
    }
    throw new BadRequestException(
      'Franja horaria invalida. Solo se permiten BLOQUE_0730_0930 y BLOQUE_1000_1200',
    );
  }

  async inicializarSemestres(anio: number, maxCreditosPorPeriodo?: number) {
    const maxCreditos = maxCreditosPorPeriodo ?? MAX_CREDITOS_SEMESTRE;

    if (maxCreditos > MAX_CREDITOS_SEMESTRE) {
      throw new BadRequestException(
        `El limite maximo por semestre es de ${MAX_CREDITOS_SEMESTRE} creditos`,
      );
    }

    const semestres = [
      {
        anioEscolar: anio,
        numeroPeriodo: 1,
        tipoSemestre: TipoSemestre.SEMESTRE_A,
        nombre: `Semestre A ${anio} (Ene - Jun)`,
        fechaInicio: new Date(`${anio}-01-01T00:00:00.000Z`),
        fechaFin: new Date(`${anio}-06-30T23:59:59.000Z`),
        activo: true,
        maxCreditos,
      },
      {
        anioEscolar: anio,
        numeroPeriodo: 2,
        tipoSemestre: TipoSemestre.SEMESTRE_B,
        nombre: `Semestre B ${anio} (Jul - Dic)`,
        fechaInicio: new Date(`${anio}-07-01T00:00:00.000Z`),
        fechaFin: new Date(`${anio}-12-31T23:59:59.000Z`),
        activo: false,
        maxCreditos,
      },
    ];

    const creados = [];

    for (const item of semestres) {
      const existente = await this.prisma.periodoAcademico.findFirst({
        where: {
          anioEscolar: anio,
          numeroPeriodo: item.numeroPeriodo,
        },
      });

      if (existente) {
        const actualizado = await this.prisma.periodoAcademico.update({
          where: { id: existente.id },
          data: {
            tipoSemestre: item.tipoSemestre,
            nombre: item.nombre,
            fechaInicio: item.fechaInicio,
            fechaFin: item.fechaFin,
            activo: item.activo,
            maxCreditos: item.maxCreditos,
          },
        });
        creados.push(actualizado);
      } else {
        const nuevo = await this.prisma.periodoAcademico.create({
          data: item,
        });
        creados.push(nuevo);
      }
    }

    return creados;
  }

  async listarPeriodos(anioEscolar?: number) {
    return this.prisma.periodoAcademico.findMany({
      where: anioEscolar ? { anioEscolar } : undefined,
      orderBy: [{ anioEscolar: 'desc' }, { numeroPeriodo: 'asc' }],
    });
  }

  async actualizarFechasPeriodo(id: number, dto: ActualizarFechasPeriodoDto) {
    const periodo = await this.prisma.periodoAcademico.findUnique({
      where: { id },
    });

    if (!periodo) {
      throw new NotFoundException('Periodo academico no encontrado');
    }

    const fechaInicio = new Date(dto.fechaInicio);
    const fechaFin = new Date(dto.fechaFin);

    if (fechaFin < fechaInicio) {
      throw new BadRequestException(
        'La fecha de fin no puede ser anterior a la fecha de inicio',
      );
    }

    return this.prisma.periodoAcademico.update({
      where: { id },
      data: {
        fechaInicio,
        fechaFin,
      },
    });
  }

  async crearMateria(dto: CrearMateriaDto) {
    const creditos = dto.creditos ?? 3;

    if (![2, 3, 4].includes(creditos)) {
      throw new BadRequestException(
        'Las materias solo pueden tener 2, 3 o 4 creditos academicos',
      );
    }

    const existeCodigo = await this.prisma.materia.findUnique({
      where: { codigo: dto.codigo },
    });
    if (existeCodigo) {
      throw new ConflictException('Ya existe una materia con ese codigo');
    }

    const costoCalculado = creditos * VALOR_CREDITO_COP;

    return this.prisma.materia.create({
      data: {
        codigo: dto.codigo,
        nombre: dto.nombre,
        grado: dto.grado,
        creditos,
        costoPorCredito: VALOR_CREDITO_COP,
        matriculaAnual: dto.matriculaAnual ?? 500000,
        mensualidadGrado: dto.mensualidadGrado ?? costoCalculado,
      },
    });
  }

  async listarMaterias() {
    return this.prisma.materia.findMany({
      orderBy: { nombre: 'asc' },
    });
  }

  async crearGrupo(dto: CrearGrupoDto) {
    const periodoId = Number(dto.periodoId);
    const materiaId = Number(dto.materiaId);
    const maestroId = Number(dto.maestroId);

    const [periodo, materia, maestro] = await Promise.all([
      this.prisma.periodoAcademico.findUnique({ where: { id: periodoId } }),
      this.prisma.materia.findUnique({ where: { id: materiaId } }),
      this.prisma.usuario.findUnique({ where: { id: maestroId } }),
    ]);

    if (!periodo) {
      throw new NotFoundException('Periodo academico no encontrado');
    }
    if (!materia) {
      throw new NotFoundException('Materia no encontrada');
    }
    if (!maestro || maestro.rol !== RolUsuario.MAESTRO) {
      throw new NotFoundException('Docente (MAESTRO) no encontrado');
    }

    const cupoMaximo = Math.min(
      dto.cupoMaximo ?? MAX_ESTUDIANTES_POR_GRUPO,
      MAX_ESTUDIANTES_POR_GRUPO,
    );

    return this.prisma.grupo.create({
      data: {
        periodoId,
        materiaId,
        maestroId,
        codigoGrupo: dto.codigoGrupo,
        cupoMaximo,
      },
      include: {
        materia: true,
        periodo: true,
        maestro: {
          select: { id: true, nombreCompleto: true, correo: true },
        },
        bloquesHorario: true,
      },
    });
  }

  async listarGrupos(periodoId?: number, materiaId?: number) {
    return this.prisma.grupo.findMany({
      where: {
        ...(periodoId !== undefined ? { periodoId: Number(periodoId) } : {}),
        ...(materiaId !== undefined ? { materiaId: Number(materiaId) } : {}),
      },
      include: {
        materia: true,
        periodo: true,
        maestro: {
          select: { id: true, nombreCompleto: true, correo: true },
        },
        bloquesHorario: true,
        _count: {
          select: {
            matriculas: {
              where: { estado: EstadoMatricula.INSCRITO },
            },
          },
        },
      },
      orderBy: { codigoGrupo: 'asc' },
    });
  }

  async asignarBloqueHorario(dto: AsignarBloqueHorarioDto) {
    const grupoId = Number(dto.grupoId);

    const diasValidos: DiaSemana[] = [
      DiaSemana.LUNES,
      DiaSemana.MARTES,
      DiaSemana.MIERCOLES,
      DiaSemana.JUEVES,
      DiaSemana.VIERNES,
    ];

    if (!diasValidos.includes(dto.diaSemana)) {
      throw new BadRequestException(
        'Las clases solo se programan de LUNES a VIERNES',
      );
    }

    const { horaInicio, horaFin } = this.resolverFranjaHoraria(
      dto.franjaHoraria,
    );

    const grupo = await this.prisma.grupo.findUnique({
      where: { id: grupoId },
      include: { bloquesHorario: true },
    });

    if (!grupo) {
      throw new NotFoundException('Grupo no encontrado');
    }

    if (grupo.bloquesHorario.length >= 10) {
      throw new BadRequestException(
        'El grupo ya alcanzo el maximo de 10 bloques horarios permitidos',
      );
    }

    const cruceMismoGrupo = grupo.bloquesHorario.some(
      (h) =>
        h.diaSemana === dto.diaSemana &&
        h.franjaHoraria === dto.franjaHoraria,
    );
    if (cruceMismoGrupo) {
      throw new ConflictException(
        'El grupo ya tiene asignado ese bloque horario en ese dia',
      );
    }

    const gruposMismoPeriodo = await this.prisma.grupo.findMany({
      where: {
        periodoId: grupo.periodoId,
        maestroId: grupo.maestroId,
        id: { not: grupo.id },
      },
      include: { bloquesHorario: true },
    });

    for (const otroGrupo of gruposMismoPeriodo) {
      for (const h of otroGrupo.bloquesHorario) {
        if (
          h.diaSemana === dto.diaSemana &&
          h.franjaHoraria === dto.franjaHoraria
        ) {
          throw new ConflictException(
            `Cruce de horario del docente en ${dto.diaSemana} (${horaInicio}-${horaFin})`,
          );
        }
      }
    }

    return this.prisma.bloqueHorario.create({
      data: {
        grupoId,
        diaSemana: dto.diaSemana,
        franjaHoraria: dto.franjaHoraria,
        horaInicio,
        horaFin,
      },
    });
  }

  async matricularEstudiante(
    dto: MatricularEstudianteDto,
    usuarioSolicitanteId?: number,
    rolSolicitante?: RolUsuario,
  ) {
    const rawEstudianteId =
      rolSolicitante === RolUsuario.ESTUDIANTE
        ? usuarioSolicitanteId
        : dto.estudianteId ?? usuarioSolicitanteId;

    const objetivoEstudianteId =
      rawEstudianteId !== undefined ? Number(rawEstudianteId) : undefined;
    const grupoId = Number(dto.grupoId);

    if (!objetivoEstudianteId) {
      throw new BadRequestException('Debes indicar el estudianteId a inscribir');
    }

    const estudiante = await this.prisma.usuario.findUnique({
      where: { id: objetivoEstudianteId },
    });

    if (!estudiante || estudiante.rol !== RolUsuario.ESTUDIANTE) {
      throw new NotFoundException('Estudiante no encontrado');
    }

    if (estudiante.estadoOperativo === EstadoOperativo.INACTIVO) {
      throw new ForbiddenException('Usuario INACTIVO: acceso denegado');
    }

    if (estudiante.estadoOperativo === EstadoOperativo.PENDIENTE_APROBACION) {
      throw new ForbiddenException(
        'Usuario PENDIENTE_APROBACION: primero debes completar el pago de matricula semestral y ser aprobado',
      );
    }

    if (estudiante.estadoOperativo === EstadoOperativo.SUSPENDIDO_MORA) {
      throw new ForbiddenException(
        'Usuario SUSPENDIDO_MORA: tienes obligaciones vencidas. Ponte al dia en Finanzas para inscribir materias',
      );
    }

    const grupoDestino = await this.prisma.grupo.findUnique({
      where: { id: grupoId },
      include: {
        materia: true,
        periodo: true,
        bloquesHorario: true,
        matriculas: {
          where: { estado: EstadoMatricula.INSCRITO },
        },
      },
    });

    if (!grupoDestino) {
      throw new NotFoundException('Grupo no encontrado');
    }

    const limiteCupo = Math.min(
      grupoDestino.cupoMaximo,
      MAX_ESTUDIANTES_POR_GRUPO,
    );
    if (grupoDestino.matriculas.length >= limiteCupo) {
      throw new BadRequestException(
        `El grupo ${grupoDestino.codigoGrupo} ya alcanzo su cupo maximo de ${limiteCupo} estudiantes`,
      );
    }

    const matriculasActivasPeriodo = await this.prisma.matricula.findMany({
      where: {
        estudianteId: objetivoEstudianteId,
        estado: EstadoMatricula.INSCRITO,
        grupo: {
          periodoId: grupoDestino.periodoId,
        },
      },
      include: {
        grupo: {
          include: {
            materia: true,
            bloquesHorario: true,
          },
        },
      },
    });

    const yaInscritoEnGrupo = matriculasActivasPeriodo.some(
      (m) => m.grupoId === grupoDestino.id,
    );
    if (yaInscritoEnGrupo) {
      throw new ConflictException('Ya estas inscrito en este grupo');
    }

    const yaInscritoEnMismaMateria = matriculasActivasPeriodo.some(
      (m) => m.grupo.materiaId === grupoDestino.materiaId,
    );
    if (yaInscritoEnMismaMateria) {
      throw new ConflictException(
        `Ya estas inscrito en otro grupo de la materia ${grupoDestino.materia.nombre} en este semestre`,
      );
    }

    const creditosActuales = matriculasActivasPeriodo.reduce(
      (acc, m) => acc + m.grupo.materia.creditos,
      0,
    );
    const limiteCreditos = Math.min(
      grupoDestino.periodo.maxCreditos || MAX_CREDITOS_SEMESTRE,
      MAX_CREDITOS_SEMESTRE,
    );

    if (creditosActuales + grupoDestino.materia.creditos > limiteCreditos) {
      throw new BadRequestException(
        `Superarias el limite de ${limiteCreditos} creditos por semestre (actuales: ${creditosActuales}, materia: ${grupoDestino.materia.creditos})`,
      );
    }

    for (const hNuevo of grupoDestino.bloquesHorario) {
      for (const matActual of matriculasActivasPeriodo) {
        for (const hActual of matActual.grupo.bloquesHorario) {
          if (
            hNuevo.diaSemana === hActual.diaSemana &&
            hNuevo.franjaHoraria === hActual.franjaHoraria
          ) {
            throw new ConflictException(
              `Cruce de horario en ${hNuevo.diaSemana} (${hNuevo.horaInicio}-${hNuevo.horaFin}) con la materia ${matActual.grupo.materia.nombre}`,
            );
          }
        }
      }
    }

    const matriculaCreada = await this.prisma.matricula.create({
      data: {
        estudianteId: objetivoEstudianteId,
        grupoId: grupoDestino.id,
        estado: EstadoMatricula.INSCRITO,
      },
      include: {
        grupo: {
          include: {
            materia: true,
            periodo: true,
            bloquesHorario: true,
          },
        },
      },
    });

    return {
      matricula: matriculaCreada,
      resumenSemestre: {
        periodo: grupoDestino.periodo.nombre,
        creditosInscritos: creditosActuales + grupoDestino.materia.creditos,
        limiteCreditos,
        cuposOcupadosGrupo: grupoDestino.matriculas.length + 1,
        cupoMaximoGrupo: limiteCupo,
      },
    };
  }

  async consultarHorarioEstudiante(estudianteId: number) {
    const idNum = Number(estudianteId);

    const matriculas = await this.prisma.matricula.findMany({
      where: {
        estudianteId: idNum,
        estado: EstadoMatricula.INSCRITO,
      },
      include: {
        grupo: {
          include: {
            materia: true,
            periodo: true,
            maestro: {
              select: { id: true, nombreCompleto: true, correo: true },
            },
            bloquesHorario: true,
          },
        },
      },
      orderBy: { inscritoEn: 'desc' },
    });

    const totalCreditos = matriculas.reduce(
      (acc, m) => acc + m.grupo.materia.creditos,
      0,
    );

    return {
      totalCreditos,
      limiteCreditosPorSemestre: MAX_CREDITOS_SEMESTRE,
      matriculas,
    };
  }
async actualizarMateria(id: number, dto: ActualizarMateriaDto) {
  const materiaId = Number(id);
  const existe = await this.prisma.materia.findUnique({
    where: { id: materiaId },
  });

  if (!existe) {
    throw new NotFoundException('Materia no encontrada');
  }

  return this.prisma.materia.update({
    where: { id: materiaId },
    data: dto,
  });
}

async actualizarGrupo(id: number, dto: ActualizarGrupoDto) {
    const grupoId = Number(id);
    const existe = await this.prisma.grupo.findUnique({
      where: { id: grupoId },
    });

    if (!existe) {
      throw new NotFoundException('Grupo no encontrado');
    }

    return this.prisma.grupo.update({
      where: { id: grupoId },
      data: dto,
    });
  }

  async actualizarHorario(id: number, dto: ActualizarHorarioDto) {
  const horarioId = Number(id);
  const existe = await this.prisma.bloqueHorario.findUnique({
    where: { id: horarioId },
  });

  if (!existe) {
    throw new NotFoundException('Horario no encontrado');
  }

  return this.prisma.bloqueHorario.update({
    where: { id: horarioId },
    data: dto,
  });
}

  async actualizarMatricula(id: number, dto: ActualizarMatriculaDto) {
    const matriculaId = Number(id);
    const existe = await this.prisma.matricula.findUnique({
      where: { id: matriculaId },
    });

    if (!existe) {
      throw new NotFoundException('Matricula no encontrada');
    }

    return this.prisma.matricula.update({
      where: { id: matriculaId },
      data: dto,
    });
  }

  
}