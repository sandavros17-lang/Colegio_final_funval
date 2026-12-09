import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ConceptoObligacion,
  EstadoObligacion,
  EstadoValidacionPago,
  MetodoPago,
  RolUsuario,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { GenerarObligacionesDto } from './dto/generar-obligaciones.dto';
import { RegistrarPagoDto } from './dto/registrar-pago.dto';

const MESES_MENSUALIDAD = [2, 3, 4, 5, 6, 8, 9, 10, 11, 12];

@Injectable()
export class FinanzasService {
  constructor(private readonly prisma: PrismaService) {}

  calcularRecargoMora(
    montoBase: number,
    fechaVencimiento: Date,
    fechaReferencia: Date = new Date(),
  ): {
    porcentajeMora: number;
    montoMora: number;
    totalAPagar: number;
    diasRetraso: number;
    mesesRetraso: number;
  } {
    const base = Number(montoBase);
    const vencimiento = new Date(fechaVencimiento);

    if (fechaReferencia <= vencimiento) {
      return {
        porcentajeMora: 0,
        montoMora: 0,
        totalAPagar: Number(base.toFixed(2)),
        diasRetraso: 0,
        mesesRetraso: 0,
      };
    }

    const msPorDia = 1000 * 60 * 60 * 24;
    const diasRetraso = Math.max(
      1,
      Math.floor((fechaReferencia.getTime() - vencimiento.getTime()) / msPorDia),
    );

    const mismoAnio =
      fechaReferencia.getFullYear() === vencimiento.getFullYear();
    const mismoMes =
      mismoAnio && fechaReferencia.getMonth() === vencimiento.getMonth();

    let porcentajeMora = 0;
    let mesesRetraso = 0;

    if (mismoMes && fechaReferencia.getDate() >= 8) {
      porcentajeMora = 3;
      mesesRetraso = 0;
    } else {
      const diferenciaMeses =
        (fechaReferencia.getFullYear() - vencimiento.getFullYear()) * 12 +
        (fechaReferencia.getMonth() - vencimiento.getMonth());
      mesesRetraso = Math.max(1, diferenciaMeses);
      porcentajeMora = mesesRetraso * 5;
    }

    const montoMora = Number(((base * porcentajeMora) / 100).toFixed(2));
    const totalAPagar = Number((base + montoMora).toFixed(2));

    return {
      porcentajeMora,
      montoMora,
      totalAPagar,
      diasRetraso,
      mesesRetraso,
    };
  }

  async generarPlanAnualEstudiante(dto: GenerarObligacionesDto) {
    const estudiante = await this.prisma.usuario.findUnique({
      where: { id: dto.estudianteId },
    });

    if (!estudiante || estudiante.rol !== RolUsuario.ESTUDIANTE) {
      throw new NotFoundException('Estudiante no encontrado');
    }

    const operaciones = [
      this.prisma.obligacionFinanciera.upsert({
        where: {
          estudianteId_anioEscolar_mesCobro_concepto: {
            estudianteId: dto.estudianteId,
            anioEscolar: dto.anioEscolar,
            mesCobro: 0,
            concepto: ConceptoObligacion.MATRICULA_ANUAL,
          },
        },
        update: {
          montoBase: dto.montoMatricula,
        },
        create: {
          estudianteId: dto.estudianteId,
          anioEscolar: dto.anioEscolar,
          mesCobro: 0,
          concepto: ConceptoObligacion.MATRICULA_ANUAL,
          montoBase: dto.montoMatricula,
          fechaVencimiento: new Date(
            `${dto.anioEscolar}-01-07T23:59:59.000Z`,
          ),
        },
      }),
      ...MESES_MENSUALIDAD.map((mes) => {
        const mesStr = String(mes).padStart(2, '0');
        return this.prisma.obligacionFinanciera.upsert({
          where: {
            estudianteId_anioEscolar_mesCobro_concepto: {
              estudianteId: dto.estudianteId,
              anioEscolar: dto.anioEscolar,
              mesCobro: mes,
              concepto: ConceptoObligacion.MENSUALIDAD,
            },
          },
          update: {
            montoBase: dto.mensualidadBase,
          },
          create: {
            estudianteId: dto.estudianteId,
            anioEscolar: dto.anioEscolar,
            mesCobro: mes,
            concepto: ConceptoObligacion.MENSUALIDAD,
            montoBase: dto.mensualidadBase,
            fechaVencimiento: new Date(
              `${dto.anioEscolar}-${mesStr}-07T23:59:59.000Z`,
            ),
          },
        });
      }),
    ];

    await this.prisma.$transaction(operaciones);

    return this.prisma.obligacionFinanciera.findMany({
      where: {
        estudianteId: dto.estudianteId,
        anioEscolar: dto.anioEscolar,
      },
      orderBy: [{ mesCobro: 'asc' }],
    });
  }

