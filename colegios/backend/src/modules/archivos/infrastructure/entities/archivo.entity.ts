import { Column, Entity, Index, Unique } from 'typeorm';
import { EntidadBase } from '../../../../shared/database/entidad-base';

export type EstadoAnalisis = 'pendiente' | 'limpio' | 'infectado';

/**
 * Archivo en el almacén.
 *
 * El contenido pasa por validación de firma y tamaño en un flujo acotado; aquí
 * solo quedan los metadatos. «limpio» significa admitido por esa política, no
 * escaneado por antivirus. Los otros estados permiten integrar un analizador
 * asíncrono en el futuro; no hay ninguno configurado actualmente.
 */
@Entity('archivos')
@Unique('uq_archivo_ubicacion', ['bucket', 'clave'])
export class Archivo extends EntidadBase {
  @Index()
  @Column({ name: 'ambito', type: 'varchar', length: 30 })
  ambito!: string;

  @Column({ name: 'bucket', type: 'varchar', length: 60 })
  bucket!: string;

  @Column({ name: 'clave', type: 'varchar', length: 300 })
  clave!: string;

  @Column({ name: 'nombre_original', type: 'varchar', length: 260 })
  nombreOriginal!: string;

  @Column({ name: 'mime', type: 'varchar', length: 120 })
  mime!: string;

  @Column({ name: 'bytes', type: 'bigint' })
  bytes!: string;

  /** Permite no volver a guardar lo mismo dos veces. */
  @Index()
  @Column({ name: 'checksum', type: 'varchar', length: 64, nullable: true })
  checksum!: string | null;

  @Column({ name: 'subido_por', type: 'uuid', nullable: true })
  subidoPor!: string | null;

  @Column({
    name: 'estado_analisis',
    type: 'varchar',
    length: 15,
    default: 'pendiente',
  })
  estadoAnalisis!: EstadoAnalisis;

  get sePuedeDescargar(): boolean {
    return this.estadoAnalisis === 'limpio';
  }
}
