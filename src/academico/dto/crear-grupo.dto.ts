import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

export class CrearGrupoDto {
  @ApiProperty()
  @IsUUID()
  periodoId: string;

  @ApiProperty()
  @IsUUID()
  materiaId: string;

  @ApiProperty()
  @IsUUID()
  maestroId: string;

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