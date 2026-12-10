import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsUUID,
  Min,
} from 'class-validator';

export type TipoSemestreDto = 'SEMESTRE_A' | 'SEMESTRE_B';

export class GenerarObligacionesDto {
  @ApiProperty()
  @IsUUID()
  estudianteId: string;

  @ApiProperty({ example: 2026 })
  @IsInt()
  @Min(2020)
  anioEscolar: number;

  @ApiPropertyOptional({
    enum: ['SEMESTRE_A', 'SEMESTRE_B'],
    example: 'SEMESTRE_A',
    default: 'SEMESTRE_A',
  })
  @IsOptional()
  @IsIn(['SEMESTRE_A', 'SEMESTRE_B'])
  tipoSemestre?: TipoSemestreDto;

  @ApiPropertyOptional({ example: 500000, default: 500000 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  montoMatricula?: number;

  @ApiPropertyOptional({
    example: 300000,
    description:
      'Si no se envía, se calcula como (totalCreditosInscritos * 100000) / 4',
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  mensualidadBase?: number;
}