import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class AuditoriaInterceptor implements NestInterceptor {
  constructor(private readonly prisma: PrismaService) {}

  intercept(
    contexto: ExecutionContext,
    siguiente: CallHandler,
  ): Observable<unknown> {
    const peticion = contexto.switchToHttp().getRequest();
    const metodoHttp: string = peticion.method;
    const ruta: string = peticion.originalUrl || peticion.url;
    const rawUsuarioId: string | number | undefined = peticion.user?.usuarioId;

    const metodosAuditables = ['POST', 'PATCH', 'PUT', 'DELETE'];

    return siguiente.handle().pipe(
      tap(async (respuesta) => {
        if (!metodosAuditables.includes(metodoHttp)) {
          return;
        }

        const registroId =
          respuesta && typeof respuesta === 'object' && 'id' in respuesta
            ? String((respuesta as { id: unknown }).id)
            : peticion.params?.id !== undefined && peticion.params?.id !== null
              ? String(peticion.params.id)
              : null;

        const parsedUsuarioId =
          rawUsuarioId !== undefined &&
          rawUsuarioId !== null &&
          String(rawUsuarioId).trim() !== ''
            ? Number(rawUsuarioId)
            : null;

        const usuarioId =
          parsedUsuarioId !== null && !Number.isNaN(parsedUsuarioId)
            ? parsedUsuarioId
            : null;

        try {
          await this.prisma.registroAuditoria.create({
            data: {
              usuarioId,
              metodoHttp,
              ruta,
              entidad: this.extraerEntidad(ruta),
              registroId,
              detalle: `Operacion ${metodoHttp} ejecutada en ${ruta}`,
            },
          });
        } catch {
          // Evita interrumpir la respuesta si falla el registro secundario
        }
      }),
    );
  }

  private extraerEntidad(ruta: string): string {
    const segmentos = ruta.split('?')[0].split('/').filter(Boolean);
    return segmentos[0] || 'sistema';
  }
}