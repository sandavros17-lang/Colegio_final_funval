import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

export class MatricularEstudianteDto {
  @ApiPropertyOptional({
    description:
      'Requerido para RECTOR/COORDINADOR; si es ESTUDIANTE se toma del token',
  })
  @IsOptional()
  @IsUUID()
  estudianteId?: string;

  @ApiProperty()
  @IsUUID()
  grupoId: string;
}