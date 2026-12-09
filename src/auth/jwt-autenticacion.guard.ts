import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

// Usa la estrategia 'jwt' registrada con PassportStrategy
@Injectable()
export class JwtAutenticacionGuard extends AuthGuard('jwt') {}