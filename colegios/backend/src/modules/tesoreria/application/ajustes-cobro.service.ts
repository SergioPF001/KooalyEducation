import { Inject, Injectable } from '@nestjs/common';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';
import { ReglaViolada } from '../../../shared/common/errores/errores-dominio';
import { Publicador } from '../../../shared/eventos/publicador.service';
import { EVENTOS, evento } from '../../../shared/eventos/evento-dominio';
import { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import { SecretosService } from '../../../shared/seguridad/secretos.service';

/** Una cuenta a la que la familia puede transferir. */
export interface CuentaBancaria {
  banco: string;
  tipo: 'ahorros' | 'corriente';
  moneda: 'PEN' | 'USD';
  numero: string;
  cci: string | null;
  titular: string;
}

/** Un número de billetera —Yape o Plin— con su titular. */
export interface Billetera {
  numero: string;
  titular: string;
}

export type ModoIzipay = 'prueba' | 'produccion';

/**
 * Lo que ve administración. Las dos llaves privadas nunca salen del servidor:
 * se informa solo si están cargadas, para que el formulario lo diga.
 */
export interface AjustesCobro {
  cuentasBancarias: CuentaBancaria[];
  yape: Billetera | null;
  plin: Billetera | null;
  instrucciones: string | null;
  izipay: {
    activo: boolean;
    modo: ModoIzipay;
    usuario: string | null;
    clavePublica: string | null;
    contrasenaGuardada: boolean;
    claveHmacGuardada: boolean;
  };
}

/** Lo que ve la familia: a dónde pagar y si puede hacerlo en línea. */
export interface FormasDePago {
  cuentasBancarias: CuentaBancaria[];
  yape: Billetera | null;
  plin: Billetera | null;
  instrucciones: string | null;
  pagoEnLinea: boolean;
}

/** Credenciales completas, ya descifradas, para hablar con Izipay. */
export interface CredencialesIzipay {
  modo: ModoIzipay;
  usuario: string;
  clavePublica: string;
  contrasena: string;
  claveHmac: string;
}

/**
 * Cambios desde el panel. En las llaves privadas, `undefined` deja la que
 * está, una cadena la reemplaza y `null` la borra.
 */
export interface CambiosAjustesCobro {
  cuentasBancarias?: CuentaBancaria[];
  yape?: Billetera | null;
  plin?: Billetera | null;
  instrucciones?: string | null;
  izipay?: {
    activo?: boolean;
    modo?: ModoIzipay;
    usuario?: string | null;
    clavePublica?: string | null;
    contrasena?: string | null;
    claveHmac?: string | null;
  };
}

interface Fila {
  cuentas_bancarias: CuentaBancaria[];
  yape_numero: string | null;
  yape_titular: string | null;
  plin_numero: string | null;
  plin_titular: string | null;
  instrucciones: string | null;
  izipay_activo: boolean;
  izipay_modo: ModoIzipay;
  izipay_usuario: string | null;
  izipay_clave_publica: string | null;
  izipay_contrasena: string | null;
  izipay_clave_hmac: string | null;
}

/**
 * A dónde y cómo puede pagar una familia.
 *
 * Una fila por colegio. Las cuentas y las billeteras son públicas para las
 * familias —salen en su portal—; las credenciales de Izipay, no: la
 * contraseña y la clave HMAC se cifran antes de guardarse y solo se
 * descifran para firmar o verificar una operación.
 */
@Injectable()
export class AjustesCobroService {
  constructor(
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
    private readonly secretos: SecretosService,
    private readonly publicador: Publicador,
    private readonly uow: UnidadDeTrabajo,
  ) {}

  async deAdministracion(institucionId: string): Promise<AjustesCobro> {
    const f = await this.fila(institucionId);
    return {
      cuentasBancarias: f?.cuentas_bancarias ?? [],
      yape: billetera(f?.yape_numero, f?.yape_titular),
      plin: billetera(f?.plin_numero, f?.plin_titular),
      instrucciones: f?.instrucciones ?? null,
      izipay: {
        activo: f?.izipay_activo ?? false,
        modo: f?.izipay_modo ?? 'prueba',
        usuario: f?.izipay_usuario ?? null,
        clavePublica: f?.izipay_clave_publica ?? null,
        contrasenaGuardada: Boolean(f?.izipay_contrasena),
        claveHmacGuardada: Boolean(f?.izipay_clave_hmac),
      },
    };
  }

  async paraFamilias(institucionId: string): Promise<FormasDePago> {
    const f = await this.fila(institucionId);
    return {
      cuentasBancarias: f?.cuentas_bancarias ?? [],
      yape: billetera(f?.yape_numero, f?.yape_titular),
      plin: billetera(f?.plin_numero, f?.plin_titular),
      instrucciones: f?.instrucciones ?? null,
      pagoEnLinea: Boolean(f?.izipay_activo),
    };
  }

  /** Las llaves de Izipay listas para usar; null si la pasarela está apagada. */
  async credencialesIzipay(
    institucionId: string,
  ): Promise<CredencialesIzipay | null> {
    const f = await this.fila(institucionId);
    if (
      !f?.izipay_activo ||
      !f.izipay_usuario ||
      !f.izipay_clave_publica ||
      !f.izipay_contrasena ||
      !f.izipay_clave_hmac
    ) {
      return null;
    }
    return {
      modo: f.izipay_modo,
      usuario: f.izipay_usuario,
      clavePublica: f.izipay_clave_publica,
      contrasena: this.secretos.descifrar(f.izipay_contrasena),
      claveHmac: this.secretos.descifrar(f.izipay_clave_hmac),
    };
  }

  async guardar(
    institucionId: string,
    cambios: CambiosAjustesCobro,
    actorId: string,
  ): Promise<AjustesCobro> {
    const actual = await this.fila(institucionId);
    const izipay = cambios.izipay ?? {};

    const sigue = <T>(nuevo: T | undefined, previo: T): T =>
      nuevo === undefined ? previo : nuevo;
    const secreto = (
      nuevo: string | null | undefined,
      previo: string | null,
    ) =>
      nuevo === undefined
        ? previo
        : nuevo === null || !nuevo.trim()
          ? null
          : this.secretos.cifrar(nuevo.trim());

    const yape = sigue(
      cambios.yape,
      billetera(actual?.yape_numero, actual?.yape_titular),
    );
    const plin = sigue(
      cambios.plin,
      billetera(actual?.plin_numero, actual?.plin_titular),
    );
    const final = {
      cuentas: sigue(cambios.cuentasBancarias, actual?.cuentas_bancarias ?? []),
      yape,
      plin,
      instrucciones: limpio(
        sigue(cambios.instrucciones, actual?.instrucciones ?? null),
      ),
      activo: sigue(izipay.activo, actual?.izipay_activo ?? false),
      modo: sigue(izipay.modo, actual?.izipay_modo ?? 'prueba'),
      usuario: limpio(sigue(izipay.usuario, actual?.izipay_usuario ?? null)),
      clavePublica: limpio(
        sigue(izipay.clavePublica, actual?.izipay_clave_publica ?? null),
      ),
      contrasena: secreto(izipay.contrasena, actual?.izipay_contrasena ?? null),
      claveHmac: secreto(izipay.claveHmac, actual?.izipay_clave_hmac ?? null),
    };

    if (final.activo) {
      if (
        !final.usuario ||
        !final.clavePublica ||
        !final.contrasena ||
        !final.claveHmac
      ) {
        throw new ReglaViolada(
          'Para activar el pago en línea faltan credenciales de Izipay: usuario, clave pública, contraseña y clave HMAC-SHA-256.',
        );
      }
      /* Las llaves de prueba de Izipay llevan «test» en el nombre. Mezclar
         modos es el error que más caro sale: cobrar de verdad creyendo que es
         una prueba, o al revés. */
      const contrasena =
        izipay.contrasena?.trim() ?? this.secretos.descifrar(final.contrasena);
      const sonDePrueba =
        contrasena.startsWith('testpassword_') &&
        final.clavePublica.includes('testpublickey_');
      const sonDeProduccion =
        !contrasena.startsWith('testpassword_') &&
        !final.clavePublica.includes('testpublickey_');
      if (final.modo === 'prueba' && !sonDePrueba) {
        throw new ReglaViolada(
          'El modo es «prueba», pero la contraseña o la clave pública no son las de prueba (testpassword_… y …testpublickey_…).',
        );
      }
      if (final.modo === 'produccion' && !sonDeProduccion) {
        throw new ReglaViolada(
          'El modo es «producción», pero la contraseña o la clave pública son de prueba.',
        );
      }
    }

    await this.uow.ejecutar(async (gestor) => {
      await gestor.query(
        `INSERT INTO ajustes_cobro
         (institucion_id, cuentas_bancarias, yape_numero, yape_titular,
          plin_numero, plin_titular, instrucciones, izipay_activo, izipay_modo,
          izipay_usuario, izipay_clave_publica, izipay_contrasena,
          izipay_clave_hmac, creado_por)
       VALUES ($1, $2::jsonb, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
       ON CONFLICT (institucion_id) DO UPDATE SET
         cuentas_bancarias    = EXCLUDED.cuentas_bancarias,
         yape_numero          = EXCLUDED.yape_numero,
         yape_titular         = EXCLUDED.yape_titular,
         plin_numero          = EXCLUDED.plin_numero,
         plin_titular         = EXCLUDED.plin_titular,
         instrucciones        = EXCLUDED.instrucciones,
         izipay_activo        = EXCLUDED.izipay_activo,
         izipay_modo          = EXCLUDED.izipay_modo,
         izipay_usuario       = EXCLUDED.izipay_usuario,
         izipay_clave_publica = EXCLUDED.izipay_clave_publica,
         izipay_contrasena    = EXCLUDED.izipay_contrasena,
         izipay_clave_hmac    = EXCLUDED.izipay_clave_hmac,
         actualizado_en       = now()`,
        [
          institucionId,
          JSON.stringify(final.cuentas),
          final.yape?.numero ?? null,
          final.yape?.titular ?? null,
          final.plin?.numero ?? null,
          final.plin?.titular ?? null,
          final.instrucciones,
          final.activo,
          final.modo,
          final.usuario,
          final.clavePublica,
          final.contrasena,
          final.claveHmac,
          actorId,
        ],
      );

      /* Las familias conectadas ven al instante las cuentas nuevas o el
         botón de pago en línea que se acaba de encender. */
      await this.publicador.publicar(
        evento(
          EVENTOS.AjustesCobroActualizados,
          'institucion',
          institucionId,
          { institucionId },
          actorId,
        ),
      );
    });

    return this.deAdministracion(institucionId);
  }

  private fila(institucionId: string): Promise<Fila | null> {
    return this.bd.uno<Fila>(
      `SELECT cuentas_bancarias, yape_numero, yape_titular, plin_numero,
              plin_titular, instrucciones, izipay_activo, izipay_modo,
              izipay_usuario, izipay_clave_publica, izipay_contrasena,
              izipay_clave_hmac
         FROM ajustes_cobro
        WHERE institucion_id = $1 AND eliminado_en IS NULL`,
      [institucionId],
    );
  }
}

function billetera(
  numero: string | null | undefined,
  titular: string | null | undefined,
): Billetera | null {
  return numero ? { numero, titular: titular ?? '' } : null;
}

function limpio(valor: string | null): string | null {
  const texto = valor?.trim();
  return texto ? texto : null;
}
