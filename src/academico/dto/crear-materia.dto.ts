import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class CrearMateriaDto {
  @ApiProperty({ example: 'MAT-801' })
  @IsString()
  @IsNotEmpty()
  codigo: string;

  @ApiProperty({ example: 'Algebra Basica' })
  @IsString()
  @IsNotEmpty()
  nombre: string;

  @ApiProperty({ example: 'SEMESTRE_A' })
  @IsString()
  @IsNotEmpty()
  grado: string;

  @ApiPropertyOptional({ example: 3, enum: [2, 3, 4], default: 3 })
  @IsOptional()
  @IsInt()
  @IsIn([2, 3, 4])
  creditos?: number;

  @ApiPropertyOptional({ example: 500000 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  matriculaAnual?: number;

  @ApiPropertyOptional({ example: 300000 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  mensualidadGrado?: number;
}