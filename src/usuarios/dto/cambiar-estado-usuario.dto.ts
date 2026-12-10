import { ApiProperty } from '@nestjs/swagger';
import { EstadoOperativo } from '@prisma/client';
import { IsEnum } from 'class-validator';

export class CambiarEstadoUsuarioDto {
  @ApiProperty({
    enum: [EstadoOperativo.ACTIVO, EstadoOperativo.INACTIVO],
    example: EstadoOperativo.INACTIVO,
  })
  @IsEnum(EstadoOperativo)
  estadoOperativo: EstadoOperativo;
}