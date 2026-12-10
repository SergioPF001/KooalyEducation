import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ActorActual,
  Permisos,
} from '../../../shared/autorizacion/decoradores';
import type { Actor } from '../../../shared/autorizacion/actor';
import { SinPermiso } from '../../../shared/common/errores/errores-dominio';
import {
  ContenidoService,
  type BloqueVisto,
  type TemarioUnidad,
} from '../application/contenido.service';
import {
  AnunciosService,
  type AnuncioResumen,
  type AnuncioVisto,
} from '../application/anuncios.service';
import { AnuncioCurso } from '../infrastructure/entities/anuncio.entity';
import { TemarioService } from '../application/temario.service';
import {
  BloqueContenido,
  Leccion,
  Unidad,
} from '../infrastructure/entities/contenido.entity';
import {
  AgregarBloqueDto,
  CrearLeccionDto,
  CrearUnidadDto,
  EditarBloqueDto,
  EditarLeccionDto,
  GuardarCuerpoDto,
  CrearAnuncioDto,
  EditarAnuncioDto,
  ProgresoDto,
  PublicarDto,
  RenombrarDto,
  ReordenarDto,
} from './dto/contenido.dto';

/**
 * El temario: lo que lee el alumno y lo que arma el docente.
 *
 * La lectura no lleva permiso porque cualquiera con sesión que llegue a una
 * asignación puede ver su temario —el filtro real es que al alumno solo le
 * salen las lecciones publicadas; el docente que la dicta ve también sus
 * borradores—. La escritura sí: `contenido:gestionar` abre la
 * puerta —lo tienen docentes y administración— y el caso de uso comprueba
 * además que sea el docente de *esa* asignación. No se usa `curso:gestionar`
 * porque ese es el del catálogo del colegio: un docente escribe el material de
 * lo que dicta sin poder crear ni borrar cursos.
 */
@ApiTags('Contenido')
@Controller('contenido')
export class ContenidoController {
  constructor(
    private readonly contenido: ContenidoService,
    private readonly temario: TemarioService,
    private readonly anuncios: AnunciosService,
  ) {}

  // ── Lectura ───────────────────────────────────────────────

  @Get('temario/:asignacionId')
  @ApiOperation({
    summary: 'Temario de una asignación con el avance del alumno',
  })
  temarioDe(
    @ActorActual() actor: Actor,
    @Param('asignacionId', ParseUUIDPipe) asignacionId: string,
  ): Promise<TemarioUnidad[]> {
    return this.contenido.temarioDe(asignacionId, actor);
  }

