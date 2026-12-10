import type { LucideIcon } from 'lucide-react-native';
import type { DefinicionCuestionario } from '@contrato';
import { claveDeBloque, ESTILO_CONTENIDO, type Actividad, type BloqueEditable, type ContenidoTipo } from './tipos';

/**
 * Las cuentas del editor de material —convertir, medir y decidir—, las de
 * `packages/api/src/material/util.ts`. No pintan nada.
 */

export const OPCIONES_CONTENIDO: { id: ContenidoTipo; rotulo: string; Icono: LucideIcon }[] = (
  ['clase', 'pdf', 'video', 'enlace'] as ContenidoTipo[]
).map((id) => ({ id, rotulo: ESTILO_CONTENIDO[id].label, Icono: ESTILO_CONTENIDO[id].Icono }));

/**
 * El cuestionario en la forma que espera el servidor: las de marcar con su
 * correcta señalada; las de escribir y adjuntar, solo con lo que valen.
 */
export function aCuestionario(actividad: Actividad): DefinicionCuestionario {
  return {
    /* El formulario pide minutos; el servidor cuenta en segundos. */
    limiteSegundos: actividad.tiempoLimite ? actividad.tiempoLimite * 60 : null,
    intentosMax: actividad.intentos || 1,
    preguntas: (actividad.preguntas ?? []).map((p) => ({
      tipo: p.tipo === 'marcar' ? 'opcion' : p.tipo === 'escribir' ? 'texto' : 'archivo',
      enunciado: p.enunciado,
      ayuda: p.tipo === 'marcar' ? null : p.detalle?.trim() || null,
      /* Solo lo que ya terminó de subir tiene identificador que enlazar. */
      archivoIds: p.tipo === 'marcar' ? [] : (p.adjuntos ?? []).flatMap((a) => (a.archivoId ? [a.archivoId] : [])),
      puntaje: p.puntos ?? 1,
      ...(p.tipo === 'marcar'
        ? { opciones: (p.opciones ?? []).map((o) => ({ texto: o.texto, esCorrecta: o.id === p.correctaId })) }
        : {}),
    })),
  };
}

export const esImagen = (nombre: string) => /\.(png|jpe?g|gif|webp|avif)$/i.test(nombre);

/**
 * `AAAA-MM-DDTHH:mm` en hora local, a ISO. Se arma a mano: no todos los
 * motores leen esa forma como hora local.
 */
export function aIsoFecha(valor: string): string | null {
  const partes = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(valor);
  if (!partes) return null;
  const [, anio, mes, dia, hora, minuto] = partes.map(Number) as [number, number, number, number, number, number];
  return new Date(anio, mes - 1, dia, hora, minuto).toISOString();
}

/** De ISO al valor local del selector, `AAAA-MM-DDTHH:mm`. */
export function aFechaLocal(iso: string | null): string {
  if (!iso) return '';
  const f = new Date(iso);
  if (Number.isNaN(f.getTime())) return '';
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${f.getFullYear()}-${dos(f.getMonth() + 1)}-${dos(f.getDate())}T${dos(f.getHours())}:${dos(f.getMinutes())}`;
}

export const etiquetaFecha = (valor: string, vacio: string): string => {
  const iso = aIsoFecha(valor);
  return iso ? new Date(iso).toLocaleDateString('es-PE', { day: 'numeric', month: 'short' }) : vacio;
};

/**
 * ¿Se puede guardar este bloque? Un texto en blanco no aporta nada y un
 * archivo sin identificador es una subida que no terminó.
 */
export function esGuardable(bloque: BloqueEditable): boolean {
  if (bloque.tipo === 'texto') return textoPlano(bloque.texto).trim().length > 0;
  if ('url' in bloque) return bloque.url.trim().length > 0;
  return bloque.archivoId.length > 0;
}

/** El texto sin etiquetas: un `<p><br></p>` que deja el editor no es contenido. */
export const textoPlano = (html: string) =>
  html
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&');

/**
 * Con qué pestaña abrir un material ya guardado: el servidor no guarda un
 * tipo, solo bloques. Un único PDF, video o enlace; si no, Clase.
 */
export function inferirTipoDeContenido(bloques: BloqueEditable[]): ContenidoTipo {
  const [unico] = bloques;
  if (bloques.length !== 1 || !unico) return 'clase';
  if (unico.tipo === 'video') return 'video';
  if (unico.tipo === 'enlace') return 'enlace';
  if (unico.tipo === 'archivo' && unico.nombre.toLowerCase().endsWith('.pdf')) return 'pdf';
  return 'clase';
}

/**
 * Un renglón de texto al principio y entre cada par de adjuntos: así se
 * escribe antes, entre y después de lo adjuntado sin pedir «un texto más».
 */
export function conHuecosDeTexto(bloques: BloqueEditable[]): BloqueEditable[] {
  const vacio = (): BloqueEditable => ({ clave: claveDeBloque(), tipo: 'texto', texto: '', html: true });
  const salida: BloqueEditable[] = [];
  for (const bloque of bloques) {
    if (bloque.tipo !== 'texto' && salida[salida.length - 1]?.tipo !== 'texto') salida.push(vacio());
    salida.push(bloque);
  }
  if (salida[salida.length - 1]?.tipo !== 'texto') salida.push(vacio());
  return salida;
}

/** El primer texto de una consigna, sea cual sea su forma (`jsonb` abierto). */
export function textoDeConsigna(consigna: unknown): string {
  const deBloque = (parte: unknown): string | null => {
    if (typeof parte === 'string') return parte;
    if (parte && typeof parte === 'object' && 'texto' in parte) {
      const texto = (parte as { texto: unknown }).texto;
      if (typeof texto === 'string') return texto;
    }
    return null;
  };
  if (Array.isArray(consigna)) {
    for (const parte of consigna) {
      const texto = deBloque(parte);
      if (texto) return texto;
    }
    return '';
  }
  return deBloque(consigna) ?? '';
}
