import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RolUsuario } from '@prisma/client';
import { JwtAutenticacionGuard } from '../auth/jwt-autenticacion.guard';
import { Roles } from '../auth/roles.decorador';
import { RolesGuard } from '../auth/roles.guard';
import { AcademicoService } from './academico.service';
import { ActualizarFechasPeriodoDto } from './dto/actualizar-fechas-periodo.dto';
import { CrearMateriaDto } from './dto/crear-materia.dto';
import { CrearGrupoDto } from './dto/crear-grupo.dto';
import { AsignarBloqueHorarioDto } from './dto/asignar-bloque-horario.dto';
import { MatricularEstudianteDto } from './dto/matricular-estudiante.dto';

@ApiTags('Academico')
@ApiBearerAuth()
@Controller('academico')
@UseGuards(JwtAutenticacionGuard, RolesGuard)
export class AcademicoController {
  constructor(private readonly academicoService: AcademicoService) {}

  @Post('periodos/:anio/inicializar')
  @Roles(RolUsuario.RECTOR, RolUsuario.COORDINADOR)
  @ApiOperation({
    summary: 'Crear los 4 periodos academicos de un ano escolar',
  })
  inicializarPeriodos(@Param('anio', ParseIntPipe) anio: number) {
    return this.academicoService.inicializarCuatroPeriodos(anio);
  }

  @Get('periodos')
  @Roles(
    RolUsuario.RECTOR,
    RolUsuario.COORDINADOR,
    RolUsuario.MAESTRO,
    RolUsuario.ESTUDIANTE,
  )
  @ApiOperation({ summary: 'Listar periodos academicos' })
  listarPeriodos() {
    return this.academicoService.listarPeriodos();
  }

  @Patch('periodos/:id/fechas')
  @Roles(RolUsuario.RECTOR, RolUsuario.COORDINADOR)
  @ApiOperation({
    summary: 'Editar unicamente las fechas de inicio y fin de un periodo',
  })
  actualizarFechas(
    @Param('id') id: string,
    @Body() dto: ActualizarFechasPeriodoDto,
  ) {
    return this.academicoService.actualizarFechasPeriodo(id, dto);
  }

  @Post('materias')
  @Roles(RolUsuario.RECTOR, RolUsuario.COORDINADOR)
  @ApiOperation({ summary: 'Crear materia y definir costos por grado' })
  crearMateria(@Body() dto: CrearMateriaDto) {
    return this.academicoService.crearMateria(dto);
  }

  @Get('materias')
  @Roles(
    RolUsuario.RECTOR,
    RolUsuario.COORDINADOR,
    RolUsuario.MAESTRO,
    RolUsuario.ESTUDIANTE,
  )
  @ApiOperation({ summary: 'Listar materias disponibles' })
  listarMaterias() {
    return this.academicoService.listarMaterias();
  }

  @Post('grupos')
  @Roles(RolUsuario.RECTOR, RolUsuario.COORDINADOR)
  @ApiOperation({
    summary: 'Crear grupo y asignar maestro (maximo 25 estudiantes)',
  })
  crearGrupo(@Body() dto: CrearGrupoDto) {
    return this.academicoService.crearGrupo(dto);
  }

  @Post('horarios')
  @Roles(RolUsuario.RECTOR, RolUsuario.COORDINADOR)
  @ApiOperation({
    summary:
      'Asignar bloque de 2 horas (lunes-viernes, sin cruces, max 10 por grupo)',
  })
  asignarHorario(@Body() dto: AsignarBloqueHorarioDto) {
    return this.academicoService.asignarBloqueHorario(dto);
  }

  @Post('matriculas')
  @Roles(RolUsuario.RECTOR, RolUsuario.COORDINADOR)
  @ApiOperation({
    summary:
      'Matricular estudiante con matricula completa, sin mora y sin cruce de horario',
  })
  matricular(@Body() dto: MatricularEstudianteDto) {
    return this.academicoService.matricularEstudiante(dto);
  }

  @Get('mi-horario')
  @Roles(RolUsuario.ESTUDIANTE)
  @ApiOperation({
    summary: 'Consultar el horario asignado al estudiante autenticado',
  })
  consultarMiHorario(@Req() peticion: any) {
    return this.academicoService.consultarHorarioEstudiante(
      peticion.user.usuarioId,
    );
  }
}