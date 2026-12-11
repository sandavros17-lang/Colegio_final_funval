import { PartialType } from '@nestjs/swagger';
import { MatricularEstudianteDto } from './matricular-estudiante.dto';

export class ActualizarMatriculaDto extends PartialType(
  MatricularEstudianteDto,
) {}