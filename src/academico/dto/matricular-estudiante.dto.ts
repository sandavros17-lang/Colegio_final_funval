import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class MatricularEstudianteDto {
  @ApiProperty()
  @IsUUID()
  estudianteId: string;

  @ApiProperty()
  @IsUUID()
  grupoId: string;
}