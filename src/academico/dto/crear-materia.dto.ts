import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsNumber, IsString, Min } from 'class-validator';

export class CrearMateriaDto {
  @ApiProperty({ example: 'MAT-801' })
  @IsString()
  @IsNotEmpty()
  codigo: string;

  @ApiProperty({ example: 'Algebra Basica' })
  @IsString()
  @IsNotEmpty()
  nombre: string;

  @ApiProperty({ example: 'OCTAVO' })
  @IsString()
  @IsNotEmpty()
  grado: string;

  @ApiProperty({ example: 250000 })
  @IsNumber()
  @Min(0)
  matriculaAnual: number;

  @ApiProperty({ example: 180000 })
  @IsNumber()
  @Min(0)
  mensualidadGrado: number;
}