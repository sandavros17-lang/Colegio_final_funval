import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { JwtEstrategia } from './jwt.estrategia';
import { EstadoActivoGuard } from './estado-activo.guard';

@Module({
  imports: [
    PassportModule,
    JwtModule.register({
      secret: process.env.JWT_SECRET || 'clave_secreta_segura_sgaf',
      signOptions: { expiresIn: '12h' },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtEstrategia, EstadoActivoGuard],
  exports: [AuthService, EstadoActivoGuard],
})
export class AuthModule {}