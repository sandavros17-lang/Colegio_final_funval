import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, Min } from 'class-validator';

export class MatricularEstudianteDto {
  @ApiPropertyOptional({
    example: 3,
    description:
      'Requerido para RECTOR/COORDINADOR; si es ESTUDIANTE se toma del token',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  estudianteId?: number;

  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  grupoId: number;
}