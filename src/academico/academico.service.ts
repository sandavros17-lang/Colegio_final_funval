import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  EstadoMatricula,
  EstadoObligacion,
  FranjaHoraria,
  RolUsuario,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ActualizarFechasPeriodoDto } from './dto/actualizar-fechas-periodo.dto';
import { CrearMateriaDto } from './dto/crear-materia.dto';
import { CrearGrupoDto } from './dto/crear-grupo.dto';
import { AsignarBloqueHorarioDto } from './dto/asignar-bloque-horario.dto';
import { MatricularEstudianteDto } from './dto/matricular-estudiante.dto';

const FRANJAS_HORARIAS: Record<
  FranjaHoraria,
  { horaInicio: string; horaFin: string }
> = {
  [FranjaHoraria.BLOQUE_0730_0930]: {
    horaInicio: '07:30',
    horaFin: '09:30',
  },
  [FranjaHoraria.BLOQUE_1000_1200]: {
    horaInicio: '10:00',
    horaFin: '12:00',
  },
};

@Injectable()
export class AcademicoService {
  constructor(private readonly prisma: PrismaService) {}

  async inicializarCuatroPeriodos(anioEscolar: number) {
    const existentes = await this.prisma.periodoAcademico.findMany({
      where: { anioEscolar },
    });

    if (existentes.length > 0) {
      return existentes;
    }

    const definiciones = [
      {
        numeroPeriodo: 1,
        nombre: `Periodo 1 - ${anioEscolar}`,
        fechaInicio: new Date(`${anioEscolar}-01-26T00:00:00.000Z`),
        fechaFin: new Date(`${anioEscolar}-04-03T23:59:59.000Z`),
        activo: true,
      },
      {
        numeroPeriodo: 2,
        nombre: `Periodo 2 - ${anioEscolar}`,
        fechaInicio: new Date(`${anioEscolar}-04-06T00:00:00.000Z`),
        fechaFin: new Date(`${anioEscolar}-06-19T23:59:59.000Z`),
        activo: false,
      },
      {
        numeroPeriodo: 3,
        nombre: `Periodo 3 - ${anioEscolar}`,
        fechaInicio: new Date(`${anioEscolar}-07-13T00:00:00.000Z`),
        fechaFin: new Date(`${anioEscolar}-09-25T23:59:59.000Z`),
        activo: false,
      },
      {
        numeroPeriodo: 4,
        nombre: `Periodo 4 - ${anioEscolar}`,
        fechaInicio: new Date(`${anioEscolar}-09-28T00:00:00.000Z`),
        fechaFin: new Date(`${anioEscolar}-12-11T23:59:59.000Z`),
        activo: false,
      },
    ];

    await this.prisma.$transaction(
      definiciones.map((item) =>
        this.prisma.periodoAcademico.create({
          data: {
            anioEscolar,
            numeroPeriodo: item.numeroPeriodo,
            nombre: item.nombre,
            fechaInicio: item.fechaInicio,
            fechaFin: item.fechaFin,
            activo: item.activo,
          },
        }),
      ),
    );

    return this.prisma.periodoAcademico.findMany({
      where: { anioEscolar },
      orderBy: { numeroPeriodo: 'asc' },
    });
  }

  async listarPeriodos() {
    return this.prisma.periodoAcademico.findMany({
      orderBy: [{ anioEscolar: 'desc' }, { numeroPeriodo: 'asc' }],
    });
  }

  async actualizarFechasPeriodo(
    periodoId: string,
    dto: ActualizarFechasPeriodoDto,
  ) {
    const periodo = await this.prisma.periodoAcademico.findUnique({
      where: { id: periodoId },
    });

    if (!periodo) {
      throw new NotFoundException('Periodo no encontrado');
    }

    const fechaInicio = new Date(dto.fechaInicio);
    const fechaFin = new Date(dto.fechaFin);

    if (fechaInicio >= fechaFin) {
      throw new BadRequestException(
        'La fecha de inicio debe ser anterior a la fecha de fin',
      );
    }

    return this.prisma.periodoAcademico.update({
      where: { id: periodoId },
      data: {
        fechaInicio,
        fechaFin,
      },
    });
  }

