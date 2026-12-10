import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
} from 'class-validator';
export class PublicarDto {
  @IsString() @Length(5, 200) titulo!: string;
  @IsString() @Length(1, 20_000) cuerpo!: string;
  /** Un hilo lleva pocas etiquetas: más es ruido, y cada una es una fila. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  categoriaIds?: string[];
  @IsOptional() @IsUUID() aulaId?: string;
}

export class ResponderDto {
  @IsString() @Length(1, 10_000) cuerpo!: string;
  /** Contestar a otra respuesta del hilo en lugar de al tema. */
  @IsOptional() @IsUUID() respondeAId?: string;
}

export class FijarDto {
  @IsBoolean() fijado!: boolean;
}

export class VotarDto {
  @IsIn(['post', 'respuesta']) objetivoTipo!: 'post' | 'respuesta';
  @IsUUID() objetivoId!: string;
  @IsInt() @IsIn([1, -1]) valor!: 1 | -1;
}
