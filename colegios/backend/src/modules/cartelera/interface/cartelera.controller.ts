import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ActorActual,
  Permisos,
} from '../../../shared/autorizacion/decoradores';
import type { Actor } from '../../../shared/autorizacion/actor';
import {
  CarteleraService,
  type AnuncioAdmin,
  type AnuncioVigente,
} from '../application/cartelera.service';
import { AnuncioDto, OrdenarAnunciosDto } from './dto/cartelera.dto';

@ApiTags('Cartelera')
@Controller('cartelera')
export class CarteleraController {
  constructor(private readonly cartelera: CarteleraService) {}

  /** Lo que ven alumnos, docentes y padres en su inicio: los mismos anuncios. */
  @Get('vigentes')
  @ApiOperation({ summary: 'Anuncios vigentes hoy en el colegio' })
  vigentes(@ActorActual() actor: Actor): Promise<AnuncioVigente[]> {
    return this.cartelera.vigentes(actor);
  }

  @Get()
  @Permisos('anuncio:publicar')
  @ApiOperation({ summary: 'Todos los anuncios del colegio, con su estado' })
  listar(@ActorActual() actor: Actor): Promise<AnuncioAdmin[]> {
    return this.cartelera.listar(actor);
  }

  @Post()
  @Permisos('anuncio:publicar')
  @ApiOperation({ summary: 'Publica un anuncio en la cartelera' })
  crear(
    @ActorActual() actor: Actor,
    @Body() dto: AnuncioDto,
  ): Promise<AnuncioAdmin> {
    return this.cartelera.crear(actor, dto);
  }

  /** Antes de `:id`, para que «orden» no entre por el parámetro. */
  @Post('orden')
  @Permisos('anuncio:publicar')
  @ApiOperation({ summary: 'Fija el orden del carrusel' })
  ordenar(
    @ActorActual() actor: Actor,
    @Body() dto: OrdenarAnunciosDto,
  ): Promise<void> {
    return this.cartelera.ordenar(actor, dto.ids);
  }

  @Patch(':id')
  @Permisos('anuncio:publicar')
  @ApiOperation({ summary: 'Cambia un anuncio: contenido, vigencia o pausa' })
  editar(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AnuncioDto,
  ): Promise<AnuncioAdmin> {
    return this.cartelera.editar(actor, id, dto);
  }

  @Delete(':id')
  @Permisos('anuncio:publicar')
  @ApiOperation({ summary: 'Retira un anuncio' })
  eliminar(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.cartelera.eliminar(actor, id);
  }
}
