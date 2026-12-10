/* ────────────────────────────────────────────────────────────
   Qué es un informe exportable, sin decir todavía en qué formato.

   Cada pantalla arma su informe con lo que ya tiene cargado —el
   reporte de un alumno, las secciones de tesorería, la lista de
   aulas— y lo entrega a un generador: el de Excel, el de PDF o
   el de impresión. Los tres leen esta misma forma, así un botón
   no sabe cómo se dibuja cada archivo y un archivo no sabe de qué
   pantalla salió.

   Nada se guarda en el servidor: el informe se arma en el
   navegador y se descarga en el acto.
   ──────────────────────────────────────────────────────────── */

/**
 * Qué representa una columna. Decide el formato de la celda: en Excel el
 * número de verdad con su formato —para que se pueda sumar—, en el PDF el
 * texto alineado a la derecha.
 */
export type TipoDato = 'texto' | 'numero' | 'moneda' | 'fecha' | 'estado' | 'porcentaje'

export type ColumnaInforme = {
  titulo: string
  tipo?: TipoDato
  /** Peso relativo del ancho; por defecto 1. */
  ancho?: number
}

/** Una celda: texto, número —soles o cantidad— o vacía. */
export type Valor = string | number | null

export type TablaInforme = {
  titulo: string
  descripcion?: string
  columnas: ColumnaInforme[]
  filas: Valor[][]
  /** Fila de totales al pie; `null` deja la celda vacía. */
  total?: Valor[]
}

/** Un dato suelto de la cabecera: «Alumno: Carlos García», «Deuda: S/ 350». */
export type DatoInforme = { etiqueta: string; valor: string }

export type Informe = {
  /** «Reporte de pagos», «Aulas del año». */
  titulo: string
  /** De quién o de qué: «Carlos García Fernández · 5.º B». */
  subtitulo?: string
  /** Nombre del archivo sin extensión. */
  archivo: string
  datos?: DatoInforme[]
  tablas: TablaInforme[]
  /** Un gráfico ya dibujado, como PNG en `data:`. */
  imagen?: { src: string; titulo?: string }
}

/** Lo que el informe no trae y el generador pone: quién lo emite y cuándo. */
export type Contexto = {
  institucion: string
  /** PNG del logo de Kooaly, en `data:`; lo leen el PDF y el Excel. */
  logo: string | null
  generado: Date
}

/** «S/ 1,250.00» → 1250. Las tablas del panel llegan con los montos ya escritos. */
export function aNumero(valor: Valor): number | null {
  if (typeof valor === 'number') return valor
  if (!valor) return null
  const limpio = valor.replace(/[^\d.,-]/g, '').replace(/,/g, '')
  if (!limpio || limpio === '-' || limpio === '.') return null
  const n = Number(limpio)
  return Number.isFinite(n) ? n : null
}

export function soles(n: number): string {
  return `S/ ${n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

/** Fecha y hora de emisión, como sale al pie de cada archivo. */
export function fechaEmision(fecha: Date): string {
  return fecha.toLocaleString('es-PE', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** Nombre de archivo sin tildes ni signos: «Reporte · 5.º B» → «Reporte_5_B». */
export function nombreArchivo(texto: string): string {
  return (
    texto
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^A-Za-z0-9]+/g, '_')
      .replace(/^_|_$/g, '') || 'Reporte'
  )
}

/**
 * El color de un estado, igual que las píldoras del panel: verde lo cobrado,
 * ámbar lo que espera, rojo lo vencido.
 */
export function colorEstado(valor: Valor): string | null {
  const texto = String(valor ?? '').toLowerCase()
  if (/pagad|al d[ií]a|activ|vigente|asisti|en curso/.test(texto)) return '0E9F6E'
  if (/pendiente|parcial|pr[oó]xim|por iniciar|tardanza/.test(texto)) return 'B45309'
  if (/vencid|deuda|anulad|falt|cerrad/.test(texto)) return 'E5484D'
  return null
}
