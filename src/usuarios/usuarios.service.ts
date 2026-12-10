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
  EstadoValidacionPago,
  RolUsuario,
} from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { RegistrarPostulanteDto } from './dto/registrar-postulante.dto';
import { CrearPersonalDto } from './dto/crear-personal.dto';

export type TipoSemestre = 'SEMESTRE_A' | 'SEMESTRE_B';

export const TipoSemestre = {
  SEMESTRE_A: 'SEMESTRE_A' as TipoSemestre,
  SEMESTRE_B: 'SEMESTRE_B' as TipoSemestre,
};

const VALOR_MATRICULA_SEMESTRAL = 500000;

@Injectable()
export class UsuariosService {
  constructor(private readonly prisma: PrismaService) {}

  private obtenerSemestreActual(fecha: Date = new Date()): {
    tipoSemestre: TipoSemestre;
    mesMatricula: number;
    fechaVencimientoMatricula: Date;
  } {
    const anio = fecha.getFullYear();
    const mes = fecha.getMonth() + 1;

    if (mes <= 6) {
      return {
        tipoSemestre: TipoSemestre.SEMESTRE_A,
        mesMatricula: 1,
        fechaVencimientoMatricula: new Date(`${anio}-01-07T23:59:59.000Z`),
      };
    }

    return {
      tipoSemestre: TipoSemestre.SEMESTRE_B,
      mesMatricula: 7,
      fechaVencimientoMatricula: new Date(`${anio}-07-07T23:59:59.000Z`),
    };
  }

  async registrarPostulante(dto: RegistrarPostulanteDto) {
    const existeCorreo = await this.prisma.usuario.findUnique({
      where: { correo: dto.correo },
    });
    if (existeCorreo) {
      throw new ConflictException('El correo ya se encuentra registrado');
    }

    if (!dto.copiaDocumentoId || !dto.comprobanteDireccion) {
      throw new BadRequestException(
        'Debes adjuntar copiaDocumentoId y comprobanteDireccion para iniciar la prematrícula',
      );
    }

    const passwordHash = await bcrypt.hash(dto.contrasena, 10);
    const anioActual = new Date().getFullYear();
    const { tipoSemestre, mesMatricula, fechaVencimientoMatricula } =
      this.obtenerSemestreActual();

    const usuario = await this.prisma.$transaction(async (tx) => {
      const creado = await tx.usuario.create({
        data: {
          numeroDocumentoIdentidad: dto.numeroDocumentoIdentidad,
          nombreCompleto: dto.nombreCompleto,
          correo: dto.correo,
          telefono: dto.telefono,
          direccion: dto.direccion,
          passwordHash,
          rol: RolUsuario.ESTUDIANTE,
          estadoOperativo: EstadoOperativo.PENDIENTE_APROBACION,
          perfilEstudiante: {
            create: {
              grado: dto.grado,
              codigoMatricula: `PRE-${anioActual}-${Date.now()}`,
              matriculaCompleta: false,
              nombreAcudiente: dto.nombreAcudiente,
              telefonoAcudiente: dto.telefonoAcudiente,
              copiaDocumentoId: dto.copiaDocumentoId,
              comprobanteDireccion: dto.comprobanteDireccion,
              certificadoNotas: dto.certificadoNotas ?? null,
            } as never,
          },
        } as any,
        include: {
          perfilEstudiante: true,
        },
      });

      await tx.obligacionFinanciera.create({
        data: {
          estudianteId: creado.id,
          anioEscolar: anioActual,
          mesCobro: mesMatricula,
          concepto: ConceptoObligacion.MATRICULA,
          montoBase: VALOR_MATRICULA_SEMESTRAL,
          fechaVencimiento: fechaVencimientoMatricula,
        },
      });

      return creado;
    });

    const { passwordHash: _, ...sinClave } = usuario;
    return {
      mensaje:
        'Prematrícula registrada en estado PENDIENTE_APROBACION. Inicia sesión para consultar y pagar la matrícula semestral de $500.000 COP.',
      tipoSemestre,
      usuario: sinClave,
    };
  }

  async crearPersonal(dto: CrearPersonalDto, rolSolicitante: RolUsuario) {
    if (
      dto.rol === RolUsuario.RECTOR &&
      rolSolicitante !== RolUsuario.RECTOR
    ) {
      throw new ForbiddenException(
        'Solo el RECTOR puede crear otro usuario con rol RECTOR',
      );
    }

    if (
      rolSolicitante === RolUsuario.COORDINADOR &&
      dto.rol !== RolUsuario.MAESTRO
    ) {
      throw new ForbiddenException(
        'El COORDINADOR solo puede crear usuarios con rol MAESTRO',
      );
    }

    if (
      dto.rol !== RolUsuario.RECTOR &&
      dto.rol !== RolUsuario.COORDINADOR &&
      dto.rol !== RolUsuario.MAESTRO
    ) {
      throw new BadRequestException(
        'El rol de personal debe ser RECTOR, COORDINADOR o MAESTRO',
      );
    }

    const existeCorreo = await this.prisma.usuario.findUnique({
      where: { correo: dto.correo },
    });
    if (existeCorreo) {
      throw new ConflictException('El correo ya se encuentra registrado');
    }

    const passwordHash = await bcrypt.hash(dto.contrasena, 10);

    const usuario = await this.prisma.usuario.create({
      data: {
        numeroDocumentoIdentidad: dto.numeroDocumentoIdentidad,
        nombreCompleto: dto.nombreCompleto,
        correo: dto.correo,
        telefono: dto.telefono,
        direccion: dto.direccion,
        passwordHash,
        rol: dto.rol,
        estadoOperativo: EstadoOperativo.ACTIVO,
      } as any,
    });

    const { passwordHash: _, ...sinClave } = usuario;
    return sinClave;
  }

