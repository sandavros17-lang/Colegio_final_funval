import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { MetodoPago } from '@prisma/client';
import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';

export class RegistrarPagoDto {
  @ApiProperty()
  @IsUUID()
  obligacionId: string;

  @ApiProperty({ example: 180000 })
  @IsNumber()
  @Min(0.01)
  montoPagado: number;

  @ApiProperty({
    enum: MetodoPago,
    example: MetodoPago.TRANSFERENCIA_ELECTRONICA,
  })
  @IsEnum(MetodoPago)
  metodoPago: MetodoPago;

  @ApiPropertyOptional({ example: 'TXN-987654321' })
  @IsOptional()
  @IsString()
  referenciaExterna?: string;

  @ApiPropertyOptional({ example: 'Pago registrado en caja' })
  @IsOptional()
  @IsString()
  observacion?: string;
}