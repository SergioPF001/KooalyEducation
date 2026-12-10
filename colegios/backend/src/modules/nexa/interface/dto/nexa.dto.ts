import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Length,
} from 'class-validator';
import { PORTALES, type PortalNexa } from '../../application/guia-portales';

/** Lo más largo que se le puede preguntar a Nexa de una vez. */
export const PREGUNTA_MAXIMA = 2000;

export class PreguntaNexaDto {
  @IsIn(PORTALES) portal!: PortalNexa;

  @IsString()
  @Length(1, PREGUNTA_MAXIMA)
  texto!: string;

  /**
   * Sin ella, la pregunta empieza una conversación nueva. No se llama
   * `conversacionId`: ese nombre es de los chats de Mensajería, y el guardia
   * de alcance lo busca en su tabla.
   */
  @IsOptional() @IsUUID() conversacionNexaId?: string;
}

export class ListarConversacionesDto {
  @IsIn(PORTALES) portal!: PortalNexa;
  @IsOptional() @IsIn(['activas', 'archivadas']) estado?:
    | 'activas'
    | 'archivadas';
}

export class ArchivarConversacionDto {
  @IsBoolean() archivada!: boolean;
}
