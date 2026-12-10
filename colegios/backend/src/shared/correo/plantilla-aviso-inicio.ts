import { cajaDatos, marcoCorreo, type MarcaPlantilla } from './marco-correo';
import type { CorreoRenderizado } from './plantillas-otp';

export interface DatosAvisoInicioSesion {
  destinatario: string;
  nombre: string;
  /** Instante del inicio de sesión, en milisegundos. */
  cuando: number;
  /** «Windows · Chrome», ya descrito a partir del User-Agent. */
  dispositivo: string;
  ip: string | null;
  /** La marca del colegio, leída al enviar. */
  marca: MarcaPlantilla;
}

/* La hora del colegio y no la del servidor: el correo lo lee una familia en
   Perú, y «a las 14:05» tiene que coincidir con lo que vio en su reloj. */
const FECHA = new Intl.DateTimeFormat('es-PE', {
  timeZone: 'America/Lima',
  dateStyle: 'long',
  timeStyle: 'short',
});

/**
 * Aviso de que alguien entró a la cuenta desde una IP que no había usado
 * nunca. No pide nada si fue la propia persona; si no lo fue, le dice qué
 * hacer y dónde.
 */
export function plantillaAvisoInicioSesion(
  datos: DatosAvisoInicioSesion,
): CorreoRenderizado {
  const marca = datos.marca.nombre;
  const cuando = FECHA.format(new Date(datos.cuando));
  const ip = datos.ip ?? 'No disponible';
  const descripcion = `Un dispositivo que no habías usado inició sesión en tu cuenta de ${marca} (${datos.destinatario}) el ${cuando}, con estos datos:`;
  const nota = 'Si fuiste tú, no tienes que hacer nada.';
  const pie =
    'Si no fuiste tú, cambia tu contraseña de inmediato y cierra esa sesión desde Seguridad, en tu perfil. Nadie del colegio te pedirá tu contraseña.';
  const filas: [string, string][] = [
    ['Fecha', cuando],
    ['Dirección IP', ip],
    ['Dispositivo', datos.dispositivo],
  ];
  const saludo = datos.nombre || datos.destinatario;

  return {
    asunto: `Nuevo inicio de sesión en tu cuenta de ${marca}`,
    texto: [
      `Hola, ${saludo}:`,
      '',
      descripcion,
      '',
      ...filas.map(([etiqueta, valor]) => `${etiqueta}: ${valor}`),
      '',
      nota,
      pie,
      '',
      ...(datos.marca.lineasPie ?? [marca]),
    ].join('\n'),
    html: marcoCorreo({
      ...datos.marca,
      marca,
      titulo: 'Dispositivo no reconocido',
      saludo,
      descripcion,
      bloque: cajaDatos(filas),
      cierre: [nota, pie],
    }),
  };
}
