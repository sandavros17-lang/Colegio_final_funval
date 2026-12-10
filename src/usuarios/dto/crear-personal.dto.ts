import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { RolUsuario } from '@prisma/client';
import {
  IsDateString,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MinLength,
  ValidateIf,
} from 'class-validator';

export class CrearPersonalDto {
 @ApiProperty({ example: '1000000002' })
 @IsString()
 @IsNotEmpty()
 numeroDocumentoIdentidad: string;

  @ApiProperty({ example: 'docente@colegio.edu.co' })
  @IsEmail()
  correo: string;

  @ApiProperty({ example: 'ClavePersonal123' })
  @IsString()
  @IsNotEmpty()
  @MinLength(6)
  contrasena: string;

  @ApiProperty({ example: 'Laura Sofia Gomez' })
  @IsString()
  @IsNotEmpty()
  nombreCompleto: string;

  @ApiProperty({ example: '3154445566' })
  @IsString()
  @IsNotEmpty()
  telefono: string;

  @ApiProperty({ example: 'Carrera 5 # 12-30' })
  @IsString()
  @IsNotEmpty()
  direccion: string;

  @ApiProperty({
    enum: [RolUsuario.RECTOR, RolUsuario.COORDINADOR, RolUsuario.MAESTRO],
    example: RolUsuario.MAESTRO,
  })
  @IsEnum(RolUsuario)
  rol: RolUsuario;

  @ApiPropertyOptional({ example: 'Matematicas' })
  @ValidateIf((o) => o.rol === RolUsuario.MAESTRO)
  @IsString()
  @IsNotEmpty()
  especialidad?: string;

  @ApiPropertyOptional({ example: '2026-01-20' })
  @ValidateIf((o) => o.rol === RolUsuario.MAESTRO)
  @IsDateString()
  fechaContratacion?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notaInterna?: string;
}