  async crearMateria(dto: CrearMateriaDto) {
    const existe = await this.prisma.materia.findUnique({
      where: { codigo: dto.codigo },
    });
    if (existe) {
      throw new ConflictException('El codigo de materia ya existe');
    }

    return this.prisma.materia.create({
      data: {
        codigo: dto.codigo,
        nombre: dto.nombre,
        grado: dto.grado,
        matriculaAnual: dto.matriculaAnual,
        mensualidadGrado: dto.mensualidadGrado,
      },
    });
  }

  async listarMaterias() {
    return this.prisma.materia.findMany({
      orderBy: { codigo: 'asc' },
    });
  }

  async crearGrupo(dto: CrearGrupoDto) {
    const cupoMaximo = dto.cupoMaximo ?? 25;
    if (cupoMaximo > 25) {
      throw new BadRequestException('El cupo maximo por grupo es de 25 alumnos');
    }

    const periodo = await this.prisma.periodoAcademico.findUnique({
      where: { id: dto.periodoId },
    });
    if (!periodo) {
      throw new NotFoundException('Periodo academico no encontrado');
    }

    const materia = await this.prisma.materia.findUnique({
      where: { id: dto.materiaId },
    });
    if (!materia) {
      throw new NotFoundException('Materia no encontrada');
    }

    const maestro = await this.prisma.usuario.findUnique({
      where: { id: dto.maestroId },
    });
    if (!maestro || maestro.rol !== RolUsuario.MAESTRO) {
      throw new BadRequestException(
        'El usuario asignado debe tener el rol MAESTRO',
      );
    }

    const duplicado = await this.prisma.grupo.findUnique({
      where: {
        periodoId_materiaId_codigoGrupo: {
          periodoId: dto.periodoId,
          materiaId: dto.materiaId,
          codigoGrupo: dto.codigoGrupo,
        },
      },
    });
    if (duplicado) {
      throw new ConflictException(
        'Ya existe un grupo con ese codigo para esta materia y periodo',
      );
    }

    return this.prisma.grupo.create({
      data: {
        periodoId: dto.periodoId,
        materiaId: dto.materiaId,
        maestroId: dto.maestroId,
        codigoGrupo: dto.codigoGrupo,
        cupoMaximo,
      },
      include: {
        materia: true,
        periodo: true,
        maestro: {
          select: {
            id: true,
            nombreCompleto: true,
            correo: true,
          },
        },
      },
    });
  }

  async asignarBloqueHorario(dto: AsignarBloqueHorarioDto) {
    const grupo = await this.prisma.grupo.findUnique({
      where: { id: dto.grupoId },
      include: {
        bloquesHorario: true,
      },
    });

    if (!grupo) {
      throw new NotFoundException('Grupo no encontrado');
    }

    if (grupo.bloquesHorario.length >= 10) {
      throw new BadRequestException(
        'Cada grupo puede tener maximo 10 bloques de materias a la semana',
      );
    }

    const choqueMismoGrupo = grupo.bloquesHorario.some(
      (b) =>
        b.diaSemana === dto.diaSemana && b.franjaHoraria === dto.franjaHoraria,
    );
    if (choqueMismoGrupo) {
      throw new ConflictException(
        'El grupo ya tiene una materia asignada en ese dia y franja horaria',
      );
    }

    const choqueMaestro = await this.prisma.bloqueHorario.findFirst({
      where: {
        diaSemana: dto.diaSemana,
        franjaHoraria: dto.franjaHoraria,
        grupo: {
          periodoId: grupo.periodoId,
          maestroId: grupo.maestroId,
        },
      },
    });
    if (choqueMaestro) {
      throw new ConflictException(
        'El maestro ya tiene asignado otro grupo en ese mismo dia y horario',
      );
    }

    const franja = FRANJAS_HORARIAS[dto.franjaHoraria];

    return this.prisma.bloqueHorario.create({
      data: {
        grupoId: dto.grupoId,
        diaSemana: dto.diaSemana,
        franjaHoraria: dto.franjaHoraria,
        horaInicio: franja.horaInicio,
        horaFin: franja.horaFin,
      },
    });
  }

