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
      peticion.user.usuarioId,
      peticion.user.rol,
    );
  }

  @Post('tareas/:tareaId/entregas')
  @Roles(RolUsuario.ESTUDIANTE)
  @ApiOperation({
    summary: 'Registrar o actualizar entrega de tarea (enlace, archivo o texto)',
  })
  registrarEntrega(
    @Param('tareaId') tareaId: string,
    @Body() dto: RegistrarEntregaDto,
    @Req() peticion: any,
  ) {
    return this.aulaVirtualService.registrarEntrega(
      tareaId,
      peticion.user.usuarioId,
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
    @Param('entregaId') entregaId: string,
    @Body() dto: CalificarEntregaDto,
    @Req() peticion: any,
  ) {
    return this.aulaVirtualService.calificarOEditarEntrega(
      entregaId,
      dto,
      peticion.user.usuarioId,
      peticion.user.rol,
    );
  }

  @Post('tareas/:tareaId/estudiantes/:estudianteId/cero-por-no-entrega')
  @Roles(RolUsuario.MAESTRO, RolUsuario.COORDINADOR, RolUsuario.RECTOR)
  @ApiOperation({
    summary: 'Registrar nota 0.0 cuando el estudiante no realizo la entrega',
  })
  registrarCero(
    @Param('tareaId') tareaId: string,
    @Param('estudianteId') estudianteId: string,
    @Req() peticion: any,
  ) {
    return this.aulaVirtualService.registrarCeroPorNoEntrega(
      tareaId,
      estudianteId,
      peticion.user.usuarioId,
      peticion.user.rol,
    );
  }

  @Delete('entregas/:entregaId/calificacion')
  @Roles(RolUsuario.MAESTRO, RolUsuario.COORDINADOR, RolUsuario.RECTOR)
  @ApiOperation({
    summary: 'Eliminar calificacion mediante borrado logico (soft delete)',
  })
  eliminarCalificacion(
    @Param('entregaId') entregaId: string,
    @Body() dto: EliminarCalificacionDto,
    @Req() peticion: any,
  ) {
    return this.aulaVirtualService.eliminarCalificacionSoft(
      entregaId,
      peticion.user.usuarioId,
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
    @Param('estudianteId') estudianteId: string,
    @Param('anio', ParseIntPipe) anio: number,
  ) {
    return this.aulaVirtualService.calcularDefinitivaAnual(estudianteId, anio);
  }
}