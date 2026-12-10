import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { BienvenidaAlumnoService } from '../application/bienvenida.service';
import { GuardarBienvenidaDto } from './dto/bienvenida.dto';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { AlcanceService } from '../../../shared/autorizacion/alcance.service';
import {
  ActorActual,
  Permisos,
} from '../../../shared/autorizacion/decoradores';
import type { Actor } from '../../../shared/autorizacion/actor';
import {
  DatosInvalidos,
  NoEncontrado,
  SinPermiso,
} from '../../../shared/common/errores/errores-dominio';
import { ApoderadoAlumno } from '../infrastructure/entities/personas.entity';
import {
  CuentasService,
  type CuentasEliminadas,
  type CuentaCreada,
  type DetalleCuenta,
} from '../application/cuentas.service';
import {
  CrearCuentaDto,
  EliminarCuentasDto,
  EditarCuentaDto,
  RestablecerContrasenaDto,
} from './dto/cuentas.dto';
import {
  PersonasService,
  type CuentaDirectorio,
  type FichaAlumno,
  type FichaDocente,
  type PaginaDirectorio,
  type PupiloResumen,
  type RolDirectorio,
} from '../application/personas.service';
import {
  AccesosAdministrativosService,
  type AccesoAdministrativo,
  type CandidatoAdministracion,
} from '../application/accesos-administrativos.service';
import { PerfilService, type MiPerfil } from '../application/perfil.service';
import {
  ActualizarPerfilDto,
  ActualizarAvatarDto,
  AsignarAccesosDto,
  EstadoCuentaDto,
  VincularDto,
} from './dto/personas.dto';

@ApiTags('Personas')
@Controller('personas')
export class PersonasController {
  constructor(
    private readonly personas: PersonasService,
    private readonly cuentas: CuentasService,
    private readonly alcance: AlcanceService,
    private readonly accesos: AccesosAdministrativosService,
    private readonly perfil: PerfilService,
    private readonly bienvenida: BienvenidaAlumnoService,
  ) {}

  @Get('mi-bienvenida')
  @ApiOperation({ summary: 'Estado de la bienvenida del estudiante en sesión' })
  miBienvenida(@ActorActual() actor: Actor) {
    return this.bienvenida.estado(actor);
  }

  @Put('mi-bienvenida')
  @ApiOperation({ summary: 'Guarda o finaliza la bienvenida una sola vez por cuenta' })
  guardarMiBienvenida(@ActorActual() actor: Actor, @Body() dto: GuardarBienvenidaDto) {
    return this.bienvenida.guardar(actor, dto);
  }

  /** Mi perfil: lo que cuento de mí y lo que el colegio registra de mí. */
  @Get('mi-perfil')
  @ApiOperation({ summary: 'Perfil de la cuenta en sesión' })
  miPerfil(@ActorActual() actor: Actor): Promise<MiPerfil> {
    return this.perfil.miPerfil(actor);
  }

  /**
   * Cambia lo que la propia persona puede cambiar de su perfil. Sin permiso
   * especial: cada uno edita el suyo, y el servicio solo toca la cuenta del
   * actor, nunca una que llegue por parámetro.
   */
  @Patch('mi-perfil')
  @ApiOperation({ summary: 'Actualiza el perfil de la cuenta en sesión' })
  actualizarMiPerfil(
    @ActorActual() actor: Actor,
    @Body() dto: ActualizarPerfilDto,
  ): Promise<MiPerfil> {
    return this.perfil.actualizar(actor, dto);
  }

  @Patch('mi-perfil/avatar')
  @ApiOperation({
    summary: 'Asigna a mi cuenta una imagen de perfil ya validada',
  })
  actualizarMiAvatar(
    @ActorActual() actor: Actor,
    @Body() dto: ActualizarAvatarDto,
  ): Promise<{ avatarUrl: string }> {
    return this.perfil.actualizarAvatar(actor, dto.archivoId);
  }

  /** Los pupilos del apoderado en sesión: alimenta el selector de la barra. */
  @Get('mis-pupilos')
  @ApiOperation({ summary: 'Estudiantes a cargo del apoderado en sesión' })
  misPupilos(@ActorActual() actor: Actor): Promise<PupiloResumen[]> {
    if (!actor.apoderadoId) {
      throw new SinPermiso('Tu cuenta no tiene perfil de apoderado');
    }
    return this.personas.pupilosDe(actor.apoderadoId);
  }

