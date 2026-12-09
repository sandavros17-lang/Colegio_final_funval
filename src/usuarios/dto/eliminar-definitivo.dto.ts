import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class EliminarDefinitivoDto {
  @ApiProperty({
    example: true,
    description: 'Debe ser true para confirmar el borrado definitivo',
  })
  @IsBoolean()
  confirmarBorradoDefinitivo: boolean;
}