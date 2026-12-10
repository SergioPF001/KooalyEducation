import type { DisenoCredencialQr, PiezaCredencial } from '@kooaly/api'
import type { AlumnoCredencial } from './contratoQr'

export const MM_POR_PT = 25.4 / 72
export const ALUMNO_EJEMPLO: AlumnoCredencial = { alumnoId: '00000000-0000-4000-8000-000000000001', nombre: 'Sofía Ramírez Flores', codigo: 'A000024', aula: '5.º de secundaria B' }
export const FUENTES = { sans: 'Arial, Helvetica, sans-serif', serif: '"Times New Roman", Times, serif', mono: '"Courier New", Courier, monospace' }

export function piezaCredencial(tipo: PiezaCredencial['tipo'], cambios: Partial<PiezaCredencial> = {}): PiezaCredencial {
  return { id: crypto.randomUUID(), tipo, nombre: 'Elemento', x: 6, y: 6, ancho: 30, alto: 10, visible: true, bloqueada: false, opacidad: 1, color: '#17233b', radio: 0, campo: 'libre', texto: 'Nuevo texto', fuente: 'sans', tamano: 10, negrita: false, alineacion: 'centro', imagen: null, ajuste: 'contener', logoCentro: false, ...cambios }
}

export function plantillaCredencial(estilo: 'institucional' | 'clasico' | 'horizontal' = 'institucional'): DisenoCredencialQr {
  const p = (id: string, tipo: PiezaCredencial['tipo'], datos: Partial<PiezaCredencial>) => piezaCredencial(tipo, { id, ...datos })
  if (estilo === 'horizontal') return { version: 1, ancho: 85.6, alto: 54, fondo: '#ffffff', radio: 3, piezas: [
    p('franja', 'rectangulo', { nombre: 'Franja azul', x: 0, y: 0, ancho: 85.6, alto: 10, color: '#2d6ef0' }),
    p('colegio', 'texto', { nombre: 'Nombre del colegio', campo: 'colegio', x: 4, y: 1, ancho: 77.6, alto: 8, tamano: 9, negrita: true, color: '#ffffff' }),
    p('logo', 'logo', { nombre: 'Logo del colegio', x: 7, y: 14, ancho: 13, alto: 13 }),
    p('nombre', 'texto', { nombre: 'Nombre del alumno', campo: 'nombre', x: 4, y: 29, ancho: 42, alto: 10, tamano: 10, negrita: true }),
    p('grado', 'texto', { nombre: 'Grado y sección', campo: 'grado', x: 4, y: 40, ancho: 42, alto: 5, tamano: 7 }),
    p('codigo', 'texto', { nombre: 'Código del alumno', campo: 'codigo', x: 4, y: 46, ancho: 42, alto: 4, tamano: 7, color: '#64748b' }),
    p('qr', 'qr', { nombre: 'QR de asistencia', x: 49, y: 14, ancho: 32, alto: 32, color: '#102b46' }),
  ] }
  if (estilo === 'clasico') return { version: 1, ancho: 90, alto: 125, fondo: '#ffffff', radio: 4, piezas: [
    p('franja', 'rectangulo', { nombre: 'Franja superior', x: 8, y: 7, ancho: 74, alto: 2, color: '#2d6ef0', radio: 1 }),
    p('colegio', 'texto', { nombre: 'Nombre del colegio', campo: 'colegio', x: 7, y: 12, ancho: 76, alto: 8, tamano: 9, negrita: true, color: '#64748b' }),
    p('titulo', 'texto', { nombre: 'Título', texto: 'Credencial de asistencia', x: 7, y: 21, ancho: 76, alto: 8, tamano: 12, negrita: true }),
    p('qr', 'qr', { nombre: 'QR de asistencia', x: 13, y: 31, ancho: 64, alto: 64, color: '#102b46', logoCentro: true }),
    p('nombre', 'texto', { nombre: 'Nombre del alumno', campo: 'nombre', x: 6, y: 97, ancho: 78, alto: 11, tamano: 12, negrita: true }),
    p('grado', 'texto', { nombre: 'Grado y sección', campo: 'grado', x: 6, y: 109, ancho: 78, alto: 6, tamano: 9 }),
    p('codigo', 'texto', { nombre: 'Código del alumno', campo: 'codigo', x: 6, y: 117, ancho: 78, alto: 5, tamano: 7, color: '#64748b' }),
  ] }
  return { version: 1, ancho: 90, alto: 125, fondo: '#ffffff', radio: 4, piezas: [
    p('franja', 'rectangulo', { nombre: 'Cabecera azul', x: 0, y: 0, ancho: 90, alto: 26, color: '#2d6ef0' }),
    p('base-logo', 'elipse', { nombre: 'Fondo del logo', x: 6, y: 5, ancho: 17, alto: 17, color: '#ffffff' }),
    p('logo', 'logo', { nombre: 'Logo del colegio', x: 8, y: 7, ancho: 13, alto: 13 }),
    p('colegio', 'texto', { nombre: 'Nombre del colegio', campo: 'colegio', x: 26, y: 5, ancho: 58, alto: 15, tamano: 11, negrita: true, alineacion: 'izquierda', color: '#ffffff' }),
    p('qr', 'qr', { nombre: 'QR de asistencia', x: 15, y: 30, ancho: 60, alto: 60, color: '#102b46' }),
    p('nombre', 'texto', { nombre: 'Nombre del alumno', campo: 'nombre', x: 6, y: 94, ancho: 78, alto: 11, tamano: 12, negrita: true }),
    p('grado', 'texto', { nombre: 'Grado y sección', campo: 'grado', x: 6, y: 107, ancho: 78, alto: 6, tamano: 9 }),
    p('codigo', 'texto', { nombre: 'Código del alumno', campo: 'codigo', x: 6, y: 116, ancho: 78, alto: 5, tamano: 8, color: '#64748b' }),
  ] }
}

