import { sanearMarcaSidebar } from './marca-sidebar';
import { Inject, Injectable } from '@nestjs/common';
import type { Actor } from '../../../shared/autorizacion/actor';
import {
  NoEncontrado,
  ReglaViolada,
} from '../../../shared/common/errores/errores-dominio';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';
import { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import { Publicador } from '../../../shared/eventos/publicador.service';
import { EVENTOS, evento } from '../../../shared/eventos/evento-dominio';
import type { PlanInstitucion } from '../infrastructure/entities/catalogo.entity';

/**
 * Los diseños de libreta que existen.
 *
 * Hoy uno solo. Está en el servidor —y no solo en el portal— para que nadie
 * guarde una plantilla que ningún portal sabe dibujar: sumar un diseño es
 * añadirlo acá y en el mapa de plantillas del panel.
 */
export const PLANTILLAS_BOLETA = ['base'] as const;
export type PlantillaBoleta = (typeof PLANTILLAS_BOLETA)[number];

/** Lo que el panel necesita del colegio: su nombre, su logo y su libreta. */
export interface DatosInstitucionales {
  id: string;
  nombre: string;
  directorNombre: string | null;
  codigoModular: string | null;
  ruc: string | null;
  direccionFiscal: string | null;
  pais: string | null;
  correoSoporte: string | null;
  telefonoSoporte: string | null;
  horaEntrada: string | null;
  horaSalida: string | null;
  zonaHoraria: string;
  /** Se descarga por `archivos/:id`; nulo es el escudo por defecto. */
  logoArchivoId: string | null;
  logoOscuroArchivoId: string | null;
  /** Marca horizontal del menú expandido, compartida entre portales. */
  marcaSidebarSvg: string | null;
  plantillaBoleta: string;
  /** El plan contratado. Solo lectura: lo fija Kooaly según el contrato, no el colegio. */
  plan: PlanInstitucion;
  actualizadoEn: string;
}

/** Lo que se sube como logo: lo mismo que admite el ámbito `institucion`. */
const TIPOS_LOGO = ['image/png', 'image/jpeg'];

/**
 * Los datos institucionales: nombre, logo y plantilla de la libreta.
 *
 * Sin caché a propósito: es una fila leída por su clave primaria, y es lo que
 * sale impreso en cada libreta. Un nombre viejo servido desde Redis costaría
 * más que la consulta que ahorra.
 */
@Injectable()
export class ConfiguracionInstitucionalService {
  constructor(
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
    private readonly uow: UnidadDeTrabajo,
    private readonly publicador: Publicador,
  ) {}

  async datos(institucionId: string): Promise<DatosInstitucionales> {
    const fila = await this.bd.uno<DatosInstitucionales>(
      `SELECT id, nombre, codigo_modular AS "codigoModular", ruc,
              director_nombre AS "directorNombre",
              direccion_fiscal AS "direccionFiscal", pais,
              correo_soporte AS "correoSoporte", telefono_soporte AS "telefonoSoporte",
              hora_entrada::text AS "horaEntrada", hora_salida::text AS "horaSalida",
              zona_horaria AS "zonaHoraria",
              logo_archivo_id AS "logoArchivoId",
              logo_oscuro_archivo_id AS "logoOscuroArchivoId",
              marca_sidebar_svg AS "marcaSidebarSvg",
              plantilla_boleta AS "plantillaBoleta",
              plan,
              actualizado_en AS "actualizadoEn"
         FROM instituciones
        WHERE id = $1 AND eliminado_en IS NULL`,
      [institucionId],
    );
    if (!fila) throw new NoEncontrado('la institución', institucionId);
    return fila;
  }

  /**
   * Cambia el nombre, la firma de dirección, el logo o la plantilla —lo que venga—.
   *
   * El logo llega como el identificador de un archivo ya subido al ámbito
   * `institucion`; `null` lo quita y deja el escudo por defecto. El anterior
   * se retira con borrado lógico: ya no lo enlaza nada, y el barrido de
   * archivos recoge su contenido pasado el plazo de gracia.
   */
  async editar(
    actor: Actor,
    cambios: {
      nombre?: string;
      directorNombre?: string | null;
      codigoModular?: string | null;
      ruc?: string | null;
      direccionFiscal?: string | null;
      pais?: string | null;
      correoSoporte?: string | null;
      telefonoSoporte?: string | null;
      horaEntrada?: string | null;
      horaSalida?: string | null;
      logoArchivoId?: string | null;
      logoOscuroArchivoId?: string | null;
      marcaSidebarSvg?: string | null;
      plantillaBoleta?: string;
    },
  ): Promise<DatosInstitucionales> {
    const actual = await this.datos(actor.institucionId);
    const cambiaHorario = cambios.horaEntrada !== undefined || cambios.horaSalida !== undefined;
    if (cambiaHorario) {
      const { horaEntrada: entrada, horaSalida: salida } = cambios;
      const horaValida = (valor: unknown): valor is string =>
        typeof valor === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(valor);
      if (!(entrada === null && salida === null) &&
          !(horaValida(entrada) && horaValida(salida) && salida > entrada)) {
        throw new ReglaViolada('Define ambas horas en formato HH:mm. La salida debe ser posterior a la entrada.');
      }
    }
    const marca = cambios.marcaSidebarSvg == null ? null : sanearMarcaSidebar(cambios.marcaSidebarSvg);

    const nombre = cambios.nombre?.replace(/\s+/g, ' ').trim();
    if (cambios.nombre !== undefined && (!nombre || nombre.length < 3)) {
      throw new ReglaViolada(
        'El nombre del colegio necesita al menos tres letras',
      );
    }

    const directorNombre = cambios.directorNombre?.replace(/\s+/g, ' ').trim();
    const limpio = (valor: string | null | undefined) =>
      valor?.replace(/\s+/g, ' ').trim() || null;
    const codigoModular = limpio(cambios.codigoModular);
    const ruc = limpio(cambios.ruc);
    const direccionFiscal = limpio(cambios.direccionFiscal);
    const pais = limpio(cambios.pais);
    const correoSoporte = limpio(cambios.correoSoporte)?.toLowerCase() ?? null;
    const telefonoSoporte = limpio(cambios.telefonoSoporte);
    if (
      cambios.directorNombre !== undefined &&
      directorNombre &&
      directorNombre.length < 3
    ) {
      throw new ReglaViolada(
        'El nombre de dirección necesita al menos tres letras',
      );
    }

    if (
      cambios.plantillaBoleta !== undefined &&
      !(PLANTILLAS_BOLETA as readonly string[]).includes(
        cambios.plantillaBoleta,
      )
    ) {
      throw new ReglaViolada('Esa plantilla de libreta no existe', {
        plantilla: cambios.plantillaBoleta,
      });
    }

    const cambiaLogo =
      cambios.logoArchivoId !== undefined &&
      cambios.logoArchivoId !== actual.logoArchivoId;
    if (cambiaLogo && cambios.logoArchivoId) {
      await this.exigirLogoValido(cambios.logoArchivoId, actor);
    }
    const cambiaLogoOscuro =
      cambios.logoOscuroArchivoId !== undefined &&
      cambios.logoOscuroArchivoId !== actual.logoOscuroArchivoId;
    if (cambiaLogoOscuro && cambios.logoOscuroArchivoId) {
      await this.exigirLogoValido(cambios.logoOscuroArchivoId, actor);
    }

    await this.uow.ejecutar(async (gestor) => {
      await gestor.query(
        `UPDATE instituciones
            SET nombre           = COALESCE($2, nombre),
                director_nombre  = CASE WHEN $3 THEN $4 ELSE director_nombre END,
                codigo_modular   = CASE WHEN $5 THEN $6 ELSE codigo_modular END,
                ruc              = CASE WHEN $7 THEN $8 ELSE ruc END,
                direccion_fiscal = CASE WHEN $9 THEN $10 ELSE direccion_fiscal END,
                pais             = CASE WHEN $11 THEN $12 ELSE pais END,
                correo_soporte   = CASE WHEN $13 THEN $14 ELSE correo_soporte END,
                telefono_soporte = CASE WHEN $15 THEN $16 ELSE telefono_soporte END,
                logo_archivo_id  = CASE WHEN $17 THEN $18::uuid ELSE logo_archivo_id END,
                plantilla_boleta = COALESCE($19, plantilla_boleta),
                marca_sidebar_svg = CASE WHEN $20 THEN $21::text ELSE marca_sidebar_svg END,
                logo_oscuro_archivo_id = CASE WHEN $22 THEN $23::uuid ELSE logo_oscuro_archivo_id END,
                hora_entrada = CASE WHEN $24 THEN $25::time ELSE hora_entrada END,
                hora_salida = CASE WHEN $24 THEN $26::time ELSE hora_salida END,
                actualizado_en   = now()
          WHERE id = $1`,
        [
          actor.institucionId,
          nombre ?? null,
          cambios.directorNombre !== undefined,
          directorNombre || null,
          cambios.codigoModular !== undefined,
          codigoModular,
          cambios.ruc !== undefined,
          ruc,
          cambios.direccionFiscal !== undefined,
          direccionFiscal,
          cambios.pais !== undefined,
          pais,
          cambios.correoSoporte !== undefined,
          correoSoporte,
          cambios.telefonoSoporte !== undefined,
          telefonoSoporte,
          cambiaLogo,
          cambiaLogo ? (cambios.logoArchivoId ?? null) : null,
          cambios.plantillaBoleta ?? null,
          cambios.marcaSidebarSvg !== undefined,
          marca,
          cambiaLogoOscuro,
          cambios.logoOscuroArchivoId ?? null,
          cambiaHorario,
          cambios.horaEntrada ?? null,
          cambios.horaSalida ?? null,
        ],
      );

      const retirados = new Set([
        cambiaLogo ? actual.logoArchivoId : null,
        cambiaLogoOscuro ? actual.logoOscuroArchivoId : null,
      ]);
      for (const archivoId of retirados) {
        if (!archivoId) continue;
        await gestor.query(
          `UPDATE archivos SET eliminado_en = now()
            WHERE id = $1 AND eliminado_en IS NULL
              AND NOT EXISTS (
                SELECT 1 FROM instituciones
                 WHERE eliminado_en IS NULL
                   AND (logo_archivo_id = $1 OR logo_oscuro_archivo_id = $1)
              )`,
          [archivoId],
        );
      }

      await this.publicador.publicar(
        evento(
          EVENTOS.InstitucionActualizada,
          'institucion',
          actor.institucionId,
          { institucionId: actor.institucionId },
          actor.usuarioId,
        ),
      );
    });

    return this.datos(actor.institucionId);
  }

  /**
   * El logo tiene que ser una imagen que se pueda pintar en la libreta y que
   * haya subido quien lo pone: sin esto, cualquiera con el permiso podría
   * convertir en logo —y dejar legible para todo el colegio— el adjunto
   * privado de otra persona.
   */
  private async exigirLogoValido(
    archivoId: string,
    actor: Actor,
  ): Promise<void> {
    const archivo = await this.bd.uno<{ mime: string; subidoPor: string }>(
      `SELECT mime, subido_por AS "subidoPor"
         FROM archivos
        WHERE id = $1 AND eliminado_en IS NULL`,
      [archivoId],
    );

    if (!archivo || archivo.subidoPor !== actor.usuarioId) {
      throw new NoEncontrado('el archivo', archivoId);
    }
    if (!TIPOS_LOGO.includes(archivo.mime)) {
      throw new ReglaViolada('El logo tiene que ser una imagen PNG o JPG', {
        mime: archivo.mime,
      });
    }
  }
}