  async aprobarIngresoEstudiante(estudianteId: number) {
    const idEstudiante = Number(estudianteId);

    const usuario = await this.prisma.usuario.findUnique({
      where: { id: idEstudiante },
      include: {
        perfilEstudiante: true,
        obligaciones: {
          where: {
            concepto: ConceptoObligacion.MATRICULA,
          },
          include: {
            pagos: true,
          },
        },
      },
    });

    if (
      !usuario ||
      usuario.rol !== RolUsuario.ESTUDIANTE ||
      !usuario.perfilEstudiante
    ) {
      throw new NotFoundException('Estudiante no encontrado');
    }

    const perfilDoc = usuario.perfilEstudiante as {
      copiaDocumentoId?: string | null;
      comprobanteDireccion?: string | null;
    };

    if (!perfilDoc.copiaDocumentoId || !perfilDoc.comprobanteDireccion) {
      throw new BadRequestException(
        'Faltan documentos obligatorios: copiaDocumentoId y comprobanteDireccion',
      );
    }

    const tieneMatriculaPagada = usuario.obligaciones.some((ob) =>
      ob.pagos.some(
        (p) =>
          p.pagoVerificado &&
          p.estadoValidacion === EstadoValidacionPago.APROBADO,
      ),
    );

    if (!tieneMatriculaPagada) {
      throw new BadRequestException(
        'El estudiante aún no ha pagado la matrícula semestral de $500.000 COP',
      );
    }

    const actualizado = await this.prisma.$transaction(async (tx) => {
      await tx.perfilEstudiante.update({
        where: { usuarioId: idEstudiante },
        data: { matriculaCompleta: true },
      });

      return tx.usuario.update({
        where: { id: idEstudiante },
        data: { estadoOperativo: EstadoOperativo.ACTIVO },
        include: { perfilEstudiante: true },
      });
    });

    const { passwordHash: _, ...sinClave } = actualizado;
    return sinClave;
  }

  async cambiarEstadoOperativo(
    estudianteId: number,
    nuevoEstado: EstadoOperativo,
  ) {
    const idEstudiante = Number(estudianteId);

    const usuario = await this.prisma.usuario.findUnique({
      where: { id: idEstudiante },
    });

    if (!usuario || usuario.rol !== RolUsuario.ESTUDIANTE) {
      throw new NotFoundException('Estudiante no encontrado');
    }

    if (
      nuevoEstado !== EstadoOperativo.ACTIVO &&
      nuevoEstado !== EstadoOperativo.INACTIVO
    ) {
      throw new BadRequestException(
        'Solo se permite cambiar manualmente entre ACTIVO e INACTIVO',
      );
    }

    const actualizado = await this.prisma.usuario.update({
      where: { id: idEstudiante },
      data: { estadoOperativo: nuevoEstado },
    });

    const { passwordHash: _, ...sinClave } = actualizado;
    return sinClave;
  }

  async solicitarBorradoDefinitivo(
    usuarioId: number,
    confirmarBorradoDefinitivo: boolean,
  ) {
    const idUsuario = Number(usuarioId);

    const usuario = await this.prisma.usuario.findUnique({
      where: { id: idUsuario },
    });

    if (!usuario) {
      throw new NotFoundException('Usuario no encontrado');
    }

    if (!confirmarBorradoDefinitivo) {
      return {
        requiereConfirmacion: true,
        alerta:
          'Esta acción eliminará permanentemente el registro del usuario y sus datos asociados. Envía confirmarBorradoDefinitivo: true para ejecutarlo.',
        usuarioId: usuario.id,
      };
    }

    await this.prisma.usuario.delete({
      where: { id: idUsuario },
    });

    return {
      eliminado: true,
      usuarioId: usuario.id,
      mensaje: 'Usuario eliminado definitivamente',
    };
  }

  async listarUsuarios(rol?: RolUsuario) {
    const usuarios = await this.prisma.usuario.findMany({
      where: rol ? { rol } : undefined,
      include: { perfilEstudiante: true },
      orderBy: { creadoEn: 'desc' },
    });

    return usuarios.map(({ passwordHash: _, ...rest }) => rest);
  }

  async cambiarEstadoPersonal(
    personalId: number,
    nuevoEstado: EstadoOperativo,
    solicitanteId?: number,
  ) {
    const idPersonal = Number(personalId);

    const usuario = await this.prisma.usuario.findUnique({
      where: { id: idPersonal },
    });

    if (!usuario) {
      throw new NotFoundException('Usuario no encontrado');
    }

    if (
      usuario.rol !== RolUsuario.COORDINADOR &&
      usuario.rol !== RolUsuario.MAESTRO
    ) {
      throw new BadRequestException(
        'Este endpoint solo aplica para usuarios con rol COORDINADOR o MAESTRO',
      );
    }

    if (
      nuevoEstado !== EstadoOperativo.ACTIVO &&
      nuevoEstado !== EstadoOperativo.INACTIVO
    ) {
      throw new BadRequestException(
        'Solo se permite cambiar manualmente entre ACTIVO e INACTIVO',
      );
    }

    if (solicitanteId && Number(solicitanteId) === idPersonal) {
      throw new BadRequestException(
        'No puedes cambiar tu propio estado operativo desde este endpoint',
      );
    }

    const actualizado = await this.prisma.usuario.update({
      where: { id: idPersonal },
      data: { estadoOperativo: nuevoEstado },
    });

    const { passwordHash: _, ...sinClave } = actualizado;
    return sinClave;
  }

  
}