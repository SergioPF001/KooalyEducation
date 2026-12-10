import { z } from 'zod';
import { ReglaViolada } from '../../../shared/common/errores/errores-dominio';

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const medida = z.number().finite();
const imagen = z
  .string()
  .max(190_000)
  .regex(/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/)
  .refine((valor) => {
    const bytes = Buffer.from(valor.slice(valor.indexOf(',') + 1), 'base64');
    return valor.startsWith('data:image/png;')
      ? bytes.length >= 24 &&
          bytes
            .subarray(0, 8)
            .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
      : bytes.length >= 4 &&
          bytes[0] === 255 &&
          bytes[1] === 216 &&
          bytes[2] === 255;
  }, 'La imagen debe ser PNG o JPG.')
  .nullable();
const pieza = z
  .object({
    id: z.string().min(1).max(80),
    tipo: z.enum(['texto', 'qr', 'logo', 'imagen', 'rectangulo', 'elipse']),
    nombre: z.string().min(1).max(80),
    x: medida.min(0).max(190),
    y: medida.min(0).max(260),
    ancho: medida.min(1).max(190),
    alto: medida.min(1).max(260),
    visible: z.boolean(),
    bloqueada: z.boolean(),
    opacidad: medida.min(0).max(1),
    color,
    radio: medida.min(0).max(40),
    campo: z.enum(['nombre', 'grado', 'codigo', 'colegio', 'libre']),
    texto: z.string().max(500),
    fuente: z.enum(['sans', 'serif', 'mono']),
    tamano: medida.min(5).max(64),
    negrita: z.boolean(),
    alineacion: z.enum(['izquierda', 'centro', 'derecha']),
    imagen,
    ajuste: z.enum(['contener', 'cubrir']),
    logoCentro: z.boolean(),
    fondoTransparente: z.boolean().optional(),
  })
  .strict();
const esquema = z
  .object({
    version: z.literal(1),
    ancho: medida.min(45).max(190),
    alto: medida.min(45).max(260),
    fondo: color,
    radio: medida.min(0).max(20),
    piezas: z.array(pieza).min(1).max(30),
  })
  .strict();
export type DisenoCredencialQr = z.infer<typeof esquema>;

export function validarDisenoCredencialQr(
  valor: unknown,
): DisenoCredencialQr | null {
  if (valor === null) return null;
  if (JSON.stringify(valor ?? '').length > 750_000)
    throw new ReglaViolada(
      'El diseño supera los 750 KB. Reduce el tamaño de las imágenes.',
    );
  const resultado = esquema.safeParse(valor);
  if (!resultado.success)
    throw new ReglaViolada(
      'El diseño del carné contiene datos inválidos. Revisa sus elementos y medidas.',
    );
  const diseno = resultado.data;
  const codigos = diseno.piezas.filter((p) => p.tipo === 'qr');
  if (
    codigos.length !== 1 ||
    !codigos[0].visible ||
    codigos[0].opacidad !== 1 ||
    codigos[0].ancho < 24 ||
    Math.abs(codigos[0].ancho - codigos[0].alto) > 0.01
  ) {
    throw new ReglaViolada(
      'El carné necesita un QR visible, cuadrado y de al menos 24 mm.',
    );
  }
  const canales = codigos[0].color
    .slice(1)
    .match(/../g)!
    .map((c) => parseInt(c, 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const luminosidad =
    canales[0] * 0.2126 + canales[1] * 0.7152 + canales[2] * 0.0722;
  if (!codigos[0].fondoTransparente && 1.05 / (luminosidad + 0.05) < 4.5)
    throw new ReglaViolada(
      'Elige un color más oscuro para que el QR tenga suficiente contraste.',
    );
  if (new Set(diseno.piezas.map((p) => p.id)).size !== diseno.piezas.length)
    throw new ReglaViolada('Hay elementos repetidos en el diseño.');
  for (const p of diseno.piezas) {
    if (
      p.x + p.ancho > diseno.ancho + 0.01 ||
      p.y + p.alto > diseno.alto + 0.01
    )
      throw new ReglaViolada(
        'Todos los elementos deben quedar dentro del carné.',
      );
    if (p.tipo === 'imagen' && !p.imagen)
      throw new ReglaViolada('Falta la imagen de un elemento del carné.');
  }
  return diseno;
}
