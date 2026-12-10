import { ApiProperty } from '@nestjs/swagger';
import { DiaSemana, FranjaHoraria } from '@prisma/client';
import { IsEnum, IsInt, Min } from 'class-validator';

export class AsignarBloqueHorarioDto {
  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  grupoId: number;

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