  async consultarEstadoEstudianteAnioActual(estudianteId: string) {
    const anioActual = new Date().getFullYear();
    const hoy = new Date();

    const obligaciones = await this.prisma.obligacionFinanciera.findMany({
      where: {
        estudianteId,
        anioEscolar: anioActual,
      },
      include: {
        pagos: true,
      },
      orderBy: [{ mesCobro: 'asc' }],
    });

    const detalle = obligaciones.map((ob) => {
      const estaPagada = ob.estado === EstadoObligacion.PAGADA;
      const mora = estaPagada
        ? {
            porcentajeMora: 0,
            montoMora: 0,
            totalAPagar: 0,
            diasRetraso: 0,
            mesesRetraso: 0,
          }
        : this.calcularRecargoMora(Number(ob.montoBase), ob.fechaVencimiento, hoy);

      return {
        id: ob.id,
        anioEscolar: ob.anioEscolar,
        mesCobro: ob.mesCobro,
        concepto: ob.concepto,
        montoBase: Number(ob.montoBase),
        fechaVencimiento: ob.fechaVencimiento,
        estado:
          !estaPagada && new Date(ob.fechaVencimiento) < hoy
            ? EstadoObligacion.VENCIDA
            : ob.estado,
        ...mora,
        pagos: ob.pagos,
      };
    });

    const saldoPendienteTotal = Number(
      detalle
        .filter((d) => d.estado !== EstadoObligacion.PAGADA)
        .reduce((acc, d) => acc + d.totalAPagar, 0)
        .toFixed(2),
    );

    return {
      anioEscolar: anioActual,
      notaJulio: 'Julio no genera cobro de mensualidad',
      ventanaCobro: 'Dias 1 a 7 de cada mes (recargo 3% desde dia 8, 5% por mes de retraso)',
      saldoPendienteTotal,
      obligaciones: detalle,
    };
  }

  async registrarPago(
    dto: RegistrarPagoDto,
    usuarioId: string,
    rol: RolUsuario,
  ) {
    if (rol === RolUsuario.COORDINADOR) {
      throw new ForbiddenException(
        'El coordinador no tiene acceso a operaciones financieras',
      );
    }

    if (dto.metodoPago === MetodoPago.EFECTIVO && rol !== RolUsuario.RECTOR) {
      throw new ForbiddenException(
        'Solo el rector puede registrar pagos en efectivo',
      );
    }

    const obligacion = await this.prisma.obligacionFinanciera.findUnique({
      where: { id: dto.obligacionId },
      include: {
        estudiante: {
          include: { perfilEstudiante: true },
        },
      },
    });

    if (!obligacion) {
      throw new NotFoundException('Obligacion financiera no encontrada');
    }

    if (
      rol === RolUsuario.ESTUDIANTE &&
      obligacion.estudianteId !== usuarioId
    ) {
      throw new ForbiddenException(
        'Solo puedes registrar pagos sobre tus propias obligaciones',
      );
    }

    if (obligacion.estado === EstadoObligacion.PAGADA) {
      throw new ConflictException('Esta obligacion ya se encuentra pagada');
    }

    const mora = this.calcularRecargoMora(
      Number(obligacion.montoBase),
      obligacion.fechaVencimiento,
      new Date(),
    );

    if (dto.montoPagado < mora.totalAPagar) {
      throw new BadRequestException(
        `El monto pagado (${dto.montoPagado}) es menor al total requerido con mora (${mora.totalAPagar})`,
      );
    }

    const verificadoAutomatico =
      dto.metodoPago === MetodoPago.EFECTIVO ||
      dto.metodoPago === MetodoPago.TARJETA ||
      dto.metodoPago === MetodoPago.TRANSFERENCIA_ELECTRONICA;

    return this.prisma.$transaction(async (tx) => {
      const pago = await tx.pago.create({
        data: {
          obligacionId: obligacion.id,
          montoPagado: dto.montoPagado,
          recargoAplicado: mora.montoMora,
          metodoPago: dto.metodoPago,
          referenciaExterna: dto.referenciaExterna ?? null,
          observacion: dto.observacion ?? null,
          pagoVerificado: verificadoAutomatico,
          estadoValidacion: verificadoAutomatico
            ? EstadoValidacionPago.APROBADO
            : EstadoValidacionPago.PENDIENTE,
          registradoPorId: usuarioId,
        },
      });

      if (verificadoAutomatico) {
        await tx.obligacionFinanciera.update({
          where: { id: obligacion.id },
          data: {
            estado: EstadoObligacion.PAGADA,
          },
        });

        if (obligacion.concepto === ConceptoObligacion.MATRICULA_ANUAL) {
          await tx.perfilEstudiante.updateMany({
            where: { usuarioId: obligacion.estudianteId },
            data: { matriculaCompleta: true },
          });
        }
      }

      return pago;
    });
  }

  async reporteMorososRector() {
    const hoy = new Date();
    const obligaciones = await this.prisma.obligacionFinanciera.findMany({
      where: {
        estado: { not: EstadoObligacion.PAGADA },
        fechaVencimiento: { lt: hoy },
      },
      include: {
        estudiante: {
          select: {
            id: true,
            nombreCompleto: true,
            correo: true,
            telefono: true,
          },
        },
      },
      orderBy: [{ anioEscolar: 'asc' }, { fechaVencimiento: 'asc' }],
    });

    return obligaciones.map((ob) => {
      const mora = this.calcularRecargoMora(
        Number(ob.montoBase),
        ob.fechaVencimiento,
        hoy,
      );
      return {
        obligacionId: ob.id,
        estudiante: ob.estudiante,
        anioEscolar: ob.anioEscolar,
        mesCobro: ob.mesCobro,
        concepto: ob.concepto,
        montoBase: Number(ob.montoBase),
        fechaVencimiento: ob.fechaVencimiento,
        ...mora,
      };
    });
  }

  async historialMultianualRector(estudianteId?: string) {
    return this.prisma.obligacionFinanciera.findMany({
      where: estudianteId ? { estudianteId } : undefined,
      include: {
        estudiante: {
          select: {
            id: true,
            nombreCompleto: true,
            correo: true,
          },
        },
        pagos: true,
      },
      orderBy: [
        { anioEscolar: 'desc' },
        { mesCobro: 'asc' },
      ],
    });
  }
}