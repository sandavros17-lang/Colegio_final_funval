import { APP_INTERCEPTOR } from '@nestjs/core';
import { Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module';
import { AuditoriaInterceptor } from './comun/interceptors/auditoria.interceptor';
import { AuthModule } from './auth/auth.module';
import { UsuariosModule } from './usuarios/usuarios.module';
import { AcademicoModule } from './academico/academico.module.js';
import { AulaVirtualModule } from './aula-virtual/aula-virtual.module';
import { FinanzasModule } from './finanzas/finanzas.module';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    UsuariosModule,
    AcademicoModule,
    AulaVirtualModule,
    FinanzasModule,
  ],
  providers: [
    {
      provide: APP_INTERCEPTOR,
      useClass: AuditoriaInterceptor,
    },
  ],
})
export class AppModule {}