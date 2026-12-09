import { ApiProperty } from '@nestjs/swagger';
import { IsDateString } from 'class-validator';

export class ActualizarFechasPeriodoDto {
  @ApiProperty({ example: '2026-02-02' })
  @IsDateString()
  fechaInicio: string;

  @ApiProperty({ example: '2026-04-10' })
  @IsDateString()
  fechaFin: string;
}