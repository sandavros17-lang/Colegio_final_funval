import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class CrearGrupoDto {
  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  periodoId: number;

  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  materiaId: number;

  @ApiProperty({ example: 2 })
  @IsInt()
  @Min(1)
  maestroId: number;

  @ApiProperty({ example: '8A' })
  @IsString()
  @IsNotEmpty()
  codigoGrupo: string;

  @ApiPropertyOptional({ example: 25, default: 25 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(25)
  cupoMaximo?: number;
}