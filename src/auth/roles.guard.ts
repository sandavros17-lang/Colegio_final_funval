// src/auth/roles.guard.ts
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolUsuario } from '@prisma/client';
import { CLAVE_ROLES } from './roles.decorador';
import { ES_RUTA_PUBLICA } from './publico.decorador';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(contexto: ExecutionContext): boolean {
    const esPublica = this.reflector.getAllAndOverride<boolean>(
      ES_RUTA_PUBLICA,
      [contexto.getHandler(), contexto.getClass()],
    );

    if (esPublica) {
      return true;
    }

    const rolesPermitidos = this.reflector.getAllAndOverride<RolUsuario[]>(
      CLAVE_ROLES,
      [contexto.getHandler(), contexto.getClass()],
    );

    // Si la ruta no exige roles especificos, permite el paso
    if (!rolesPermitidos || rolesPermitidos.length === 0) {
      return true;
    }

    const peticion = contexto.switchToHttp().getRequest();
    const usuario = peticion.user;

    if (!usuario || !rolesPermitidos.includes(usuario.rol)) {
      throw new ForbiddenException(
        'No tienes permisos para acceder a este recurso',
      );
    }

    return true;
  }
}