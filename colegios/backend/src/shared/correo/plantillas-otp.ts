import { cajaCodigo, marcoCorreo, type MarcaPlantilla } from './marco-correo';

export type PropositoOtp =
  | 'restablecer-contrasena'
  | 'confirmar-notas'
  | 'iniciar-sesion-mfa';

interface DatosPlantillaOtp {
  destinatario: string;
  nombre: string;
  codigo: string;
  proposito: PropositoOtp;
  expiraEnMinutos: number;
  /** La marca del colegio, leída al enviar. */
  marca: MarcaPlantilla;
}

export interface CorreoRenderizado {
  asunto: string;
  html: string;
  texto: string;
}

/** El correo con un código de un solo uso, en el marco común. */
export function plantillaOtp(datos: DatosPlantillaOtp): CorreoRenderizado {
  const marca = datos.marca.nombre;
  const contenido =
    datos.proposito === 'restablecer-contrasena'
      ? {
          titulo: 'Restablece tu contraseña',
          asunto: 'Tu código para restablecer la contraseña',
          descripcion:
            'Tu código para restablecer la contraseña aparece abajo. Ingrésalo en el portal para continuar:',
          motivo:
            'Solo lo enviamos cuando alguien pide recuperar el acceso a tu cuenta.',
        }
      : datos.proposito === 'iniciar-sesion-mfa'
        ? {
            titulo: 'Este es tu código de verificación',
            asunto: `Tu código de verificación de ${marca}`,
            descripcion:
              'Recibimos un inicio de sesión con tu contraseña. Ingresa este código para entrar a tu cuenta:',
            motivo:
              'Usamos la verificación en dos pasos para proteger tu cuenta.',
          }
        : {
            titulo: 'Confirma el guardado de notas',
            asunto: 'Confirma el cambio de notas con este código',
            descripcion:
              'Ingresa este código en el portal docente para confirmar el guardado de notas:',
            motivo:
              'Pedimos esta confirmación para que nadie cambie notas en tu nombre.',
          };
  const { titulo, asunto, descripcion, motivo } = contenido;
  const vence = `Vence en ${datos.expiraEnMinutos} minutos y solo se puede usar una vez.`;
  const aviso =
    'Si no solicitaste este código, ignora este correo. Nadie del colegio te lo pedirá.';
  const saludo = datos.nombre || datos.destinatario;

  return {
    asunto,
    texto: [
      `Hola, ${saludo}:`,
      '',
      descripcion,
      '',
      `    ${datos.codigo}`,
      '',
      vence,
      motivo,
      aviso,
      '',
      ...(datos.marca.lineasPie ?? [marca]),
    ].join('\n'),
    html: marcoCorreo({
      ...datos.marca,
      marca,
      titulo,
      saludo,
      descripcion,
      bloque: cajaCodigo(datos.codigo),
      cierre: [`${vence} ${motivo}`, aviso],
    }),
  };
}
