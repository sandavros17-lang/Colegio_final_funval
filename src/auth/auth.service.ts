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

    if (usuario.estadoOperativo === EstadoOperativo.INACTIVO) {
      throw new UnauthorizedException(
        'Tu cuenta se encuentra inactiva. Contacta a la institucion.',
      );
    }

    let estadoActual = usuario.estadoOperativo;
    let alertaMora: string | null = null;
    let tieneMora = false;
    let accesoRestringido: 'NINGUNO' | 'SOLO_PAGO_MATRICULA' | 'SOLO_PAGO' =
      'NINGUNO';

    if (usuario.rol === RolUsuario.ESTUDIANTE) {
      if (estadoActual === EstadoOperativo.PENDIENTE_APROBACION) {
        accesoRestringido = 'SOLO_PAGO_MATRICULA';
      } else {
        const hoy = new Date();
        const deudasVencidas = await this.prisma.obligacionFinanciera.findMany({
          where: {
            estudianteId: usuario.id,
            estado: {
              in: [EstadoObligacion.PENDIENTE, EstadoObligacion.VENCIDA],
            },
            fechaVencimiento: {
              lt: hoy,
            },
          },
        });

        if (deudasVencidas.length > 0) {
          tieneMora = true;
          alertaMora =
            'Cuenta suspendida por mora. Solo tienes acceso para realizar el pago pendiente y reactivar tu cuenta.';
          accesoRestringido = 'SOLO_PAGO';

          if (estadoActual !== EstadoOperativo.SUSPENDIDO_MORA) {
            await this.prisma.usuario.update({
              where: { id: usuario.id },
              data: { estadoOperativo: EstadoOperativo.SUSPENDIDO_MORA },
            });
            estadoActual = EstadoOperativo.SUSPENDIDO_MORA;
          }
        }
      }
    }

    const carga = {
      sub: usuario.id,
      correo: usuario.correo,
      rol: usuario.rol,
      estadoOperativo: estadoActual,
    };

    const tokenAcceso = await this.jwtService.signAsync(carga);

    return {
      tokenAcceso,
      usuario: {
        id: usuario.id,
        correo: usuario.correo,
        nombreCompleto: usuario.nombreCompleto,
        rol: usuario.rol,
        estadoOperativo: estadoActual,
      },
      accesoRestringido,
      tieneMora,
      alertaMora,
    };
  }
}