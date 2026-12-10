/**
 * El dispositivo detrás de una sesión, leído de su `User-Agent`: lo que la
 * lista de sesiones del perfil y el correo de aviso le muestran a la persona
 * para que reconozca —o no— desde dónde entraron a su cuenta.
 *
 * Es una lectura orientativa y no una prueba: la cabecera la escribe el
 * cliente. Por eso no se usa para decidir nada de seguridad, solo para
 * describir.
 */
export type TipoDispositivo = 'computadora' | 'celular' | 'tablet' | 'otro';

export interface Dispositivo {
  tipo: TipoDispositivo;
  /** «Windows · Chrome», «iPhone · Safari»; «Dispositivo desconocido» si no se reconoce. */
  descripcion: string;
}

/* El orden importa: Edge y Opera se anuncian también como Chrome, y Chrome
   también como Safari. Se busca primero al más específico. */
const NAVEGADORES: readonly [RegExp, string][] = [
  [/\bEdg(?:e|A|iOS)?\//, 'Edge'],
  [/\b(?:OPR|Opera)\//, 'Opera'],
  [/\bSamsungBrowser\//, 'Samsung Internet'],
  [/\b(?:Firefox|FxiOS)\//, 'Firefox'],
  [/\b(?:Chrome|CriOS)\//, 'Chrome'],
  [/\bVersion\/[\d.]+.*\bSafari\//, 'Safari'],
];

const SISTEMAS: readonly [RegExp, string, TipoDispositivo][] = [
  [/\biPad\b/, 'iPad', 'tablet'],
  [/\biPhone\b/, 'iPhone', 'celular'],
  [/\bAndroid\b.*\bMobile\b/, 'Android', 'celular'],
  [/\bAndroid\b/, 'Android', 'tablet'],
  [/\bWindows\b/, 'Windows', 'computadora'],
  [/\bCrOS\b/, 'ChromeOS', 'computadora'],
  [/\bMac OS X\b|\bMacintosh\b/, 'macOS', 'computadora'],
  [/\bLinux\b/, 'Linux', 'computadora'],
];

export function describirAgente(
  agente: string | null | undefined,
): Dispositivo {
  const texto = agente?.trim() ?? '';
  const sistema = SISTEMAS.find(([patron]) => patron.test(texto));
  const navegador = NAVEGADORES.find(([patron]) => patron.test(texto))?.[1];

  if (!sistema && !navegador) {
    return { tipo: 'otro', descripcion: 'Dispositivo desconocido' };
  }
  return {
    tipo: sistema?.[2] ?? 'otro',
    descripcion: [sistema?.[1], navegador].filter(Boolean).join(' · '),
  };
}

/**
 * La IP tal como conviene compararla y mostrarla: sin el prefijo con que
 * Node presenta una IPv4 que llegó por un socket IPv6.
 */
export function normalizarIp(ip: string | null | undefined): string | null {
  const limpia = ip?.trim().toLowerCase();
  if (!limpia) return null;
  return limpia.startsWith('::ffff:') ? limpia.slice('::ffff:'.length) : limpia;
}