  async matricularEstudiante(dto: MatricularEstudianteDto) {
    const estudiante = await this.prisma.usuario.findUnique({
      where: { id: dto.estudianteId },
      include: {
        perfilEstudiante: true,
        obligaciones: true,
        matriculas: {
          where: { estado: EstadoMatricula.INSCRITO },
          include: {
            grupo: {
              include: {
                bloquesHorario: true,
                periodo: true,
              },
            },
          },
        },
      },
    });

    if (!estudiante || estudiante.rol !== RolUsuario.ESTUDIANTE) {
      throw new NotFoundException('Estudiante no encontrado');
    }

    if (!estudiante.perfilEstudiante?.matriculaCompleta) {
      throw new BadRequestException(
        'El estudiante no tiene su matricula completa (pago o documentos pendientes)',
      );
    }

    const grupo = await this.prisma.grupo.findUnique({
      where: { id: dto.grupoId },
      include: {
        periodo: true,
        bloquesHorario: true,
        matriculas: {
          where: { estado: EstadoMatricula.INSCRITO },
        },
      },
    });

    if (!grupo) {
      throw new NotFoundException('Grupo no encontrado');
    }

    if (grupo.matriculas.length >= grupo.cupoMaximo) {
      throw new BadRequestException(
        'El grupo alcanzo su cupo maximo de 25 estudiantes',
      );
    }

    const yaInscritoGrupo = grupo.matriculas.some(
      (m) => m.estudianteId === dto.estudianteId,
    );
    if (yaInscritoGrupo) {
      throw new ConflictException('El estudiante ya esta inscrito en este grupo');
    }

    const hoy = new Date();
    const tieneDeudaVencida = estudiante.obligaciones.some(
      (ob) =>
        (ob.estado === EstadoObligacion.VENCIDA ||
          (ob.estado === EstadoObligacion.PENDIENTE &&
            new Date(ob.fechaVencimiento) < hoy)) &&
        ob.anioEscolar <= grupo.periodo.anioEscolar,
    );

    if (tieneDeudaVencida) {
      throw new BadRequestException(
        'No se puede matricular al estudiante: presenta saldos pendientes o vencidos',
      );
    }

    for (const matActiva of estudiante.matriculas) {
      for (const bloqueNuevo of grupo.bloquesHorario) {
        const hayCruce = matActiva.grupo.bloquesHorario.some(
          (bloqueActual) =>
            bloqueActual.diaSemana === bloqueNuevo.diaSemana &&
            bloqueActual.franjaHoraria === bloqueNuevo.franjaHoraria,
        );
        if (hayCruce) {
          throw new ConflictException(
            `Cruce de horario detectado el ${bloqueNuevo.diaSemana} en ${bloqueNuevo.franjaHoraria}`,
          );
        }
      }
    }

    return this.prisma.matricula.create({
      data: {
        estudianteId: dto.estudianteId,
        grupoId: dto.grupoId,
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
  }

  async consultarHorarioEstudiante(estudianteId: string) {
    const matriculas = await this.prisma.matricula.findMany({
      where: {
        estudianteId,
        estado: EstadoMatricula.INSCRITO,
      },
      include: {
        grupo: {
          include: {
            materia: true,
            periodo: true,
            bloquesHorario: true,
            maestro: {
              select: {
                id: true,
                nombreCompleto: true,
              },
            },
          },
        },
      },
    });

    return matriculas.map((m) => ({
      matriculaId: m.id,
      periodo: m.grupo.periodo.nombre,
      materia: m.grupo.materia.nombre,
      codigoGrupo: m.grupo.codigoGrupo,
      maestro: m.grupo.maestro.nombreCompleto,
      bloquesHorario: m.grupo.bloquesHorario,
    }));
  }
}