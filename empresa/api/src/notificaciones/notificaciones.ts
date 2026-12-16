import { Controller, Get, HttpCode, NotFoundException, Param, Post } from '@nestjs/common';
import { UsuarioActual, type Usuario } from '../auth/sesion';
import { Bd, type Consultor } from '../bd/bd.service';
import { exigirUuid } from '../comun/comun';

export interface Notificacion {
  tipo: string;
  titulo: string;
  texto?: string | null;
  /** Ruta del panel a la que lleva el aviso (`/suscripciones/…`). */
  enlace?: string | null;
}

/**
 * Deja un aviso en la campana del panel. El destino es una persona o todo el
 * equipo de Kooaly (un aviso por cada asesor y administrador activo). Recibe
 * el consultor de la transacción en curso: el aviso se guarda junto con el
 * cambio que lo origina, o no se guarda.
 */
export async function notificar(
  bd: Consultor,
  destino: string | 'equipo',
  aviso: Notificacion,
): Promise<void> {
  const valores = [
    aviso.tipo,
    aviso.titulo.slice(0, 200),
    aviso.texto?.slice(0, 500) ?? null,
    aviso.enlace ?? null,
  ];
  if (destino === 'equipo') {
    await bd.comoSistema((s) =>
      s.ejecutar(
        `INSERT INTO notificaciones (usuario_id, tipo, titulo, texto, enlace)
         SELECT id, $1, $2, $3, $4 FROM usuarios WHERE rol IN ('asesor', 'admin') AND activo`,
        valores,
      ),
    );
    return;
  }
  // El aviso es para otra persona: la sesión en curso no puede escribir en su campana.
  await bd.comoSistema((s) =>
    s.ejecutar(
      `INSERT INTO notificaciones (usuario_id, tipo, titulo, texto, enlace) VALUES ($5, $1, $2, $3, $4)`,
      [...valores, destino],
    ),
  );
}

@Controller('notificaciones')
export class NotificacionesController {
  constructor(private readonly bd: Bd) {}

  /** Las últimas 30 y cuántas quedan sin leer. */
  @Get()
  async listar(@UsuarioActual() usuario: Usuario) {
    const [lista, conteo] = await Promise.all([
      this.bd.consultar(
        `SELECT id, tipo, titulo, texto, enlace, leida_en, creado_en FROM notificaciones
          WHERE usuario_id = $1 ORDER BY creado_en DESC LIMIT 30`,
        [usuario.id],
      ),
      this.bd.uno<{ sin_leer: number }>(
        `SELECT count(*)::int AS sin_leer FROM notificaciones WHERE usuario_id = $1 AND leida_en IS NULL`,
        [usuario.id],
      ),
    ]);
    return { notificaciones: lista, sinLeer: conteo?.sin_leer ?? 0 };
  }

  @HttpCode(204)
  @Post('leer')
  async leerTodas(@UsuarioActual() usuario: Usuario) {
    await this.bd.ejecutar(
      `UPDATE notificaciones SET leida_en = now() WHERE usuario_id = $1 AND leida_en IS NULL`,
      [usuario.id],
    );
  }

  @HttpCode(204)
  @Post(':id/leer')
  async leer(@Param('id') id: string, @UsuarioActual() usuario: Usuario) {
    exigirUuid(id, 'la notificación');
    const n = await this.bd.ejecutar(
      `UPDATE notificaciones SET leida_en = COALESCE(leida_en, now()) WHERE id = $1 AND usuario_id = $2`,
      [id, usuario.id],
    );
    if (!n) throw new NotFoundException('No encontramos la notificación');
  }
}
