import { Column, Entity } from 'typeorm';
import { EntidadBase } from '../../../../shared/database/entidad-base';

/** La reunión de Meet que un docente abrió para una de sus asignaciones. */
@Entity('clases_en_vivo')
export class ClaseEnVivo extends EntidadBase {
  @Column({ name: 'asignacion_id', type: 'uuid' })
  asignacionId!: string;

  @Column({ name: 'titulo', type: 'varchar', length: 200 })
  titulo!: string;

  @Column({ name: 'inicia_en', type: 'timestamptz' })
  iniciaEn!: Date;

  @Column({ name: 'termina_en', type: 'timestamptz' })
  terminaEn!: Date;

  /** El enlace que generó Google; es lo que abre el botón «Unirte». */
  @Column({ name: 'meet_url', type: 'varchar', length: 300 })
  meetUrl!: string;

  /** El evento del calendario: hace falta para borrarlo si algo falla. */
  @Column({ name: 'google_evento_id', type: 'varchar', length: 200 })
  googleEventoId!: string;

  /**
   * Con qué cuenta se creó: el correo del docente si su colegio conectó su
   * Google Workspace, o nulo si fue con la cuenta organizadora de Kooaly. El
   * monitor y el borrado del evento hablan con Google como esa cuenta.
   */
  @Column({
    name: 'google_organizador',
    type: 'varchar',
    length: 254,
    nullable: true,
  })
  googleOrganizador!: string | null;

  /** Última vez que el monitor vio al anfitrión dentro de la reunión. */
  @Column({ name: 'anfitrion_visto_en', type: 'timestamptz', nullable: true })
  anfitrionVistoEn!: Date | null;
}