export function textoCredencial(p: PiezaCredencial, alumno: AlumnoCredencial, colegio: string) {
  return p.campo === 'nombre' ? alumno.nombre : p.campo === 'grado' ? alumno.aula : p.campo === 'codigo' ? alumno.codigo : p.campo === 'colegio' ? colegio : p.texto
}
/** The QR is always above decorative elements, preserving its quiet zone. */
export const ordenarPiezas = (piezas: PiezaCredencial[]) => [...piezas.filter(p => p.tipo !== 'qr'), ...piezas.filter(p => p.tipo === 'qr')].filter(p => p.visible)
export function limitarPieza(p: PiezaCredencial, diseno: Pick<DisenoCredencialQr, 'ancho' | 'alto'>): PiezaCredencial {
  const ancho = Math.min(diseno.ancho, Math.max(p.tipo === 'qr' ? 24 : 1, p.ancho))
  const alto = p.tipo === 'qr' ? ancho : Math.min(diseno.alto, Math.max(1, p.alto))
  const lado = p.tipo === 'qr' ? Math.min(ancho, diseno.alto) : ancho
  return { ...p, ancho: lado, alto: p.tipo === 'qr' ? lado : alto, x: Math.max(0, Math.min(diseno.ancho - lado, p.x)), y: Math.max(0, Math.min(diseno.alto - alto, p.y)) }
}
export function errorDisenoCredencial(d: DisenoCredencialQr): string | null {
  if (d.ancho < 45 || d.ancho > 190 || d.alto < 45 || d.alto > 260) return 'El tamaño debe estar entre 45 × 45 y 190 × 260 mm.'
  if (d.piezas.length > 30) return 'Puedes añadir hasta 30 elementos.'
  if (JSON.stringify(d).length > 750000) return 'Las imágenes del diseño superan los 750 KB. Usa imágenes más pequeñas.'
  const qr = d.piezas.filter(p => p.tipo === 'qr')
  if (qr.length !== 1 || !qr[0].visible || qr[0].ancho < 24 || qr[0].ancho !== qr[0].alto || qr[0].opacidad !== 1) return 'El QR debe estar visible, cuadrado y medir al menos 24 mm.'
  const c = qr[0].color.slice(1).match(/../g)!.map(v => parseInt(v, 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
  if (!qr[0].fondoTransparente && 1.05 / (c[0] * .2126 + c[1] * .7152 + c[2] * .0722 + .05) < 4.5) return 'Elige un color más oscuro para el QR.'
  if (d.piezas.some(p => p.x < 0 || p.y < 0 || p.x + p.ancho > d.ancho + .01 || p.y + p.alto > d.alto + .01)) return 'Hay elementos fuera del carné.'
  return null
}
