import { PartialType } from '@nestjs/swagger';
import { AsignarBloqueHorarioDto } from './asignar-bloque-horario.dto';

export class ActualizarHorarioDto extends PartialType(
  AsignarBloqueHorarioDto,
) {}