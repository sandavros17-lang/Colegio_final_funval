import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { EstadoObligacion, EstadoOperativo, RolUsuario } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async iniciarSesion(correo: string, contrasena: string) {
    const usuario = await this.prisma.usuario.findUnique({
      where: { correo },
    });

    if (!usuario) {
      throw new UnauthorizedException('Credenciales invalidas');
    }

    const contrasenaValida = await bcrypt.compare(
      contrasena,
      usuario.passwordHash,
    );
    if (!contrasenaValida) {
      throw new UnauthorizedException('Credenciales invalidas');
    }

    if (usuario.estadoOperativo === EstadoOperativo.PENDIENTE_APROBACION) {
      throw new UnauthorizedException('Tu cuenta esta pendiente de aprobacion');
    }

    if (usuario.estadoOperativo === EstadoOperativo.INACTIVO) {
      throw new UnauthorizedException('Tu cuenta esta inactiva');
    }

    let alertaMora: string | null = null;
    let tieneMoraAnioActual = false;

    if (usuario.rol === RolUsuario.ESTUDIANTE) {
      const anioActual = new Date().getFullYear();
      const hoy = new Date();

      const deudasAnioActual = await this.prisma.obligacionFinanciera.findMany({
        where: {
          estudianteId: usuario.id,
          anioEscolar: anioActual,
          estado: {
            in: [EstadoObligacion.PENDIENTE, EstadoObligacion.VENCIDA],
          },
          fechaVencimiento: {
            lt: hoy,
          },
        },
      });

      if (deudasAnioActual.length > 0) {
        tieneMoraAnioActual = true;
        alertaMora = 'Tienes saldo pendiente, revise la pestaña financiera';
      }
    }

    const carga = {
      sub: usuario.id,
      correo: usuario.correo,
      rol: usuario.rol,
    };

    const tokenAcceso = await this.jwtService.signAsync(carga);

    return {
      tokenAcceso,
      usuario: {
        id: usuario.id,
        correo: usuario.correo,
        nombreCompleto: usuario.nombreCompleto,
        rol: usuario.rol,
        estadoOperativo: usuario.estadoOperativo,
      },
      tieneMoraAnioActual,
      alertaMora,
    };
  }
}