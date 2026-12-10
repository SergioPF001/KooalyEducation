import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { QueryFailedError } from 'typeorm';
import { ErrorDominio, type CodigoError } from '../errores/errores-dominio';
import { contextoActual } from '../contexto/contexto-peticion';

/** Cuerpo de error único para toda la API; los portales ramifican por `codigo`. */
interface CuerpoError {
  codigo: CodigoError | 'ERROR_INTERNO';
  mensaje: string;
  detalles?: Record<string, unknown>;
  peticionId: string | null;
}

const ESTADO_POR_CODIGO: Record<CodigoError, HttpStatus> = {
  NO_ENCONTRADO: HttpStatus.NOT_FOUND,
  CONFLICTO: HttpStatus.CONFLICT,
  REGLA_VIOLADA: HttpStatus.UNPROCESSABLE_ENTITY,
  NO_AUTORIZADO: HttpStatus.UNAUTHORIZED,
  SIN_PERMISO: HttpStatus.FORBIDDEN,
  DATOS_INVALIDOS: HttpStatus.BAD_REQUEST,
  DEPENDENCIA_CAIDA: HttpStatus.SERVICE_UNAVAILABLE,
};

/** Códigos de PostgreSQL que sí sabemos traducir a algo que el usuario entienda. */
/**
 * Código de dominio para una excepción que nos llega ya con estado HTTP.
 *
 * Antes esto era «si es 400, datos inválidos; si no, conflicto», y como los
 * portales ramifican por `codigo`, un 404 de ruta inexistente llegaba
 * etiquetado `CONFLICTO` y un 401 del guarda también. El estado ya lleva la
 * información: basta con leerlo.
 */
const CODIGO_POR_ESTADO: Partial<Record<number, CodigoError>> = {
  [HttpStatus.BAD_REQUEST]: 'DATOS_INVALIDOS',
  [HttpStatus.UNAUTHORIZED]: 'NO_AUTORIZADO',
  [HttpStatus.FORBIDDEN]: 'SIN_PERMISO',
  [HttpStatus.NOT_FOUND]: 'NO_ENCONTRADO',
  [HttpStatus.CONFLICT]: 'CONFLICTO',
  [HttpStatus.UNPROCESSABLE_ENTITY]: 'REGLA_VIOLADA',
  [HttpStatus.SERVICE_UNAVAILABLE]: 'DEPENDENCIA_CAIDA',
  /* 429: al cliente le toca esperar, no reintentar en bucle. */
  [HttpStatus.TOO_MANY_REQUESTS]: 'REGLA_VIOLADA',
};

function codigoDesdeEstado(estado: number): CodigoError | 'ERROR_INTERNO' {
  return (
    CODIGO_POR_ESTADO[estado] ?? (estado >= 500 ? 'ERROR_INTERNO' : 'CONFLICTO')
  );
}

const PG_UNICO = '23505';
const PG_FK = '23503';
const PG_CHECK = '23514';
const PG_EXCLUSION = '23P01';

@Catch()
export class FiltroExcepciones implements ExceptionFilter {
  private readonly log = new Logger('Excepcion');

  catch(excepcion: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const respuesta = ctx.getResponse<Response>();
    const peticion = ctx.getRequest<Request>();
    const peticionId = contextoActual()?.peticionId ?? null;

    const { estado, cuerpo, interno } = this.traducir(excepcion, peticionId);

    /* Solo lo inesperado se registra con traza. Un 404 o un conflicto son parte
       del funcionamiento normal y llenarían el registro de ruido. */
    if (interno) {
      this.log.error(
        `${peticion.method} ${peticion.url} → ${estado}`,
        excepcion instanceof Error ? excepcion.stack : String(excepcion),
      );
    }

    respuesta.status(estado).json(cuerpo);
  }

  private traducir(
    excepcion: unknown,
    peticionId: string | null,
  ): { estado: HttpStatus; cuerpo: CuerpoError; interno: boolean } {
    if (excepcion instanceof ErrorDominio) {
      return {
        estado: ESTADO_POR_CODIGO[excepcion.codigo],
        cuerpo: {
          codigo: excepcion.codigo,
          mensaje: excepcion.message,
          detalles: excepcion.detalles as Record<string, unknown> | undefined,
          peticionId,
        },
        interno: false,
      };
    }

    if (excepcion instanceof HttpException) {
      const respuesta = excepcion.getResponse();
      const mensaje =
        typeof respuesta === 'string'
          ? respuesta
          : ((respuesta as { message?: string | string[] }).message ??
            excepcion.message);

      const estado: number = excepcion.getStatus();

      return {
        estado,
        cuerpo: {
          codigo: codigoDesdeEstado(estado),
          mensaje: Array.isArray(mensaje) ? mensaje.join('. ') : mensaje,
          peticionId,
        },
        interno: estado >= 500,
      };
    }

    if (excepcion instanceof QueryFailedError) {
      return this.traducirPostgres(excepcion.driverError, peticionId);
    }

    /* Lo que no reconocemos no se detalla al cliente: el mensaje interno puede
       filtrar nombres de tabla o rutas. Queda en el registro con su peticionId. */
    return {
      estado: HttpStatus.INTERNAL_SERVER_ERROR,
      cuerpo: {
        codigo: 'ERROR_INTERNO',
        mensaje: 'Ocurrió un error inesperado. Vuelve a intentarlo.',
        peticionId,
      },
      interno: true,
    };
  }

  /**
   * Las restricciones de la base son parte del diseño, no un accidente: cuando
   * una salta, el usuario merece un mensaje y no un 500.
   */
  private traducirPostgres(
    errorDelDriver: unknown,
    peticionId: string | null,
  ): { estado: HttpStatus; cuerpo: CuerpoError; interno: boolean } {
    const driver = errorDelDriver as
      | { code?: string; constraint?: string }
      | undefined;
    const codigoPg = driver?.code;
    const restriccion = driver?.constraint;

    const conocido = (codigo: CodigoError, mensaje: string) => ({
      estado: ESTADO_POR_CODIGO[codigo],
      cuerpo: { codigo, mensaje, detalles: { restriccion }, peticionId },
      interno: false,
    });

    switch (codigoPg) {
      case PG_UNICO:
        if (restriccion === 'uq_usuario_email') {
          return conocido(
            'CONFLICTO',
            'Ya existe una cuenta activa con ese correo',
          );
        }
        if (restriccion === 'uq_usuario_documento') {
          return conocido(
            'CONFLICTO',
            'El tipo y número de documento ya pertenecen a una cuenta activa',
          );
        }
        return conocido('CONFLICTO', 'Ya existe un registro con esos datos');
      case PG_EXCLUSION:
        return conocido(
          'CONFLICTO',
          'El horario se cruza con otro ya asignado',
        );
      case PG_CHECK:
        return conocido(
          'REGLA_VIOLADA',
          'Alguno de los valores está fuera del rango permitido',
        );
      case PG_FK:
        return conocido(
          'CONFLICTO',
          'El registro está referenciado por otros datos',
        );
      default:
        return {
          estado: HttpStatus.INTERNAL_SERVER_ERROR,
          cuerpo: {
            codigo: 'ERROR_INTERNO',
            mensaje: 'Ocurrió un error inesperado. Vuelve a intentarlo.',
            peticionId,
          },
          interno: true,
        };
    }
  }
}
