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
import { EstadoActivoGuard } from '../auth/estado-activo.guard';
import { Roles } from '../auth/roles.decorador';
import { RolesGuard } from '../auth/roles.guard';
import { AcademicoService } from './academico.service';
import { ActualizarFechasPeriodoDto } from './dto/actualizar-fechas-periodo.dto';
import { CrearMateriaDto } from './dto/crear-materia.dto';
import { CrearGrupoDto } from './dto/crear-grupo.dto';
import { AsignarBloqueHorarioDto } from './dto/asignar-bloque-horario.dto';
import { MatricularEstudianteDto } from './dto/matricular-estudiante.dto';
import { ActualizarMateriaDto } from './dto/actualizar-materia.dto';
import { ActualizarGrupoDto } from './dto/actualizar-grupo.dto';
import { ActualizarHorarioDto } from './dto/actualizar-horario.dto';
import { ActualizarMatriculaDto } from './dto/actualizar-matricula.dto';

@ApiTags('Academico')
@ApiBearerAuth()
@Controller('academico')
@UseGuards(JwtAutenticacionGuard, RolesGuard, EstadoActivoGuard)
export class AcademicoController {
  constructor(private readonly academicoService: AcademicoService) {}

  @Post('periodos/:anio/inicializar')
  @Roles(RolUsuario.RECTOR, RolUsuario.COORDINADOR)
  @ApiOperation({
    summary: 'Crear los 2 semestres academicos (SEMESTRE_A y SEMESTRE_B) del ano',
  })
  inicializarPeriodos(@Param('anio', ParseIntPipe) anio: number) {
    return this.academicoService.inicializarSemestres(anio);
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
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ActualizarFechasPeriodoDto,
  ) {
    return this.academicoService.actualizarFechasPeriodo(id, dto);
  }

  @Post('materias')
  @Roles(RolUsuario.RECTOR, RolUsuario.COORDINADOR)
  @ApiOperation({
    summary: 'Crear materia (2, 3 o 4 creditos a $100.000 COP por credito)',
  })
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
  @ApiOperation({ summary: 'Listar materias y grupos disponibles' })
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
      'Asignar bloque matutino (lunes-viernes, sin cruces, max 10 por grupo)',
  })
  asignarHorario(@Body() dto: AsignarBloqueHorarioDto) {
    return this.academicoService.asignarBloqueHorario(dto);
  }

  @Post('matriculas')
  @Roles(RolUsuario.RECTOR, RolUsuario.COORDINADOR, RolUsuario.ESTUDIANTE)
  @ApiOperation({
    summary:
      'Inscribir estudiante en grupo/materia (hasta 20 creditos, sin mora ni cruce de horario)',
  })
  matricular(@Body() dto: MatricularEstudianteDto, @Req() peticion: any) {
    const payload =
      peticion.user.rol === RolUsuario.ESTUDIANTE
        ? { ...dto, estudianteId: peticion.user.usuarioId }
        : dto;
    return this.academicoService.matricularEstudiante(payload);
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

@Patch('materias/:id')
@Roles(RolUsuario.RECTOR, RolUsuario.COORDINADOR)
@ApiOperation({ summary: 'Editar una materia existente' })
actualizarMateria(
@Param('id', ParseIntPipe) id: number,
@Body() dto: ActualizarMateriaDto,
) {
  return this.academicoService.actualizarMateria(id, dto);
}

@Patch('grupos/:id')
  @Roles(RolUsuario.RECTOR, RolUsuario.COORDINADOR)
  @ApiOperation({ summary: 'Editar un grupo existente' })
  actualizarGrupo(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ActualizarGrupoDto,
  ) {
    return this.academicoService.actualizarGrupo(id, dto);
  }

  @Patch('horarios/:id')
  @Roles(RolUsuario.RECTOR, RolUsuario.COORDINADOR)
  @ApiOperation({ summary: 'Editar un bloque de horario existente' })
  actualizarHorario(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ActualizarHorarioDto,
  ) {
    return this.academicoService.actualizarHorario(id, dto);
  }

  @Patch('matriculas/:id')
  @Roles(RolUsuario.RECTOR, RolUsuario.COORDINADOR)
  @ApiOperation({ summary: 'Editar una matricula existente' })
  actualizarMatricula(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ActualizarMatriculaDto,
  ) {
    return this.academicoService.actualizarMatricula(id, dto);
  }

  @Get('grupos')
  @Roles(
    RolUsuario.RECTOR,
    RolUsuario.COORDINADOR,
    RolUsuario.MAESTRO,
    RolUsuario.ESTUDIANTE,
  )
  @ApiOperation({ summary: 'Listar grupos creados con materia, periodo, maestro y horarios' })
  listarGrupos() {
    return this.academicoService.listarGrupos();
  }
}