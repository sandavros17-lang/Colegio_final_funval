import {
  Body,
  Controller,
  Delete,
  Param,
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
import { UsuariosService } from './usuarios.service';
import { RegistrarPostulanteDto } from './dto/registrar-postulante.dto';
import { CrearPersonalDto } from './dto/crear-personal.dto';
import { EliminarDefinitivoDto } from './dto/eliminar-definitivo.dto';

@ApiTags('Usuarios')
@Controller('usuarios')
export class UsuariosController {
  constructor(private readonly usuariosService: UsuariosService) {}

  @Post('postulantes/registro')
  @ApiOperation({
    summary: 'Registro publico de postulante (queda pendiente de aprobacion)',
  })
  registrarPostulante(@Body() dto: RegistrarPostulanteDto) {
    return this.usuariosService.registrarPostulante(dto);
  }

  @Post('personal')
  @ApiBearerAuth()
  @UseGuards(JwtAutenticacionGuard, RolesGuard)
  @Roles(RolUsuario.RECTOR, RolUsuario.COORDINADOR)
  @ApiOperation({
    summary: 'Crear cuentas para RECTOR, COORDINADOR o MAESTRO',
  })
  crearPersonal(@Body() dto: CrearPersonalDto, @Req() peticion: any) {
    return this.usuariosService.crearPersonal(dto, peticion.user.rol);
  }

  @Patch(':id/aprobar-ingreso')
  @ApiBearerAuth()
  @UseGuards(JwtAutenticacionGuard, RolesGuard)
  @Roles(RolUsuario.RECTOR, RolUsuario.COORDINADOR)
  @ApiOperation({
    summary: 'Aprobar ingreso del estudiante si tiene matricula pagada o completa',
  })
  aprobarIngreso(@Param('id') id: string) {
    return this.usuariosService.aprobarIngresoEstudiante(id);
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
    @Param('id') id: string,
    @Body() dto: EliminarDefinitivoDto,
  ) {
    return this.usuariosService.solicitarBorradoDefinitivo(
      id,
      dto.confirmarBorradoDefinitivo,
    );
  }
}