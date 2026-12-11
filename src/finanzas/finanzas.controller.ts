import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RolUsuario } from '@prisma/client';
import { JwtAutenticacionGuard } from '../auth/jwt-autenticacion.guard';
import { Publico } from '../auth/publico.decorador';
import { Roles } from '../auth/roles.decorador';
import { RolesGuard } from '../auth/roles.guard';
import { FinanzasService } from './finanzas.service';
import { GenerarObligacionesDto } from './dto/generar-obligaciones.dto';
import { RegistrarPagoDto } from './dto/registrar-pago.dto';

@ApiTags('Finanzas')
@ApiBearerAuth()
@Controller('finanzas')
@UseGuards(JwtAutenticacionGuard, RolesGuard)
export class FinanzasController {
  constructor(private readonly finanzasService: FinanzasService) {}

  @Post('obligaciones/plan-semestral')
  @Roles(RolUsuario.RECTOR)
  @ApiOperation({
    summary:
      'Generar matricula semestral ($500.000 COP) + 4 cuotas de creditos (Semestre A: feb-may; Semestre B: ago-nov)',
  })
  generarPlanSemestral(@Body() dto: GenerarObligacionesDto) {
    return this.finanzasService.generarPlanSemestralEstudiante(dto);
  }

  @Get('mi-estado')
  @Roles(RolUsuario.ESTUDIANTE)
  @ApiOperation({
    summary:
      'Consultar estado financiero exclusivamente del ano escolar en curso',
  })
  miEstado(@Req() peticion: any) {
    return this.finanzasService.consultarEstadoEstudianteAnioActual(
      peticion.user.usuarioId,
    );
  }

  @Post('pagos')
  @Roles(RolUsuario.RECTOR, RolUsuario.ESTUDIANTE)
  @ApiOperation({
    summary:
      'Registrar pago (transferencia, tarjeta o efectivo exclusivo del RECTOR)',
  })
  registrarPago(@Body() dto: RegistrarPagoDto, @Req() peticion: any) {
    return this.finanzasService.registrarPago(
      dto,
      peticion.user.usuarioId,
      peticion.user.rol,
    );
  }

  @Get('morosos')
  @Roles(RolUsuario.RECTOR)
  @ApiOperation({
    summary: 'Reporte de estudiantes en mora con recargos calculados (RECTOR)',
  })
  reporteMorosos() {
    return this.finanzasService.reporteMorososRector();
  }

  @Get('historial-multianual')
  @Roles(RolUsuario.RECTOR)
  @ApiOperation({
    summary: 'Historial financiero de varios anos (RECTOR)',
  })
  historialTodos() {
    return this.finanzasService.historialMultianualRector();
  }

  @Get('historial-multianual/:estudianteId')
  @Roles(RolUsuario.RECTOR)
  @ApiOperation({
    summary: 'Historial financiero multianual de un estudiante (RECTOR)',
  })
  historialPorEstudiante(
    @Param('estudianteId', ParseIntPipe) estudianteId: number,
  ) {
    return this.finanzasService.historialMultianualRector(estudianteId);
  }

  @Get('retorno-pago')
  @Publico()
  @ApiOperation({
    summary: 'Endpoint de retorno tras completar el flujo en MockPay',
  })
  retornoPago(
    @Query('referencia') referencia?: string,
    @Query('estado') estado?: string,
    @Query() query?: Record<string, any>,
  ) {
    return this.finanzasService.manejarRetornoMockPay({
      referencia,
      estado,
      query,
    });
  }

  @Post('webhook/mock-pay')
  @Publico()
  @ApiOperation({
    summary: 'Recibir confirmacion asincrona por webhook desde MockPay',
  })
  webhookMockPay(@Body() payload: Record<string, any>) {
    return this.finanzasService.procesarWebhookMockPay(payload);
  }
}