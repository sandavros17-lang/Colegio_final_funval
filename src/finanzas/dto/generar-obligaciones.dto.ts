import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsNumber, IsUUID, Min } from 'class-validator';

export class GenerarObligacionesDto {
  @ApiProperty()
  @IsUUID()
  estudianteId: string;

  @ApiProperty({ example: 2026 })
  @IsInt()
  @Min(2020)
  anioEscolar: number;

  @ApiProperty({ example: 250000 })
  @IsNumber()
  @Min(0)
  montoMatricula: number;

  @ApiProperty({ example: 180000 })
  @IsNumber()
  @Min(0)
  mensualidadBase: number;
}