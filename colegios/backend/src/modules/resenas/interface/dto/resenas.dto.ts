import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** Del 1 al 10, entero: la escala del formulario. */
const Puntaje = () => (objetivo: object, propiedad: string) => {
  IsInt()(objetivo, propiedad);
  Min(1)(objetivo, propiedad);
  Max(10)(objetivo, propiedad);
};

export class GuardarResenaDto {
  @IsUUID() asignacionId!: string;
  @Puntaje() dominio!: number;
  @Puntaje() claridad!: number;
  @Puntaje() metodologia!: number;
  @Puntaje() trato!: number;
  @Puntaje() organizacion!: number;
  @Puntaje() evaluacion!: number;
  @Puntaje() general!: number;
  @IsOptional() @IsString() @MaxLength(2000) fortalezas?: string;
  @IsOptional() @IsString() @MaxLength(2000) mejoras?: string;
  @IsOptional() @IsString() @MaxLength(2000) comentario?: string;
}

export class ModoEncuestaDto {
  @IsIn(['auto', 'abierta', 'cerrada'])
  modo!: 'auto' | 'abierta' | 'cerrada';
}
