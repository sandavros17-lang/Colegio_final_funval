import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  UseGuards,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RolUsuario } from '@prisma/client';
import { JwtAutenticacionGuard } from '../auth/jwt-autenticacion.guard';
import { EstadoActivoGuard } from '../auth/estado-activo.guard';
import { Roles } from '../auth/roles.decorador';
import { RolesGuard } from '../auth/roles.guard';
import { AulaVirtualService } from './aula-virtual.service';
import { CrearTareaDto } from './dto/crear-tarea.dto';
import { RegistrarEntregaDto } from './dto/registrar-entrega.dto';
import { CalificarEntregaDto } from './dto/calificar-entrega.dto';
import { EliminarCalificacionDto } from './dto/eliminar-calificacion.dto';
import { ActualizarTareaDto } from './dto/actualizar-tarea.dto';

@ApiTags('Aula Virtual')
@ApiBearerAuth()
@Controller('aula-virtual')
@UseGuards(JwtAutenticacionGuard, EstadoActivoGuard, RolesGuard)
export class AulaVirtualController {
  constructor(private readonly aulaVirtualService: AulaVirtualService) {}

  @Post('tareas')
  @Roles(RolUsuario.MAESTRO, RolUsuario.COORDINADOR, RolUsuario.RECTOR)
  @ApiOperation({
    summary:
      'Crear tarea/evaluacion (maximo 10 por periodo, pesos hasta 100%, categorias definidas)',
  })
  crearTarea(@Body() dto: CrearTareaDto, @Req() peticion: any) {
    return this.aulaVirtualService.crearTarea(
      dto,
      Number(peticion.user.usuarioId),
      peticion.user.rol,
    );
  }

  @Post('tareas/:tareaId/entregas')
  @Roles(RolUsuario.ESTUDIANTE)
  @ApiOperation({
    summary: 'Registrar o actualizar entrega de tarea (enlace, archivo o texto)',
  })
  registrarEntrega(
    @Param('tareaId', ParseIntPipe) tareaId: number,
    @Body() dto: RegistrarEntregaDto,
    @Req() peticion: any,
  ) {
    return this.aulaVirtualService.registrarEntrega(
      tareaId,
      Number(peticion.user.usuarioId),
      dto,
    );
  }

  @Patch('entregas/:entregaId/calificar')
  @Roles(RolUsuario.MAESTRO, RolUsuario.COORDINADOR, RolUsuario.RECTOR)
  @ApiOperation({
    summary:
      'Calificar o editar nota (0.0 a 5.0) con trazabilidad de quien califica o edita',
  })
  calificarEntrega(
    @Param('entregaId', ParseIntPipe) entregaId: number,
    @Body() dto: CalificarEntregaDto,
    @Req() peticion: any,
  ) {
    return this.aulaVirtualService.calificarOEditarEntrega(
      entregaId,
      dto,
      Number(peticion.user.usuarioId),
      peticion.user.rol,
    );
  }

  @Post('tareas/:tareaId/estudiantes/:estudianteId/cero-por-no-entrega')
  @Roles(RolUsuario.MAESTRO, RolUsuario.COORDINADOR, RolUsuario.RECTOR)
  @ApiOperation({
    summary: 'Registrar nota 0.0 cuando el estudiante no realizo la entrega',
  })
  registrarCero(
    @Param('tareaId', ParseIntPipe) tareaId: number,
    @Param('estudianteId', ParseIntPipe) estudianteId: number,
    @Req() peticion: any,
  ) {
    return this.aulaVirtualService.registrarCeroPorNoEntrega(
      tareaId,
      estudianteId,
      Number(peticion.user.usuarioId),
      peticion.user.rol,
    );
  }

  @Delete('entregas/:entregaId/calificacion')
  @Roles(RolUsuario.MAESTRO, RolUsuario.COORDINADOR, RolUsuario.RECTOR)
  @ApiOperation({
    summary: 'Eliminar calificacion mediante borrado logico (soft delete)',
  })
  eliminarCalificacion(
    @Param('entregaId', ParseIntPipe) entregaId: number,
    @Body() dto: EliminarCalificacionDto,
    @Req() peticion: any,
  ) {
    return this.aulaVirtualService.eliminarCalificacionSoft(
      entregaId,
      Number(peticion.user.usuarioId),
      peticion.user.rol,
      dto.motivoCambio,
    );
  }

  @Get('definitiva-anual/:estudianteId/:anio')
  @Roles(
    RolUsuario.RECTOR,
    RolUsuario.COORDINADOR,
    RolUsuario.MAESTRO,
    RolUsuario.ESTUDIANTE,
  )
  @ApiOperation({
    summary: 'Consultar definitiva anual y desglose por periodo',
  })
  definitivaAnual(
    @Param('estudianteId', ParseIntPipe) estudianteId: number,
    @Param('anio', ParseIntPipe) anio: number,
  ) {
    return this.aulaVirtualService.calcularDefinitivaAnual(estudianteId, anio);
  }

  @Patch('tareas/:id')
  @Roles(RolUsuario.MAESTRO, RolUsuario.COORDINADOR, RolUsuario.RECTOR)
  @ApiOperation({ summary: 'Editar una tarea o evaluacion existente' })
  actualizarTarea(
  @Param('id', ParseIntPipe) id: number,
  @Body() dto: ActualizarTareaDto,
) {
  return this.aulaVirtualService.actualizarTarea(id, dto);
}

@Get('definitiva-semestral/:estudianteId/:anio')
  @ApiOperation({
    summary:
      'Consultar nota definitiva por materia dentro del semestre o periodo',
  })
  consultarDefinitivaSemestral(
    @Param('estudianteId', ParseIntPipe) estudianteId: number,
    @Param('anio', ParseIntPipe) anio: number,
    @Query('numeroPeriodo') numeroPeriodo?: string,
    @Query('semestre') semestre?: string,
  ) {
    const periodoNum =
      numeroPeriodo !== undefined && numeroPeriodo !== ''
        ? Number(numeroPeriodo)
        : undefined;

    return this.aulaVirtualService.consultarDefinitivaSemestral(
      estudianteId,
      anio,
      periodoNum,
      semestre,
    );
  }

  @Get('mis-tareas')
  @ApiOperation({
    summary: 'Consultar tareas del estudiante con su entrega y retroalimentacion',
  })
  consultarMisTareas(
    @Req() peticion: any,
    @Query('estudianteId') estudianteIdQuery?: string,
  ) {
    const rol = peticion.user?.rol;
    const usuarioAutenticadoId = Number(
      peticion.user?.usuarioId ?? peticion.user?.sub ?? peticion.user?.id,
    );

    const objetivoId =
      (rol === RolUsuario.RECTOR || rol === RolUsuario.COORDINADOR) &&
      estudianteIdQuery
        ? Number(estudianteIdQuery)
        : usuarioAutenticadoId;

    return this.aulaVirtualService.consultarTareasEstudianteConRetroalimentacion(
      objetivoId,
    );
  }
}