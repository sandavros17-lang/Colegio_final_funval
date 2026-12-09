import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class RegistrarEntregaDto {
  @ApiPropertyOptional({ example: 'https://drive.google.com/mi-entrega' })
  @IsOptional()
  @IsString()
  urlEntrega?: string;

  @ApiPropertyOptional({ example: 'solucion_taller_3.pdf' })
  @IsOptional()
  @IsString()
  archivoUrl?: string;

  @ApiPropertyOptional({ example: 'Entrega realizada a tiempo' })
  @IsOptional()
  @IsString()
  comentario?: string;
}