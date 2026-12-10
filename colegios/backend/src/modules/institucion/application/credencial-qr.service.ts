import { Inject, Injectable } from '@nestjs/common';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';
import { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import { Publicador } from '../../../shared/eventos/publicador.service';
import { EVENTOS, evento } from '../../../shared/eventos/evento-dominio';
import type { Actor } from '../../../shared/autorizacion/actor';
import { NoEncontrado } from '../../../shared/common/errores/errores-dominio';
import {
  validarDisenoCredencialQr,
  type DisenoCredencialQr,
} from './diseno-credencial-qr';

@Injectable()
export class CredencialQrService {
  constructor(
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
    private readonly uow: UnidadDeTrabajo,
    private readonly publicador: Publicador,
  ) {}

  async leer(
    institucionId: string,
  ): Promise<{ diseno: DisenoCredencialQr | null }> {
    const fila = await this.bd.uno<{ diseno: DisenoCredencialQr | null }>(
      'SELECT diseno_credencial_qr AS diseno FROM instituciones WHERE id = $1 AND eliminado_en IS NULL',
      [institucionId],
    );
    if (!fila) throw new NoEncontrado('la institución', institucionId);
    return fila;
  }

  async guardar(actor: Actor, valor: unknown) {
    const diseno = validarDisenoCredencialQr(valor);
    await this.leer(actor.institucionId);
    await this.uow.ejecutar(async (gestor) => {
      await gestor.query(
        'UPDATE instituciones SET diseno_credencial_qr = $2::jsonb, actualizado_en = now() WHERE id = $1 AND eliminado_en IS NULL',
        [actor.institucionId, diseno === null ? null : JSON.stringify(diseno)],
      );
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
    return { diseno };
  }
}