  @Get('lecciones/:id/bloques')
  @ApiOperation({ summary: 'Contenido de una lección, con sus archivos' })
  bloques(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<BloqueVisto[]> {
    return this.contenido.bloquesDeLeccion(id, actor);
  }

  @Post('lecciones/:id/progreso')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Marca por dónde va el alumno en el temario' })
  async progreso(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ProgresoDto,
  ): Promise<void> {
    /* El progreso es del alumno que lo marca y de nadie más: sin perfil de
       alumno no hay avance que guardar. */
    if (!actor.alumnoId) {
      throw new SinPermiso('Tu cuenta no tiene perfil de alumno');
    }
    await this.contenido.marcarProgreso(id, actor, dto.estado);
  }

  // ── Unidades ──────────────────────────────────────────────

  @Post('unidades')
  @Permisos('contenido:gestionar')
  @ApiOperation({ summary: 'Crea una unidad del temario' })
  crearUnidad(
    @ActorActual() actor: Actor,
    @Body() dto: CrearUnidadDto,
  ): Promise<Unidad> {
    return this.temario.crearUnidad(dto, actor);
  }

  @Patch('unidades/:id')
  @Permisos('contenido:gestionar')
  @ApiOperation({ summary: 'Renombra una unidad' })
  renombrarUnidad(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RenombrarDto,
  ): Promise<Unidad> {
    return this.temario.renombrarUnidad(id, dto.titulo, actor);
  }

  @Delete('unidades/:id')
  @Permisos('contenido:gestionar')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Retira una unidad con sus lecciones' })
  eliminarUnidad(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.temario.eliminarUnidad(id, actor);
  }

  // ── Lecciones ─────────────────────────────────────────────

  @Post('lecciones')
  @Permisos('contenido:gestionar')
  @ApiOperation({ summary: 'Crea una lección en borrador' })
  crearLeccion(
    @ActorActual() actor: Actor,
    @Body() dto: CrearLeccionDto,
  ): Promise<Leccion> {
    return this.temario.crearLeccion(dto, actor);
  }

  @Patch('lecciones/:id')
  @Permisos('contenido:gestionar')
  @ApiOperation({ summary: 'Cambia el título o el orden de una lección' })
  editarLeccion(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EditarLeccionDto,
  ): Promise<Leccion> {
    return this.temario.editarLeccion(id, dto, actor);
  }

  @Post('lecciones/:id/publicar')
  @Permisos('contenido:gestionar')
  @ApiOperation({ summary: 'Publica la lección o la devuelve a borrador' })
  publicar(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PublicarDto,
  ): Promise<Leccion> {
    return this.temario.publicarLeccion(id, dto.publicada, actor);
  }

  @Delete('lecciones/:id')
  @Permisos('contenido:gestionar')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Retira una lección con su contenido' })
  eliminarLeccion(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.temario.eliminarLeccion(id, actor);
  }

  // ── Bloques ───────────────────────────────────────────────

  @Post('bloques')
  @Permisos('contenido:gestionar')
  @ApiOperation({ summary: 'Añade un bloque al final de la lección' })
  agregarBloque(
    @ActorActual() actor: Actor,
    @Body() dto: AgregarBloqueDto,
  ): Promise<BloqueContenido> {
    return this.temario.agregarBloque(dto, actor);
  }

  @Patch('bloques/:id')
  @Permisos('contenido:gestionar')
  @ApiOperation({ summary: 'Cambia el cuerpo o la posición de un bloque' })
  editarBloque(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EditarBloqueDto,
  ): Promise<BloqueContenido> {
    return this.temario.editarBloque(id, dto, actor);
  }

  @Delete('bloques/:id')
  @Permisos('contenido:gestionar')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Quita un bloque de la lección' })
  eliminarBloque(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.temario.eliminarBloque(id, actor);
  }

  /**
   * Guarda el cuerpo completo de una lección.
   *
   * `PUT` y no `POST` porque reemplaza: mandar dos veces el mismo cuerpo deja
   * la lección igual, no con los bloques repetidos.
   */
  @Put('lecciones/:id/bloques')
  @Permisos('contenido:gestionar')
  @ApiOperation({ summary: 'Reemplaza el cuerpo de una lección, en orden' })
  guardarCuerpo(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: GuardarCuerpoDto,
  ): Promise<BloqueContenido[]> {
    return this.temario.guardarCuerpo(id, dto.bloques, actor);
  }

  @Post('lecciones/:id/reordenar')
  @Permisos('contenido:gestionar')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Fija el orden de los bloques de una lección' })
  reordenar(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReordenarDto,
  ): Promise<void> {
    return this.temario.reordenarBloques(id, dto.orden, actor);
  }

  // ── Anuncios del curso ────────────────────────────────────

  /**
   * Los avisos de un curso.
   *
   * Sin permiso de escritura: cualquiera con acceso al curso los lee, y el
   * caso de uso decide si además enseña los borradores —solo a su docente—.
   */
  @Get('anuncios/:asignacionId')
  @ApiOperation({ summary: 'Avisos de un curso' })
  anunciosDe(
    @ActorActual() actor: Actor,
    @Param('asignacionId', ParseUUIDPipe) asignacionId: string,
  ): Promise<AnuncioVisto[]> {
    return this.anuncios.deAsignacion(asignacionId, actor);
  }

  /**
   * El índice de avisos, sin el cuerpo: es lo que pinta el temario. El texto
   * se pide al abrir cada uno, así que entrar al curso no arrastra todos los
   * avisos del año.
   */
  @Get('anuncios/:asignacionId/resumen')
  @ApiOperation({ summary: 'Índice de avisos de un curso, sin el cuerpo' })
  resumenDeAnuncios(
    @ActorActual() actor: Actor,
    @Param('asignacionId', ParseUUIDPipe) asignacionId: string,
  ): Promise<AnuncioResumen[]> {
    return this.anuncios.resumenDeAsignacion(asignacionId, actor);
  }

  @Get('anuncio/:id')
  @ApiOperation({ summary: 'Un aviso completo' })
  anuncio(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AnuncioVisto> {
    return this.anuncios.detalle(id, actor);
  }

  @Post('anuncios')
  @Permisos('contenido:gestionar')
  @ApiOperation({ summary: 'Redacta un aviso en borrador' })
  crearAnuncio(
    @ActorActual() actor: Actor,
    @Body() dto: CrearAnuncioDto,
  ): Promise<AnuncioCurso> {
    return this.anuncios.crear(dto, actor);
  }

  @Patch('anuncios/:id')
  @Permisos('contenido:gestionar')
  @ApiOperation({ summary: 'Cambia el título o el cuerpo de un aviso' })
  editarAnuncio(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EditarAnuncioDto,
  ): Promise<AnuncioCurso> {
    return this.anuncios.editar(id, dto, actor);
  }

  @Post('anuncios/:id/publicar')
  @Permisos('contenido:gestionar')
  @ApiOperation({ summary: 'Publica el aviso o lo devuelve a borrador' })
  publicarAnuncio(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PublicarDto,
  ): Promise<AnuncioCurso> {
    return this.anuncios.publicar(id, dto.publicada, actor);
  }

  @Delete('anuncios/:id')
  @Permisos('contenido:gestionar')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Retira un aviso' })
  eliminarAnuncio(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.anuncios.eliminar(id, actor);
  }

  @Post('anuncios/:id/leido')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Marca el aviso como leído por quien lo pide' })
  marcarAnuncioLeido(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.anuncios.marcarLeido(id, actor);
  }
}
