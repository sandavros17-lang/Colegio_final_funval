import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ConceptoObligacion,
  EstadoOperativo,
  RolUsuario,
} from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { RegistrarPostulanteDto } from './dto/registrar-postulante.dto';
import { CrearPersonalDto } from './dto/crear-personal.dto';

@Injectable()
export class UsuariosService {
  constructor(private readonly prisma: PrismaService) {}

  async registrarPostulante(dto: RegistrarPostulanteDto) {
    const existeCorreo = await this.prisma.usuario.findUnique({
      where: { correo: dto.correo },
    });
    if (existeCorreo) {
      throw new ConflictException('El correo ya esta registrado');
    }

    const existeCodigo = await this.prisma.perfilEstudiante.findUnique({
      where: { codigoMatricula: dto.codigoMatricula },
    });
    if (existeCodigo) {
      throw new ConflictException('El codigo de matricula ya existe');
    }

    const passwordHash = await bcrypt.hash(dto.contrasena, 10);
    const anioActual = new Date().getFullYear();
    const fechaVencimientoInicial = new Date(anioActual, 1, 7);

    return this.prisma.$transaction(async (tx) => {
      const usuario = await tx.usuario.create({
        data: {
          correo: dto.correo,
          passwordHash,
          nombreCompleto: dto.nombreCompleto,
          telefono: dto.telefono,
          direccion: dto.direccion,
          rol: RolUsuario.ESTUDIANTE,
          estadoOperativo: EstadoOperativo.PENDIENTE_APROBACION,
          perfilEstudiante: {
            create: {
              codigoMatricula: dto.codigoMatricula,
              grado: dto.grado,
              matriculaCompleta: false,
              nombreAcudiente: dto.nombreAcudiente,
              telefonoAcudiente: dto.telefonoAcudiente,
            },
          },
        },
        include: {
          perfilEstudiante: true,
        },
      });

      await tx.obligacionFinanciera.create({
        data: {
          estudianteId: usuario.id,
          anioEscolar: anioActual,
          mesCobro: null,
          concepto: ConceptoObligacion.MATRICULA_ANUAL,
          montoBase: 250000,
          fechaVencimiento: fechaVencimientoInicial,
        },
      });

      const { passwordHash: _, ...sinClave } = usuario;
      return {
        mensaje:
          'Postulacion registrada. Queda pendiente de aprobacion y validacion de matricula',
        usuario: sinClave,
      };
    });
  }

  async crearPersonal(dto: CrearPersonalDto, rolSolicitante: RolUsuario) {
    if (dto.rol === RolUsuario.ESTUDIANTE) {
      throw new BadRequestException(
        'Los estudiantes se registran por el portal de postulantes',
      );
    }

    if (
      rolSolicitante === RolUsuario.COORDINADOR &&
      dto.rol === RolUsuario.RECTOR
    ) {
      throw new ForbiddenException(
        'El coordinador no puede crear cuentas de rector',
      );
    }

    const existeCorreo = await this.prisma.usuario.findUnique({
      where: { correo: dto.correo },
    });
    if (existeCorreo) {
      throw new ConflictException('El correo ya esta registrado');
    }

    if (dto.rol === RolUsuario.MAESTRO) {
      if (!dto.especialidad || !dto.fechaContratacion) {
        throw new BadRequestException(
          'El maestro requiere especialidad y fechaContratacion',
        );
      }
    }

    const passwordHash = await bcrypt.hash(dto.contrasena, 10);

    const usuario = await this.prisma.usuario.create({
      data: {
        correo: dto.correo,
        passwordHash,
        nombreCompleto: dto.nombreCompleto,
        telefono: dto.telefono,
        direccion: dto.direccion,
        rol: dto.rol,
        estadoOperativo: EstadoOperativo.ACTIVO,
        perfilDocente:
          dto.rol === RolUsuario.MAESTRO
            ? {
                create: {
                  especialidad: dto.especialidad!,
                  fechaContratacion: new Date(dto.fechaContratacion!),
                },
              }
            : undefined,
      },
      include: {
        perfilDocente: true,
      },
    });

    const { passwordHash: _, ...sinClave } = usuario;
    return sinClave;
  }

  async aprobarIngresoEstudiante(estudianteId: string) {
    const usuario = await this.prisma.usuario.findUnique({
      where: { id: estudianteId },
      include: {
        perfilEstudiante: true,
        obligaciones: {
          where: {
            concepto: ConceptoObligacion.MATRICULA_ANUAL,
          },
          include: {
            pagos: true,
          },
        },
      },
    });

    if (!usuario || usuario.rol !== RolUsuario.ESTUDIANTE) {
      throw new NotFoundException('Estudiante no encontrado');
    }

    const tieneMatriculaPagada = usuario.obligaciones.some((ob) =>
      ob.pagos.some((p) => p.pagoVerificado && p.estadoValidacion === 'APROBADO'),
    );

    const documentosOk = Boolean(usuario.perfilEstudiante?.matriculaCompleta);

    if (!tieneMatriculaPagada && !documentosOk) {
      throw new BadRequestException(
        'No se puede aprobar el ingreso: falta pago de matricula verificado o matriculaCompleta en true',
      );
    }

    const actualizado = await this.prisma.usuario.update({
      where: { id: estudianteId },
      data: {
        estadoOperativo: EstadoOperativo.ACTIVO,
        perfilEstudiante: {
          update: {
            matriculaCompleta: true,
          },
        },
      },
      include: {
        perfilEstudiante: true,
      },
    });

    const { passwordHash: _, ...sinClave } = actualizado;
    return sinClave;
  }

  async solicitarBorradoDefinitivo(
    usuarioId: string,
    confirmado: boolean,
  ) {
    const usuario = await this.prisma.usuario.findUnique({
      where: { id: usuarioId },
    });

    if (!usuario) {
      throw new NotFoundException('Usuario no encontrado');
    }

    if (!confirmado) {
      return {
        requiereConfirmacion: true,
        alerta:
          'Esta seguro de borrar definitivamente este registro? Esta accion no se puede deshacer y eliminara datos asociados.',
        usuarioId,
      };
    }

    await this.prisma.usuario.delete({
      where: { id: usuarioId },
    });

    return {
      eliminadoDefinitivamente: true,
      usuarioId,
      mensaje: 'Registro eliminado de forma permanente por el rector',
    };
  }
}