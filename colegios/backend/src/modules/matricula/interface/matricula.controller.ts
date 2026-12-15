import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ActorActual,
  Permisos,
  Personal,
} from '../../../shared/autorizacion/decoradores';
import type { Actor } from '../../../shared/autorizacion/actor';
import { AlcanceService } from '../../../shared/autorizacion/alcance.service';
import { Aula, Matricula } from '../infrastructure/entities/matricula.entity';
import {
  MatriculaService,
  type AulaConOcupacion,
} from '../application/matricula.service';
import {
  CrearAulaDto,
  EditarAulaDto,
  MatricularDto,
  TrasladarDto,
} from './dto/matricula.dto';

@ApiTags('Matrícula')
@Controller('matricula')
export class MatriculaController {
  constructor(
    private readonly matricula: MatriculaService,
    private readonly alcance: AlcanceService,
  ) {}

  @Get('aulas')
  @Personal()
  @ApiOperation({ summary: 'Aulas del año en curso con su ocupación' })
  async aulas(
    @ActorActual() actor: Actor,
    @Query('anioLectivoId') anioLectivoId?: string,
  ): Promise<AulaConOcupacion[]> {
    const anio =
      anioLectivoId ?? (await this.matricula.anioActivoDe(actor.institucionId));
    return this.matricula.aulasDelAnio(anio);
  }

  @Get('aulas/:id/nomina')
  @ApiOperation({ summary: 'Alumnos matriculados en un aula' })
  async nomina(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<
    {
      matriculaId: string;
      alumnoId: string;
      codigo: string;
      nombres: string;
      apellidos: string;
    }[]
  > {
    await this.alcance.exigirConsultaAula(actor, id, [
      'aulas',
      'cuentas',
      'notas',
      'asistencia',
    ]);
    return this.matricula.nominaDe(id);
  }

  @Patch('aulas/:id')
  @Permisos('aula:gestionar')
  @ApiOperation({ summary: 'Edita letra, turno, cupo o tutor de un aula' })
  editarAula(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EditarAulaDto,
  ): Promise<Aula> {
    return this.matricula.editarAula(id, dto);
  }

  @Delete('aulas/:id')
  @HttpCode(204)
  @Permisos('aula:gestionar')
  @ApiOperation({
    summary:
      'Elimina un aula sin alumnos, con sus cursos asignados y su horario',
  })
  eliminarAula(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.matricula.eliminarAula(id);
  }

  @Post('aulas')
  @Permisos('aula:gestionar')
  @ApiOperation({ summary: 'Crea un aula en el año en curso' })
  async crearAula(
    @ActorActual() actor: Actor,
    @Body() dto: CrearAulaDto,
  ): Promise<Aula> {
    const anioLectivoId = await this.matricula.anioActivoDe(
      actor.institucionId,
    );
    return this.matricula.crearAula({ ...dto, anioLectivoId });
  }

  @Post()
  @Permisos('matricula:gestionar')
  @ApiOperation({ summary: 'Matricula a un alumno en un aula' })
  matricular(@Body() dto: MatricularDto): Promise<Matricula> {
    return this.matricula.matricular(dto);
  }

  @Post(':id/retirar')
  @HttpCode(204)
  @Permisos('matricula:gestionar')
  @ApiOperation({
    summary: 'Saca al alumno del aula: la matrícula queda retirada',
  })
  retirar(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.matricula.retirar(id);
  }

  @Post(':id/trasladar')
  @Permisos('matricula:gestionar')
  @ApiOperation({ summary: 'Traslada al alumno a otra sección' })
  trasladar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TrasladarDto,
  ): Promise<Matricula> {
    return this.matricula.trasladar(id, dto.aulaDestinoId);
  }
}
