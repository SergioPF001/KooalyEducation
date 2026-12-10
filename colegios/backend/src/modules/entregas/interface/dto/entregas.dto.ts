import {
  ArrayMaxSize,
  IsArray,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class EnviarEntregaDto {
  @IsUUID() actividadId!: string;

  @IsOptional() @IsString() @MaxLength(20_000) texto?: string;

  /* Sin versión en `IsUUID`: los identificadores de aquí son v7, y pedir v4
     los rechazaría todos. El tope evita que una lista de mil obligue a
     comprobar mil archivos antes de guardar nada. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsUUID(undefined, { each: true })
  archivoIds?: string[];
}

/** Una respuesta del intento; el tipo de pregunta decide cuál de los tres llega. */
export class RespuestaDto {
  @IsUUID() preguntaId!: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsUUID(undefined, { each: true })
  opcionesIds?: string[];

  @IsOptional() @IsString() @MaxLength(20_000) texto?: string;

  /* Las preguntas que piden adjuntar algo, y puede ser más de uno. Los
     archivos ya están subidos cuando esto llega: aquí solo viajan sus
     identificadores, y el servicio comprueba que sean del propio alumno antes
     de enlazarlos. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsUUID(undefined, { each: true })
  archivoIds?: string[];
}

export class EnviarIntentoDto {
  /*
   * Antes esto era un `IsArray` suelto, así que el contenido no se validaba:
   * entraba cualquier cosa y el servicio la leía confiando. Con
   * `ValidateNested` y `Type` sí se recorre cada elemento.
   */
  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => RespuestaDto)
  respuestas!: RespuestaDto[];
}
