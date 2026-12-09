import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class EliminarCalificacionDto {
  @ApiPropertyOptional({
    example: 'Calificacion anulada por duplicidad en el registro',
  })
  @IsOptional()
  @IsString()
  motivoCambio?: string;
}