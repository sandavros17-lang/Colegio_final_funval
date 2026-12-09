import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CategoriaActividad } from '@prisma/client';
import {
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

export class CrearTareaDto {
  @ApiProperty()
  @IsUUID()
  grupoId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  periodoId?: string;

  @ApiProperty({ example: 'Taller de Ecuaciones Lineales' })
  @IsString()
  @IsNotEmpty()
  titulo: string;

  @ApiPropertyOptional({ example: 'Resolver ejercicios del capitulo 3' })
  @IsOptional()
  @IsString()
  descripcion?: string;

  @ApiProperty({
    enum: CategoriaActividad,
    example: CategoriaActividad.TALLER,
  })
  @IsEnum(CategoriaActividad)
  categoria: CategoriaActividad;

  @ApiProperty({
    example: 25,
    description: 'Porcentaje de peso dentro del periodo (maximo acumulado 100%)',
  })
  @IsNumber()
  @Min(1)
  @Max(100)
  porcentaje: number;

  @ApiProperty({ example: '2026-03-15T23:59:59.000Z' })
  @IsDateString()
  fechaEntrega: string;
}