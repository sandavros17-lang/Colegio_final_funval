import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthService } from './auth.service';
import { JwtEstrategia } from './jwt.estrategia';
import { JwtAutenticacionGuard } from './jwt-autenticacion.guard';
import { RolesGuard } from './roles.guard';

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.register({
      secret: process.env.JWT_SECRETO || 'clave_secreta_segura_sgaf',
      signOptions: {
        expiresIn: (process.env.JWT_EXPIRACION || '1d') as any,
      },
    }),
  ],
  providers: [AuthService, JwtEstrategia, JwtAutenticacionGuard, RolesGuard],
  exports: [AuthService, JwtAutenticacionGuard, RolesGuard, JwtModule],
})
export class AuthModule {}