import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class CalificarEntregaDto {
  @ApiProperty({
    example: 4.5,
    description: 'Calificacion en escala de 0.0 a 5.0',
  })
  @IsNumber()
  @Min(0)
  @Max(5)
  nota: number;

  @ApiPropertyOptional({ example: 'Buen desarrollo y claridad en el procedimiento' })
  @IsOptional()
  @IsString()
  retroalimentacion?: string;

  @ApiPropertyOptional({
    example: 'Ajuste por revision de criterio en el punto 2',
  })
  @IsOptional()
  @IsString()
  motivoCambio?: string;
}   