  /**
   * Comprueba el alcance antes de responder: el rol «apoderado» abre el
   * endpoint, pero no sobre cualquier alumno.
   */
  @Get('alumnos/:id')
  @ApiOperation({
    summary: 'Ficha de un alumno, si el actor tiene alcance sobre él',
  })
  async alumno(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<PupiloResumen> {
    await this.alcance.exigirAccesoAlumno(actor, id, [
      'aulas',
      'cuentas',
      'pagos',
      'reportes',
    ]);

    const pupilos = actor.apoderadoId
      ? await this.personas.pupilosDe(actor.apoderadoId)
      : [];
    const encontrado = pupilos.find((p) => p.alumnoId === id);
    if (!encontrado) throw new NoEncontrado('el alumno', id);
    return encontrado;
  }

  /** Mi propia ficha; la pide el portal de alumnos para la página de perfil. */
  @Get('mi-ficha')
  @ApiOperation({ summary: 'Ficha escolar del alumno en sesión' })
  miFicha(@ActorActual() actor: Actor): Promise<FichaAlumno> {
    if (!actor.alumnoId)
      throw new NoEncontrado('la ficha', 'sin perfil de alumno');
    return this.personas.fichaDe(actor.alumnoId);
  }

  /** Ficha de un pupilo; la pide el portal de padres. */
  @Get('alumnos/:id/ficha')
  @ApiOperation({ summary: 'Ficha escolar de un alumno con alcance' })
  async fichaDe(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<FichaAlumno> {
    await this.alcance.exigirAccesoAlumno(actor, id, [
      'aulas',
      'cuentas',
      'pagos',
      'reportes',
    ]);
    return this.personas.fichaDe(id);
  }

  /* Leer el directorio no es gestionarlo: Aulas y Cursos lo abren para
     elegir un docente, y Mensajería para buscar con quién hablar. */
  @Get('directorio')
  @Permisos('usuario:ver')
  @ApiOperation({ summary: 'Cuentas por rol, para el panel de administración' })
  directorio(
    @ActorActual() actor: Actor,
    @Query('rol') rol: RolDirectorio,
    @Query('limite') limite?: string,
  ): Promise<PaginaDirectorio> {
    const permitidos: RolDirectorio[] = ['alumno', 'docente', 'apoderado'];
    if (!permitidos.includes(rol)) {
      throw new DatosInvalidos(
        `El rol debe ser uno de: ${permitidos.join(', ')}`,
      );
    }
    return this.personas.directorio(
      rol,
      actor.institucionId,
      limite ? Number(limite) : 5,
    );
  }

  /** Mi legajo docente; lo pide el portal de profesores para el perfil. */
  @Get('alumnos-sin-aula')
  @Permisos('matricula:gestionar')
  @ApiOperation({ summary: 'Alumnos sin matrícula activa este año' })
  sinAula(@ActorActual() actor: Actor): Promise<CuentaDirectorio[]> {
    return this.personas.alumnosSinAula(actor.institucionId);
  }

  @Patch('cuentas/:id/estado')
  @Permisos('usuario:gestionar')
  @ApiOperation({ summary: 'Suspende o reactiva una cuenta' })
  async cambiarEstado(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EstadoCuentaDto,
  ): Promise<{ usuarioId: string; activa: boolean }> {
    await this.accesos.exigirPuedeTocar(actor, id);
    return this.personas.cambiarEstadoCuenta(
      id,
      dto.activa,
      actor.institucionId,
    );
  }

  /* ── Accesos administrativos ───────────────────────────────
     Solo para la cuenta de dirección; el servicio lo comprueba. El permiso
     de cuentas va además, para que el guarda corte antes a quien no tiene
     nada que ver con el panel. */

  @Get('administradores')
  @Permisos('usuario:gestionar')
  @ApiOperation({ summary: 'Cuentas con algún acceso al panel' })
  administradores(
    @ActorActual() actor: Actor,
  ): Promise<AccesoAdministrativo[]> {
    return this.accesos.listar(actor);
  }

  @Get('administradores/candidatos')
  @Permisos('usuario:gestionar')
  @ApiOperation({ summary: 'Cuentas a las que se les puede dar acceso' })
  candidatosAdministracion(
    @ActorActual() actor: Actor,
  ): Promise<CandidatoAdministracion[]> {
    return this.accesos.candidatos(actor);
  }

  @Put('administradores/:usuarioId')
  @Permisos('usuario:gestionar')
  @ApiOperation({
    summary: 'Fija los módulos del panel que administra una cuenta',
  })
  asignarAccesos(
    @ActorActual() actor: Actor,
    @Param('usuarioId', ParseUUIDPipe) usuarioId: string,
    @Body() dto: AsignarAccesosDto,
  ): Promise<AccesoAdministrativo | null> {
    return this.accesos.asignar(actor, usuarioId, dto.modulos);
  }

  @Get('mi-ficha-docente')
  @ApiOperation({ summary: 'Ficha del docente en sesión' })
  miFichaDocente(@ActorActual() actor: Actor): Promise<FichaDocente> {
    if (!actor.docenteId) {
      throw new NoEncontrado('la ficha', 'sin perfil de docente');
    }
    return this.personas.fichaDocenteDe(actor.docenteId);
  }

  @Post('vinculos')
  @Permisos('vinculo:gestionar')
  @ApiOperation({ summary: 'Vincula un apoderado con un alumno' })
  vincular(@Body() dto: VincularDto): Promise<ApoderadoAlumno> {
    return this.personas.vincular({
      apoderadoId: dto.apoderadoId,
      alumnoId: dto.alumnoId,
      parentesco: dto.parentesco,
      esPrincipal: dto.esPrincipal ?? false,
    });
  }

  /**
   * Cierra el vínculo: el apoderado deja de ver al alumno en el acto. Los
   * dos ids van en la ruta, así el guardia de alcance comprueba que los dos
   * son del colegio de quien pide.
   */
  @Delete('vinculos/:apoderadoId/:alumnoId')
  @Permisos('vinculo:gestionar')
  @ApiOperation({ summary: 'Desvincula un apoderado de un alumno' })
  desvincular(
    @Param('apoderadoId', ParseUUIDPipe) apoderadoId: string,
    @Param('alumnoId', ParseUUIDPipe) alumnoId: string,
  ): Promise<void> {
    return this.personas.desvincular(apoderadoId, alumnoId);
  }

  /**
   * Da de alta una cuenta del colegio.
   *
   * Es el único camino: no hay registro público. Devuelve la contraseña
   * provisional cuando la generó el sistema, y esa es la única vez que se
   * puede leer —después solo queda su resumen cifrado—.
   */
  @Post('cuentas')
  @Permisos('usuario:gestionar')
  @ApiOperation({ summary: 'Crea una cuenta con su rol y su perfil' })
  crearCuenta(
    @ActorActual() actor: Actor,
    @Body() dto: CrearCuentaDto,
  ): Promise<CuentaCreada> {
    /* Una cuenta de administración completa lo puede todo, incluso tocar a
       las demás: darla es cosa de la dirección, no de quien lleva Cuentas. */
    if (dto.papel === 'admin' && !actor.superAdmin) {
      throw new SinPermiso(
        'Solo la cuenta de dirección puede crear cuentas de administración',
      );
    }
    return this.cuentas.crear(dto, actor);
  }

  /**
   * Una cuenta con su perfil, para la pantalla de edición.
   *
   * Va después de las rutas fijas de `cuentas/…` en el mismo prefijo, así que
   * el parámetro se valida como UUID: sin eso, `cuentas/lo-que-sea` entraría
   * aquí y acabaría en un error de la base en vez de un 400.
   */
  @Get('cuentas/:id')
  @Permisos('usuario:ver')
  @ApiOperation({ summary: 'Datos de una cuenta con su perfil' })
  cuenta(@Param('id', ParseUUIDPipe) id: string): Promise<DetalleCuenta> {
    return this.cuentas.detalle(id);
  }

  @Patch('cuentas/:id')
  @Permisos('usuario:gestionar')
  @ApiOperation({ summary: 'Cambia los datos de una cuenta y de su perfil' })
  async editarCuenta(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EditarCuentaDto,
  ): Promise<DetalleCuenta> {
    await this.accesos.exigirPuedeTocar(actor, id);
    return this.cuentas.editar(id, dto, actor);
  }

  /**
   * Baja una o varias cuentas en una única transacción. Nunca borra su
   * historial: conserva las referencias académicas y financieras, pero quita
   * el acceso, revoca sesiones y las retira de los directorios operativos.
   */
  @Delete('cuentas')
  @Permisos('usuario:gestionar')
  @ApiOperation({ summary: 'Elimina lógicamente cuentas sin historial activo' })
  async eliminarCuentas(
    @ActorActual() actor: Actor,
    @Body() dto: EliminarCuentasDto,
  ): Promise<CuentasEliminadas> {
    await Promise.all(
      dto.usuarioIds.map((usuarioId) =>
        this.accesos.exigirPuedeTocar(actor, usuarioId),
      ),
    );
    return this.cuentas.eliminarVarias(dto.usuarioIds, actor);
  }

  /**
   * Le pone una contraseña nueva a una cuenta y cierra sus sesiones.
   *
   * La provisional que devuelve solo viaja esta vez: después queda únicamente
   * su resumen cifrado, así que el portal tiene que enseñarla en el acto.
   */
  @Post('cuentas/:id/contrasena')
  @Permisos('usuario:gestionar')
  @ApiOperation({ summary: 'Restablece la contraseña de una cuenta' })
  async restablecerContrasena(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RestablecerContrasenaDto,
  ): Promise<{ contrasenaProvisional: string | null }> {
    await this.accesos.exigirPuedeTocar(actor, id);
    return this.cuentas.restablecerContrasena(
      id,
      dto.contrasena,
      actor.institucionId,
      actor.usuarioId,
    );
  }
}
