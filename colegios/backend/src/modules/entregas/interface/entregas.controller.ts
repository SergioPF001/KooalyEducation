import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ActorActual,
  Permisos,
} from '../../../shared/autorizacion/decoradores';
import type { Actor } from '../../../shared/autorizacion/actor';
import {
  EntregasService,
  type EntregaPropia,
  type FilaRevision,
  type IntentoEnCurso,
  type IntentoRevision,
} from '../application/entregas.service';
import { IntentoEvaluacion } from '../infrastructure/entities/entrega.entity';
import {
  EnviarEntregaDto,
  EnviarIntentoDto,
  RespuestaDto,
} from './dto/entregas.dto';

@ApiTags('Entregas')
@Controller('entregas')
export class EntregasController {
  constructor(private readonly entregas: EntregasService) {}

  @Post()
  @Permisos('entrega:enviar')
  @ApiOperation({ summary: 'Envía o reenvía la entrega de una actividad' })
  enviar(
    @ActorActual() actor: Actor,
    @Body() dto: EnviarEntregaDto,
  ): Promise<EntregaPropia> {
    return this.entregas.enviar(dto, actor);
  }

  /**
   * Lo que el propio alumno mandó.
   *
   * Sin permiso: cualquiera con sesión puede pedir *la suya*, y el caso de uso
   * la resuelve contra su perfil de alumno, no contra un identificador que
   * venga del cliente.
   */
  @Get('mia/:actividadId')
  @ApiOperation({ summary: 'La entrega propia de una actividad' })
  mia(
    @ActorActual() actor: Actor,
    @Param('actividadId', ParseUUIDPipe) actividadId: string,
  ): Promise<EntregaPropia | null> {
    return this.entregas.miEntregaDe(actividadId, actor);
  }

  @Get('grupo/:actividadId')
  @ApiOperation({ summary: 'El equipo del alumno en una tarea grupal' })
  miGrupo(
    @ActorActual() actor: Actor,
    @Param('actividadId', ParseUUIDPipe) actividadId: string,
  ): Promise<EntregaPropia['grupo']> {
    return this.entregas.miGrupoDe(actividadId, actor);
  }

  /** La entrega de un pupilo, en modalidad de consulta para su apoderado. */
  @Get('actividad/:actividadId/alumno/:alumnoId')
  @ApiOperation({ summary: 'Entrega de un pupilo para su apoderado' })
  deAlumno(
    @ActorActual() actor: Actor,
    @Param('actividadId', ParseUUIDPipe) actividadId: string,
    @Param('alumnoId', ParseUUIDPipe) alumnoId: string,
  ): Promise<EntregaPropia | null> {
    return this.entregas.entregaDeAlumnoConAlcance(
      actividadId,
      alumnoId,
      actor,
    );
  }

  @Get('actividad/:id')
  @Permisos('entrega:ver')
  @ApiOperation({ summary: 'Entregas de una actividad, para revisión' })
  deActividad(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<FilaRevision[]> {
    return this.entregas.deActividad(id, actor);
  }

  @Get(':id/detalle')
  @Permisos('entrega:ver')
  @ApiOperation({ summary: 'El contenido de una entrega, con sus archivos' })
  detalle(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<EntregaPropia | null> {
    return this.entregas.paraRevisar(id, actor);
  }

  /**
   * El intento de evaluación de un alumno, con sus respuestas.
   *
   * Sin permiso de revisión: también lo pide el propio alumno para ver cómo le
   * fue. Quién puede mirar el intento de quién lo decide el caso de uso, que
   * es donde está el dato de qué curso dicta cada docente.
   */
  @Get('actividad/:id/alumno/:alumnoId/intento')
  @ApiOperation({ summary: 'El intento de un alumno, para corregirlo' })
  intento(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('alumnoId', ParseUUIDPipe) alumnoId: string,
    /* Sin número, el último enviado. */
    @Query('numero', new ParseIntPipe({ optional: true })) numero?: number,
  ): Promise<IntentoRevision | null> {
    return this.entregas.intentoDeAlumno(id, alumnoId, actor, numero);
  }

  @Post('actividades/:id/intento')
  @Permisos('entrega:enviar')
  @ApiOperation({ summary: 'Abre un intento de evaluación' })
  iniciar(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<IntentoEvaluacion> {
    return this.entregas.iniciarIntento(id, actor);
  }

  /**
   * El intento que el alumno tiene a medio rendir, si hay uno.
   *
   * Es lo que permite retomar el examen tal como quedó después de un
   * refresco de página o un corte de conexión, en vez de ofrecer abrir uno
   * nuevo que ya no queda.
   */
  @Get('actividades/:id/intento-en-curso')
  @Permisos('entrega:enviar')
  @ApiOperation({
    summary: 'El intento sin enviar de la propia sesión, si hay uno',
  })
  intentoEnCurso(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<IntentoEnCurso | null> {
    return this.entregas.intentoAbiertoDe(id, actor);
  }

  @Post('intentos/:id/enviar')
  @Permisos('entrega:enviar')
  @ApiOperation({ summary: 'Envía el intento y lo corrige' })
  enviarIntento(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EnviarIntentoDto,
  ): Promise<IntentoEvaluacion> {
    return this.entregas.enviarIntento(id, dto.respuestas, actor);
  }

  /**
   * Autoguarda la respuesta de una sola pregunta mientras se rinde.
   *
   * Sin esto, todo lo respondido vivía solo en el navegador hasta el envío
   * final: una desconexión a mitad de examen no dejaba nada guardado.
   */
  @Post('intentos/:id/respuestas')
  @Permisos('entrega:enviar')
  @ApiOperation({ summary: 'Autoguarda la respuesta de una pregunta' })
  guardarRespuesta(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RespuestaDto,
  ): Promise<void> {
    return this.entregas.guardarRespuesta(id, dto, actor);
  }
}
