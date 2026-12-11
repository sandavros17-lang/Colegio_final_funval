import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ConceptoObligacion,
  EstadoMatricula,
  EstadoObligacion,
  EstadoOperativo,
  EstadoValidacionPago,
  MetodoPago,
  RolUsuario,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { GenerarObligacionesDto } from './dto/generar-obligaciones.dto';
import { RegistrarPagoDto } from './dto/registrar-pago.dto';

export type TipoSemestre = 'SEMESTRE_A' | 'SEMESTRE_B';

export const TipoSemestre = {
  SEMESTRE_A: 'SEMESTRE_A' as TipoSemestre,
  SEMESTRE_B: 'SEMESTRE_B' as TipoSemestre,
};

const MESES_CUOTAS_POR_SEMESTRE: Record<TipoSemestre, number[]> = {
  SEMESTRE_A: [2, 3, 4, 5],
  SEMESTRE_B: [8, 9, 10, 11],
};

const MATRICULA_SEMESTRAL_COP = 500000;
const VALOR_CREDITO_COP = 100000;
const NUMERO_CUOTAS_SEMESTRE = 4;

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

  async generarPlanSemestralEstudiante(dto: GenerarObligacionesDto) {
    const estudianteId = Number(dto.estudianteId);

    const estudiante = await this.prisma.usuario.findUnique({
      where: { id: estudianteId },
      include: {
        matriculas: {
          where: { estado: EstadoMatricula.INSCRITO },
          include: {
            grupo: {
              include: {
                materia: true,
                periodo: true,
              },
            },
          },
        },
      },
    });

    if (!estudiante || estudiante.rol !== RolUsuario.ESTUDIANTE) {
      throw new NotFoundException('Estudiante no encontrado');
    }

    const tipoSemestre: TipoSemestre =
      dto.tipoSemestre ?? TipoSemestre.SEMESTRE_A;
    const mesesCuotas = MESES_CUOTAS_POR_SEMESTRE[tipoSemestre];
    const montoMatricula = dto.montoMatricula ?? MATRICULA_SEMESTRAL_COP;

    let cuotaCalculada = dto.mensualidadBase;
    if (typeof cuotaCalculada !== 'number') {
      const numeroSemestreEsperado =
        tipoSemestre === TipoSemestre.SEMESTRE_A ? 1 : 2;

      const totalCreditos = estudiante.matriculas
        .filter(
          (m) =>
            m.grupo.periodo.anioEscolar === dto.anioEscolar &&
            m.grupo.periodo.numeroPeriodo === numeroSemestreEsperado,
        )
        .reduce((acc, m) => acc + m.grupo.materia.creditos, 0);

      const valorTotalCreditos = totalCreditos * VALOR_CREDITO_COP;
      cuotaCalculada = Number(
        (valorTotalCreditos / NUMERO_CUOTAS_SEMESTRE).toFixed(2),
      );
    }

    const mesMatricula = tipoSemestre === TipoSemestre.SEMESTRE_A ? 1 : 7;
    const mesMatStr = String(mesMatricula).padStart(2, '0');

    const items: Array<{
      mesCobro: number;
      concepto: ConceptoObligacion;
      montoBase: number;
      fechaVencimiento: Date;
    }> = [
      {
        mesCobro: mesMatricula,
        concepto: ConceptoObligacion.MATRICULA,
        montoBase: montoMatricula,
        fechaVencimiento: new Date(
          `${dto.anioEscolar}-${mesMatStr}-07T23:59:59.000Z`,
        ),
      },
      ...mesesCuotas.map((mes) => {
        const mesStr = String(mes).padStart(2, '0');
        return {
          mesCobro: mes,
          concepto: ConceptoObligacion.CUOTA_MENSUAL,
          montoBase: cuotaCalculada!,
          fechaVencimiento: new Date(
            `${dto.anioEscolar}-${mesStr}-07T23:59:59.000Z`,
          ),
        };
      }),
    ];

    for (const item of items) {
      const existente = await this.prisma.obligacionFinanciera.findFirst({
        where: {
          estudianteId,
          anioEscolar: dto.anioEscolar,
          mesCobro: item.mesCobro,
          concepto: item.concepto,
        },
      });

      if (existente) {
        await this.prisma.obligacionFinanciera.update({
          where: { id: existente.id },
          data: {
            montoBase: item.montoBase,
            fechaVencimiento: item.fechaVencimiento,
          },
        });
      } else {
        await this.prisma.obligacionFinanciera.create({
          data: {
            estudianteId,
            anioEscolar: dto.anioEscolar,
            mesCobro: item.mesCobro,
            concepto: item.concepto,
            montoBase: item.montoBase,
            fechaVencimiento: item.fechaVencimiento,
          },
        });
      }
    }

    return this.prisma.obligacionFinanciera.findMany({
      where: {
        estudianteId,
        anioEscolar: dto.anioEscolar,
        mesCobro: { in: [mesMatricula, ...mesesCuotas] },
      },
      orderBy: [{ mesCobro: 'asc' }],
    });
  }

  async consultarEstadoEstudianteAnioActual(estudianteId: number) {
    const idEstudiante = Number(estudianteId);
    const anioActual = new Date().getFullYear();
    const hoy = new Date();

    const obligaciones = await this.prisma.obligacionFinanciera.findMany({
      where: {
        estudianteId: idEstudiante,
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
        : this.calcularRecargoMora(
            Number(ob.montoBase),
            ob.fechaVencimiento,
            hoy,
          );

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
      esquema:
        'Matricula semestral ($500.000 COP) + 4 cuotas de creditos (Semestre A: feb-may; Semestre B: ago-nov)',
      ventanaCobro:
        'Dias 1 a 7 de cada mes (recargo 3% desde dia 8, 5% por mes de retraso)',
      saldoPendienteTotal,
      obligaciones: detalle,
    };
  }

  async registrarPago(
    dto: RegistrarPagoDto,
    usuarioId: number,
    rol: RolUsuario,
  ) {
    const idUsuario = Number(usuarioId);
    const obligacionId = Number(dto.obligacionId);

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
      where: { id: obligacionId },
      include: {
        pagos: true,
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
      obligacion.estudianteId !== idUsuario
    ) {
      throw new ForbiddenException(
        'Solo puedes registrar pagos sobre tus propias obligaciones',
      );
    }

    if (obligacion.estado === EstadoObligacion.PAGADA) {
      throw new ConflictException('Esta obligacion ya se encuentra pagada');
    }

    const tienePagoPendiente = obligacion.pagos.some(
      (p) => p.estadoValidacion === EstadoValidacionPago.PENDIENTE,
    );
    if (tienePagoPendiente) {
      throw new ConflictException(
        'Ya existe un pago pendiente de validacion para esta obligacion',
      );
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

    const esElectronico = dto.metodoPago === MetodoPago.ELECTRONICO;
    const verificadoAutomatico =
      dto.metodoPago === MetodoPago.EFECTIVO ||
      dto.metodoPago === MetodoPago.TARJETA;

    const pagoCreado = await this.prisma.$transaction(async (tx) => {
      const pago = await tx.pago.create({
        data: {
          obligacionId: obligacion.id,
          montoPagado: dto.montoPagado,
          metodoPago: dto.metodoPago,
          referenciaExterna: dto.referenciaExterna ?? null,
          pagoVerificado: verificadoAutomatico,
          estadoValidacion: verificadoAutomatico
            ? EstadoValidacionPago.APROBADO
            : EstadoValidacionPago.PENDIENTE,
          verificadoPorId:
            verificadoAutomatico && rol === RolUsuario.RECTOR ? idUsuario : null,
          verificadoEn: verificadoAutomatico ? new Date() : null,
        },
      });

      if (verificadoAutomatico) {
        await tx.obligacionFinanciera.update({
          where: { id: obligacion.id },
          data: {
            estado: EstadoObligacion.PAGADA,
          },
        });

        if (obligacion.concepto === ConceptoObligacion.MATRICULA) {
          await tx.perfilEstudiante.updateMany({
            where: { usuarioId: obligacion.estudianteId },
            data: { matriculaCompleta: true },
          });
        }

        const hoy = new Date();
        const deudasVencidasRestantes = await tx.obligacionFinanciera.count({
          where: {
            estudianteId: obligacion.estudianteId,
            estado: { not: EstadoObligacion.PAGADA },
            fechaVencimiento: { lt: hoy },
          },
        });

        if (
          deudasVencidasRestantes === 0 &&
          obligacion.estudiante.estadoOperativo ===
            EstadoOperativo.SUSPENDIDO_MORA
        ) {
          await tx.usuario.update({
            where: { id: obligacion.estudianteId },
            data: { estadoOperativo: EstadoOperativo.ACTIVO },
          });
        }
      }

      if (dto.metodoPago === MetodoPago.EFECTIVO && verificadoAutomatico) {
        await tx.registroAuditoria.create({
          data: {
            usuarioId: idUsuario,
            metodoHttp: 'POST',
            ruta: '/finanzas/pagos',
            entidad: 'Pago',
            registroId: String(pago.id),
            detalle: `Pago manual en efectivo registrado por ${dto.montoPagado} sobre obligacion ${obligacion.id}`,
          },
        });
      }

      return pago;
    });

    if (!esElectronico) {
      return pagoCreado;
    }

    const intencion = await this.crearIntencionMockPay({
      pagoId: pagoCreado.id,
      obligacionId: obligacion.id,
      monto: Number(dto.montoPagado),
      moneda: 'COP',
    });

    const pagoConReferencia = await this.prisma.pago.update({
      where: { id: pagoCreado.id },
      data: {
        referenciaExterna:
          intencion.referenciaExterna ?? pagoCreado.referenciaExterna,
      },
    });

    return {
      ...pagoConReferencia,
      checkout_url: intencion.checkoutUrl,
      checkoutUrl: intencion.checkoutUrl,
      mockPay: intencion.raw,
    };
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

  async historialMultianualRector(estudianteId?: number) {
    const idEstudiante =
      estudianteId !== undefined ? Number(estudianteId) : undefined;

    return this.prisma.obligacionFinanciera.findMany({
      where: idEstudiante ? { estudianteId: idEstudiante } : undefined,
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
      orderBy: [{ anioEscolar: 'desc' }, { mesCobro: 'asc' }],
    });
  }

  private async crearIntencionMockPay(params: {
    pagoId: number;
    obligacionId: number;
    monto: number;
    moneda?: string;
  }): Promise<{
    referenciaExterna: string | null;
    checkoutUrl: string | null;
    raw: any;
  }> {
    const apiUrl = process.env.MOCK_PAY_API_URL;
    const secretKey = process.env.MOCK_PAY_SECRET_KEY;

    if (!apiUrl || !secretKey) {
      return { referenciaExterna: null, checkoutUrl: null, raw: null };
    }

    const baseUrl = apiUrl.replace(/\/+$/, '');
    const url = `${baseUrl}/api/v1/payments`;

    const body = {
      amount: Number(params.monto),
      currency: params.moneda ?? 'COP',
      metadata: {
        order_id: `PAGO-${params.pagoId}-OBL-${params.obligacionId}`,
        pagoId: params.pagoId,
        obligacionId: params.obligacionId,
      },
    };

    const respuesta = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${secretKey}`,
        'x-api-key': secretKey,
        'x-secret-key': secretKey,
      },
      body: JSON.stringify(body),
    });

    if (!respuesta.ok) {
      const errorTexto = await respuesta.text();
      throw new BadRequestException(
        `Error al crear intencion en MockPay (${respuesta.status}): ${errorTexto}`,
      );
    }

    const data: any = await respuesta.json();
    const referenciaExterna =
      data?.id ??
      data?.transaction_id ??
      data?.reference ??
      data?.data?.id ??
      body.metadata.order_id;

    const checkoutUrl =
      data?.checkout_url ??
      data?.checkoutUrl ??
      data?.url ??
      data?.data?.checkout_url ??
      null;

    return {
      referenciaExterna: referenciaExterna ? String(referenciaExterna) : null,
      checkoutUrl: checkoutUrl ? String(checkoutUrl) : null,
      raw: data,
    };
  }

  private async aplicarResultadoPagoEnTransaccion(
    tx: any,
    pagoId: number,
    aprobado: boolean,
    referenciaExterna?: string | null,
  ) {
    const pagoActual = await tx.pago.findUnique({
      where: { id: pagoId },
      include: {
        obligacion: {
          include: {
            estudiante: true,
          },
        },
      },
    });

    if (!pagoActual) {
      throw new NotFoundException('Pago no encontrado');
    }

    const pagoActualizado = await tx.pago.update({
      where: { id: pagoActual.id },
      data: {
        ...(referenciaExterna ? { referenciaExterna } : {}),
        pagoVerificado: aprobado,
        estadoValidacion: aprobado
          ? EstadoValidacionPago.APROBADO
          : EstadoValidacionPago.RECHAZADO,
        verificadoEn: aprobado ? new Date() : null,
      },
    });

    if (aprobado) {
      await tx.obligacionFinanciera.update({
        where: { id: pagoActual.obligacionId },
        data: {
          estado: EstadoObligacion.PAGADA,
        },
      });

      if (pagoActual.obligacion.concepto === ConceptoObligacion.MATRICULA) {
        await tx.perfilEstudiante.updateMany({
          where: { usuarioId: pagoActual.obligacion.estudianteId },
          data: { matriculaCompleta: true },
        });
      }

      const hoy = new Date();
      const deudasVencidasRestantes = await tx.obligacionFinanciera.count({
        where: {
          estudianteId: pagoActual.obligacion.estudianteId,
          estado: { not: EstadoObligacion.PAGADA },
          fechaVencimiento: { lt: hoy },
        },
      });

      if (
        deudasVencidasRestantes === 0 &&
        pagoActual.obligacion.estudiante.estadoOperativo ===
          EstadoOperativo.SUSPENDIDO_MORA
      ) {
        await tx.usuario.update({
          where: { id: pagoActual.obligacion.estudianteId },
          data: { estadoOperativo: EstadoOperativo.ACTIVO },
        });
      }
    }

    return pagoActualizado;
  }

  async procesarWebhookMockPay(payload: Record<string, any>) {
    const data = payload?.data ?? payload;
    const referencia =
      data?.reference ??
      data?.referencia ??
      data?.id ??
      data?.payment_id ??
      data?.metadata?.reference ??
      null;
    const pagoIdMeta =
      data?.metadata?.pagoId ??
      payload?.metadata?.pagoId ??
      data?.metadata?.order_id;

    const pagoEncontrado =
      typeof pagoIdMeta === 'number' ||
      (typeof pagoIdMeta === 'string' && /^\d+$/.test(pagoIdMeta))
        ? await this.prisma.pago.findUnique({
            where: { id: Number(pagoIdMeta) },
          })
        : referencia
          ? await this.prisma.pago.findFirst({
              where: { referenciaExterna: String(referencia) },
            })
          : null;

    if (!pagoEncontrado) {
      throw new NotFoundException(
        'No se encontro un pago asociado a la referencia del webhook',
      );
    }

    const estadoCrudo = String(
      data?.status ??
        data?.estado ??
        payload?.event ??
        payload?.status ??
        '',
    ).toUpperCase();

    const aprobado = [
      'APPROVED',
      'APROBADO',
      'PAID',
      'PAGADO',
      'COMPLETED',
      'SUCCESS',
      'SUCCEEDED',
    ].some((tag) => estadoCrudo.includes(tag));

    const pagoActualizado = await this.prisma.$transaction((tx) =>
      this.aplicarResultadoPagoEnTransaccion(
        tx,
        pagoEncontrado.id,
        aprobado,
        referencia ? String(referencia) : pagoEncontrado.referenciaExterna,
      ),
    );

    return {
      recibido: true,
      aprobado,
      pago: pagoActualizado,
    };
  }

  async manejarRetornoMockPay(params: {
    referencia?: string;
    estado?: string;
    query?: Record<string, any>;
  }) {
    const ref =
      params.referencia ??
      params.query?.reference ??
      params.query?.id ??
      null;

    if (!ref) {
      return {
        mensaje: 'Retorno recibido desde la pasarela de pago',
        estado: params.estado ?? params.query?.status ?? null,
        referencia: null,
      };
    }

    const pago = await this.prisma.pago.findFirst({
      where: { referenciaExterna: String(ref) },
      include: {
        obligacion: true,
      },
    });

    return {
      referencia: String(ref),
      estadoRetorno: params.estado ?? params.query?.status ?? null,
      pago,
    };
  }
}