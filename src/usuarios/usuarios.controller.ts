import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { RolUsuario } from '@prisma/client';
import { JwtAutenticacionGuard } from '../auth/jwt-autenticacion.guard';
import { Roles } from '../auth/roles.decorador';
import { RolesGuard } from '../auth/roles.guard';
import { UsuariosService } from './usuarios.service';
import { RegistrarPostulanteDto } from './dto/registrar-postulante.dto';
import { CrearPersonalDto } from './dto/crear-personal.dto';
import { CambiarEstadoUsuarioDto } from './dto/cambiar-estado-usuario.dto';
import { EliminarDefinitivoDto } from './dto/eliminar-definitivo.dto';

@ApiTags('Usuarios')
@Controller('usuarios')
export class UsuariosController {
  constructor(private readonly usuariosService: UsuariosService) {}

  @Post('postulantes')
  @ApiOperation({
    summary: 'Registrar postulante e iniciar prematrícula semestral',
  })
  registrarPostulante(@Body() dto: RegistrarPostulanteDto) {
    return this.usuariosService.registrarPostulante(dto);
  }

  @Post('personal')
  @ApiBearerAuth()
  @UseGuards(JwtAutenticacionGuard, RolesGuard)
  @Roles(RolUsuario.RECTOR, RolUsuario.COORDINADOR)
  @ApiOperation({
    summary: 'Crear personal administrativo o docente (RECTOR / COORDINADOR)',
  })
  crearPersonal(@Body() dto: CrearPersonalDto) {
    return this.usuariosService.crearPersonal(dto, RolUsuario.RECTOR);
  }

  @Get()
  @ApiBearerAuth()
  @UseGuards(JwtAutenticacionGuard, RolesGuard)
  @Roles(RolUsuario.RECTOR, RolUsuario.COORDINADOR)
  @ApiQuery({ name: 'rol', enum: RolUsuario, required: false })
  @ApiOperation({ summary: 'Listar usuarios (opcionalmente filtrado por rol)' })
  listarUsuarios(@Query('rol') rol?: RolUsuario) {
    return this.usuariosService.listarUsuarios(rol);
  }

  @Patch(':id/aprobar-ingreso')
  @ApiBearerAuth()
  @UseGuards(JwtAutenticacionGuard, RolesGuard)
  @Roles(RolUsuario.RECTOR)
  @ApiOperation({
    summary: 'Aprobar ingreso de postulante con matrícula semestral pagada',
  })
  aprobarIngreso(@Param('id', ParseIntPipe) id: number) {
    return this.usuariosService.aprobarIngresoEstudiante(id);
  }

  @Patch(':id/estado')
  @ApiBearerAuth()
  @UseGuards(JwtAutenticacionGuard, RolesGuard)
  @Roles(RolUsuario.RECTOR)
  @ApiOperation({ summary: 'Cambiar estado operativo entre ACTIVO e INACTIVO' })
 cambiarEstado(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CambiarEstadoUsuarioDto,
  ) {
    return this.usuariosService.cambiarEstadoOperativo(
      id,
      dto.estadoOperativo,
    );
  }

  @Delete(':id/definitivo')
  @ApiBearerAuth()
  @UseGuards(JwtAutenticacionGuard, RolesGuard)
  @Roles(RolUsuario.RECTOR)
  @ApiOperation({
    summary:
      'Hard delete exclusivo del RECTOR (exige confirmarBorradoDefinitivo: true, o devuelve alerta)',
  })
  eliminarDefinitivo(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: EliminarDefinitivoDto,
  ) {
    return this.usuariosService.solicitarBorradoDefinitivo(
      id,
      dto.confirmarBorradoDefinitivo,
    );
  }

  @Patch(':id/estado-personal')
  @Roles(RolUsuario.RECTOR)
  cambiarEstadoPersonal(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CambiarEstadoUsuarioDto,
    @Req() req: any,
  ) {
    return this.usuariosService.cambiarEstadoPersonal(
      id,
      dto.estadoOperativo,
      req.user?.id ?? req.user?.sub,
    );
  }
}