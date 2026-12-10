import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { EstadoOperativo } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class EstadoActivoGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user || !user.usuarioId) {
      return false;
    }

    const usuarioDb = await this.prisma.usuario.findUnique({
      where: { id: user.usuarioId },
      select: { estadoOperativo: true },
    });

    if (!usuarioDb) {
      throw new ForbiddenException('Usuario no encontrado');
    }

    if (usuarioDb.estadoOperativo === EstadoOperativo.INACTIVO) {
      throw new ForbiddenException('Tu cuenta esta inactiva');
    }

    if (usuarioDb.estadoOperativo === EstadoOperativo.PENDIENTE_APROBACION) {
      throw new ForbiddenException(
        'Tu matricula esta pendiente de aprobacion. Solo puedes consultar y pagar tu matricula en el modulo financiero.',
      );
    }

    if (usuarioDb.estadoOperativo === EstadoOperativo.SUSPENDIDO_MORA) {
      throw new ForbiddenException(
        'Cuenta inactiva por mora. Ponte al dia en el modulo financiero para habilitar tus funciones.',
      );
    }

    return true;
  }
}