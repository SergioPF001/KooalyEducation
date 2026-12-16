import { NotFoundException } from '@nestjs/common';
import { esEquipo, type Usuario } from '../auth/sesion';
import type { Consultor } from '../bd/bd.service';

/**
 * Un cliente solo ve lo suyo; el equipo ve todo. Lo ajeno responde 404 y no
 * 403: así no se puede averiguar qué identificadores existen.
 */
export function exigirAcceso(clienteId: string, usuario: Usuario, que = 'el recurso'): void {
  if (!esEquipo(usuario) && clienteId !== usuario.id) {
    throw new NotFoundException(`No encontramos ${que}`);
  }
}

export async function registrarActividad(
  bd: Consultor,
  datos: {
    solicitudId?: string | null;
    suscripcionId?: string | null;
    autorId?: string | null;
    tipo: string;
    texto: string;
    visibleCliente?: boolean;
  },
): Promise<void> {
  // El historial lo escribe el servidor: nadie puede añadir ni cambiar entradas por su cuenta.
  await bd.comoSistema((s) =>
    s.ejecutar(
      `INSERT INTO actividad (solicitud_id, suscripcion_id, autor_id, tipo, texto, visible_cliente)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        datos.solicitudId ?? null,
        datos.suscripcionId ?? null,
        datos.autorId ?? null,
        datos.tipo,
        datos.texto,
        datos.visibleCliente ?? false,
      ],
    ),
  );
}

export const NOMBRE_PLAN: Record<string, string> = {
  mensual: 'Mensual',
  anual: 'Anual',
  personalizado: 'Personalizado',
};

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Un id mal formado es un 404, no un error de Postgres. */
export function exigirUuid(id: string, que = 'el recurso'): void {
  if (!UUID.test(id)) throw new NotFoundException(`No encontramos ${que}`);
}
