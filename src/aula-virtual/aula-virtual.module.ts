import { Module } from '@nestjs/common';
import { AulaVirtualController } from './aula-virtual.controller';
import { AulaVirtualService } from './aula-virtual.service';

@Module({
  controllers: [AulaVirtualController],
  providers: [AulaVirtualService],
  exports: [AulaVirtualService],
})
export class AulaVirtualModule {}