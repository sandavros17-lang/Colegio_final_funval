import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';

export class RegistrarPostulanteDto {
  @ApiProperty({ example: 'postulante@correo.com' })
  @IsEmail()
  correo: string;

  @ApiProperty({ example: 'ClavePostulante123' })
  @IsString()
  @IsNotEmpty()
  @MinLength(6)
  contrasena: string;

  @ApiProperty({ example: 'Carlos Andres Perez' })
  @IsString()
  @IsNotEmpty()
  nombreCompleto: string;

  @ApiProperty({ example: '3001234567' })
  @IsString()
  @IsNotEmpty()
  telefono: string;

  @ApiProperty({ example: 'Calle 10 # 25-40' })
  @IsString()
  @IsNotEmpty()
  direccion: string;

  @ApiProperty({ example: 'SEMESTRE_1' })
  @IsString()
  @IsNotEmpty()
  grado: string;

  @ApiProperty({ example: 'MAT-2026-001' })
  @IsString()
  @IsNotEmpty()
  codigoMatricula: string;

  @ApiProperty({ example: 'Maria Perez' })
  @IsString()
  @IsNotEmpty()
  nombreAcudiente: string;

  @ApiProperty({ example: '3109876543' })
  @IsString()
  @IsNotEmpty()
  telefonoAcudiente: string;

  @ApiProperty({ example: 'https://docs.ejemplo.com/cedula-carlos.pdf' })
  @IsString()
  @IsNotEmpty()
  copiaDocumentoId: string;

  @ApiProperty({ example: 'https://docs.ejemplo.com/recibo-servicios.pdf' })
  @IsString()
  @IsNotEmpty()
  comprobanteDireccion: string;

  @ApiPropertyOptional({ example: 'https://docs.ejemplo.com/certificado-notas.pdf' })
  @IsOptional()
  @IsString()
  certificadoNotas?: string;
}