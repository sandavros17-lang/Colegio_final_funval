import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString, MinLength } from 'class-validator';

export class IniciarSesionDto {
  @ApiProperty({ example: 'estudiante@colegio.edu.co' })
  @IsEmail()
  correo: string;

  @ApiProperty({ example: 'ClaveSegura123' })
  @IsString()
  @IsNotEmpty()
  @MinLength(6)
  contrasena: string;
}