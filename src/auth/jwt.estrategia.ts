import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { EstadoOperativo, RolUsuario } from '@prisma/client';

export interface CargaTokenJwt {
  sub: string;
  correo: string;
  rol: RolUsuario;
  estadoOperativo?: EstadoOperativo;
}

@Injectable()
export class JwtEstrategia extends PassportStrategy(Strategy) {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET || 'secreto_sgaf_2026',
    });
  }

  // El retorno queda disponible en req.user dentro de controladores y guards
  async validate(carga: CargaTokenJwt) {
    return {
      usuarioId: carga.sub,
      correo: carga.correo,
      rol: carga.rol,
      estadoOperativo: carga.estadoOperativo,
    };
  }
}