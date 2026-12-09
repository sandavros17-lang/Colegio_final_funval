import { ApiProperty } from '@nestjs/swagger';
import { DiaSemana, FranjaHoraria } from '@prisma/client';
import { IsEnum, IsUUID } from 'class-validator';

export class AsignarBloqueHorarioDto {
  @ApiProperty()
  @IsUUID()
  grupoId: string;

  @ApiProperty({ enum: DiaSemana, example: DiaSemana.LUNES })
  @IsEnum(DiaSemana)
  diaSemana: DiaSemana;

  @ApiProperty({
    enum: FranjaHoraria,
    example: FranjaHoraria.BLOQUE_0730_0930,
  })
  @IsEnum(FranjaHoraria)
  franjaHoraria: FranjaHoraria;
}