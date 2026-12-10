import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEmail,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Transform } from 'class-transformer';

export class IniciarSesionDto {
  @ApiProperty({ example: 'ana.garcia@colegio.edu.pe' })
  @IsEmail({}, { message: 'Escribe un correo válido' })
  /* Normaliza antes de validar: el correo no distingue mayúsculas ni debe
     fallar por un espacio pegado al copiar y pegar. El tipo de `value` es
     `any` en la firma de class-transformer, así que se acota aquí. */
  @Transform(({ value }: { value: unknown }): unknown =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @MaxLength(160)
  email!: string;

  @ApiProperty({ example: 'una-contrasena-larga' })
  @IsString()
  /* Sin mínimo aquí: al iniciar sesión se comprueba contra lo guardado, y un
     mínimo rechazaría cuentas antiguas con contraseña corta antes de poder
     pedirles que la cambien. El mínimo se exige al establecerla. */
  @MaxLength(200)
  contrasena!: string;

  /** La prueba de trabajo resuelta (`GET /auth/desafio`), en base64. */
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  desafio?: string;
}

export class CambiarContrasenaDto {
  @ApiProperty()
  @IsString()
  @MaxLength(200)
  actual!: string;

  @ApiProperty({ minLength: 10 })
  @IsString()
  @MinLength(10, {
    message: 'La contraseña nueva debe tener al menos 10 caracteres',
  })
  @MaxLength(200)
  nueva!: string;
}

export class RespuestaAccesoDto {
  @ApiProperty({
    description:
      'Datos del usuario para pintar la cabecera sin una segunda llamada',
  })
  usuario!: {
    id: string;
    email: string;
    nombres: string;
    apellidos: string;
    avatarUrl: string | null;
    roles: string[];
    debeCambiarContrasena: boolean;
    superAdmin: boolean;
  };
}

/**
 * Los tokens tal como los recibe la app móvil, en el cuerpo y no en cookies.
 * Solo se responden así a un cliente nativo (`X-Cliente: movil` sin origen de
 * navegador); los portales web siguen recibiendo exclusivamente cookies.
 */
export class RespuestaAccesoMovilDto extends RespuestaAccesoDto {
  @ApiProperty({ description: 'JWT de acceso para `Authorization: Bearer`' })
  tokenAcceso!: string;

  @ApiProperty({ description: 'Segundos de vida del token de acceso' })
  expiraAccesoEn!: number;

  @ApiProperty({ description: 'Token opaco de refresco; se rota en cada uso' })
  tokenRefresco!: string;

  @ApiProperty({ description: 'Vencimiento del token de refresco (ISO 8601)' })
  expiraRefrescoEn!: string;
}

/** Refresco y cierre de sesión de la app móvil, que no tiene cookie. */
export class TokenRefrescoMovilDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(128)
  tokenRefresco?: string;
}

export class VerificarMfaDto {
  @IsUUID()
  desafioId!: string;

  @IsString()
  @Matches(/^\d{6}$/)
  codigo!: string;
}

/**
 * Petición de contraseña nueva.
 *
 * Solo el correo: no hay nada más que pedir, porque quien no recuerda su
 * contraseña tampoco puede demostrar quién es. Lo comprueba administración.
 */
export class RecuperarDto {
  @IsEmail()
  @MaxLength(160)
  @Transform(({ value }: { value: unknown }): unknown =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  email!: string;
}

/** Pedir el código de recuperación: además del correo, la prueba de trabajo. */
export class SolicitarRecuperacionDto extends RecuperarDto {
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  desafio?: string;
}

/** Primer paso del restablecimiento: valida y consume el código de correo. */
export class VerificarCodigoRecuperacionDto extends RecuperarDto {
  @IsString()
  @Matches(/^\d{6}$/)
  codigo!: string;
}

/**
 * Enciende o apaga la verificación en dos pasos. Apagarla pide la
 * contraseña de la cuenta; encenderla no.
 */
export class CambiarDosPasosDto {
  @ApiProperty()
  @IsBoolean()
  activo!: boolean;

  @ApiPropertyOptional({ description: 'Obligatoria para desactivarla' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  contrasena?: string;
}

/** Enciende o apaga el correo de aviso al entrar desde una IP nueva. */
export class CambiarAvisosInicioSesionDto {
  @ApiProperty()
  @IsBoolean()
  activo!: boolean;
}

/** Autorización opaca del código validado y la nueva contraseña elegida. */
export class RestablecerContrasenaDto {
  @IsString()
  @MinLength(32)
  @MaxLength(128)
  autorizacion!: string;

  @IsString()
  @MinLength(10, {
    message: 'La contraseña nueva debe tener al menos 10 caracteres',
  })
  @MaxLength(200)
  nueva!: string;
}
