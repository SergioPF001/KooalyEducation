import { Readable } from 'node:stream';
import { buffer } from 'node:stream/consumers';
import type { Actor } from '../../../shared/autorizacion/actor';
import type { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import type { AppConfig } from '../../../shared/config/config.module';
import type { AlmacenArchivos } from '../domain/almacen';
import { PoliticaArchivos } from '../domain/politica-archivos';
import { Archivo } from '../infrastructure/entities/archivo.entity';
import type { RegistroGuardianes } from './registro-guardianes';
import { ArchivosService } from './archivos.service';

describe('autorización de archivos', () => {
  const actor = (roles: string[] = []): Actor => ({
    usuarioId: 'visitante',
    institucionId: 'colegio',
    roles,
    permisos: new Set(),
    alumnoId: null,
    docenteId: null,
    apoderadoId: null,
    superAdmin: false,
  });
  let archivo: Archivo;
  let servicio: ArchivosService;
  const guardian = { alguienPermite: jest.fn() };
  const repo = { findOne: jest.fn(), create: jest.fn(), save: jest.fn() };
  const eliminarContenido = jest.fn();
  const guardar = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    archivo = Object.assign(new Archivo(), {
      id: 'archivo',
      subidoPor: 'propietario',
      ambito: 'mensajes',
      mime: 'application/pdf',
      nombreOriginal: 'tarea.pdf',
      bytes: '12',
      creadoEn: new Date(),
      estadoAnalisis: 'limpio',
    });
    repo.findOne.mockResolvedValue(archivo);
    repo.create.mockImplementation((datos: Partial<Archivo>) =>
      Object.assign(archivo, datos),
    );
    guardian.alguienPermite.mockResolvedValue(false);
    eliminarContenido.mockResolvedValue(undefined);
    guardar.mockImplementation(async (datos: { contenido: Readable }) => {
      const bytes = await buffer(datos.contenido);
      return {
        bucket: 'local',
        clave: 'contenido/uuid.pdf',
        bytes: bytes.length,
        checksum: 'hash',
      };
    });
    servicio = new ArchivosService(
      { repositorio: () => repo } as unknown as UnidadDeTrabajo,
      new PoliticaArchivos({
        get: () => 5 * 1024 * 1024,
      } as unknown as AppConfig),
      guardian as unknown as RegistroGuardianes,
      { guardar, eliminar: eliminarContenido } as unknown as AlmacenArchivos,
    );
  });

  it('oculta metadatos si se cambia el ID hacia un adjunto ajeno', async () => {
    await expect(servicio.fichaDe('archivo', actor())).rejects.toMatchObject({
      codigo: 'NO_ENCONTRADO',
    });
  });

  it('un delegado de pagos no puede leer conversaciones o reutilizar adjuntos ajenos', async () => {
    await expect(
      servicio.fichaDe('archivo', actor(['admin_pagos'])),
    ).rejects.toMatchObject({ codigo: 'NO_ENCONTRADO' });
    await expect(
      servicio.exigirAvatarPropio('archivo', actor(['admin_pagos'])),
    ).rejects.toMatchObject({ codigo: 'NO_ENCONTRADO' });
  });

  it('conserva las fotos de perfiles en los módulos administrativos', async () => {
    archivo.ambito = 'avatares';
    archivo.mime = 'image/png';
    await expect(
      servicio.fichaDe('archivo', actor(['admin_resenas'])),
    ).resolves.toMatchObject({ id: 'archivo' });
  });

  it('el padre solo entra cuando el guardián confirma la relación con el recurso', async () => {
    const padre = { ...actor(['apoderado']), apoderadoId: 'apoderado' };
    await expect(servicio.fichaDe('archivo', padre)).rejects.toMatchObject({
      codigo: 'NO_ENCONTRADO',
    });
    guardian.alguienPermite.mockResolvedValue(true);
    await expect(servicio.fichaDe('archivo', padre)).resolves.toMatchObject({
      id: 'archivo',
    });
  });

  it('conserva el acceso del propietario y del módulo correcto', async () => {
    await expect(
      servicio.fichaDe('archivo', { ...actor(), usuarioId: 'propietario' }),
    ).resolves.toMatchObject({ id: 'archivo' });
    await expect(
      servicio.fichaDe('archivo', actor(['admin_mensajeria'])),
    ).resolves.toMatchObject({ id: 'archivo' });
  });

  it('retira el contenido cuando falla el registro en base de datos', async () => {
    repo.save.mockRejectedValue(new Error('base no disponible'));
    await expect(
      servicio.subir(
        {
          ambito: 'contenido',
          nombreOriginal: 'tarea.pdf',
          mime: 'application/pdf',
          bytes: 0,
          contenido: Readable.from([Buffer.from('%PDF-1.7\n%%EOF')]),
        },
        actor(),
      ),
    ).rejects.toThrow('base no disponible');
    expect(eliminarContenido).toHaveBeenCalledWith('contenido/uuid.pdf');
  });
});
