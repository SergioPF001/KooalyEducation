import type { Borders, Cell, Worksheet } from 'exceljs'
import {
  aNumero,
  colorEstado,
  fechaEmision,
  type ColumnaInforme,
  type Contexto,
  type Informe,
  type TablaInforme,
  type Valor,
} from './modelo'

/* ────────────────────────────────────────────────────────────
   Informe → libro de Excel (.xlsx).

   Una hoja por tabla, todas con la misma cabecera: el logo de
   Kooaly, el título, de quién es y cuándo se emitió. Los montos
   van como números con formato de soles —no como texto—, así el
   libro se puede sumar y filtrar sin limpiar nada; la fila de
   títulos queda fija y con filtro.

   ExcelJS se pide al exportar, en un trozo aparte: quien nunca
   descarga un Excel no carga la biblioteca.
   ──────────────────────────────────────────────────────────── */

const AZUL = 'FF185ADC'
const TINTA = 'FF0B335C'
const GRIS = 'FF5B6675'
const BORDE = 'FFD9DEE7'
const CEBRA = 'FFF4F7FC'

/** Filas que ocupa la cabecera de cada hoja, antes de la tabla. */
const FILAS_CABECERA = 5

const FORMATO: Partial<Record<NonNullable<ColumnaInforme['tipo']>, string>> = {
  moneda: '"S/" #,##0.00;[Red]-"S/" #,##0.00',
  porcentaje: '0%',
}

const borde: Partial<Borders> = {
  top: { style: 'thin', color: { argb: BORDE } },
  bottom: { style: 'thin', color: { argb: BORDE } },
  left: { style: 'thin', color: { argb: BORDE } },
  right: { style: 'thin', color: { argb: BORDE } },
}

/** Excel no admite más de 31 caracteres ni `[]:*?/\` en el nombre de una hoja. */
function nombreHoja(titulo: string, usados: Set<string>): string {
  const base = titulo.replace(/[[\]:*?/\\]/g, ' ').trim().slice(0, 28) || 'Hoja'
  let nombre = base
  for (let i = 2; usados.has(nombre.toLowerCase()); i += 1) nombre = `${base} ${i}`
  usados.add(nombre.toLowerCase())
  return nombre
}

/** El valor tal como debe quedar en la celda: número de verdad cuando lo es. */
function valorDeCelda(valor: Valor, columna: ColumnaInforme): string | number | null {
  const tipo = columna.tipo ?? 'texto'
  if (tipo === 'moneda' || tipo === 'numero') return aNumero(valor) ?? (valor === null ? null : String(valor))
  if (tipo === 'porcentaje') {
    const n = aNumero(valor)
    return n === null ? (valor === null ? null : String(valor)) : n / 100
  }
  return valor
}

function cabecera(hoja: Worksheet, informe: Informe, contexto: Contexto, columnas: number, logoId: number | null) {
  const ultima = Math.max(columnas, 4)
  hoja.getRow(1).height = 24
  hoja.getRow(2).height = 18
  hoja.getRow(3).height = 16
  hoja.getRow(4).height = 6

  if (logoId !== null) {
    hoja.addImage(logoId, { tl: { col: 0.12, row: 0.15 }, ext: { width: 46, height: 46 } })
  }

  const linea = (fila: number, texto: string, fuente: Partial<Cell['font']>) => {
    hoja.mergeCells(fila, 2, fila, ultima)
    const celda = hoja.getCell(fila, 2)
    celda.value = texto
    celda.font = { name: 'Calibri', ...fuente }
    celda.alignment = { vertical: 'middle' }
  }
  linea(1, informe.titulo, { size: 16, bold: true, color: { argb: TINTA } })
  linea(2, informe.subtitulo ?? contexto.institucion, { size: 11, color: { argb: GRIS } })
  linea(3, `${contexto.institucion} · Generado el ${fechaEmision(contexto.generado)} · Kooaly`, {
    size: 9,
    color: { argb: GRIS },
  })

  /* La franja con el degradado de la marca, celda por celda. */
  const tramos = ['FF025084', 'FF0079B5', 'FF00B8B0', 'FF31C978', 'FF6BD83D']
  for (let c = 1; c <= ultima; c += 1) {
    const tono = tramos[Math.min(Math.floor(((c - 1) / Math.max(ultima - 1, 1)) * (tramos.length - 1) + 0.5), tramos.length - 1)]
    hoja.getCell(4, c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: tono } }
  }
}

/** Los datos sueltos del informe, como pares rótulo–valor bajo la cabecera. */
function datos(hoja: Worksheet, informe: Informe, desde: number): number {
  if (!informe.datos?.length) return desde
  let fila = desde
  for (const dato of informe.datos) {
    const rotulo = hoja.getCell(fila, 1)
    rotulo.value = dato.etiqueta
    rotulo.font = { name: 'Calibri', size: 10, bold: true, color: { argb: GRIS } }
    const valor = hoja.getCell(fila, 2)
    valor.value = dato.valor
    valor.font = { name: 'Calibri', size: 11, color: { argb: TINTA } }
    fila += 1
  }
  return fila + 1
}

function tabla(hoja: Worksheet, tabla: TablaInforme, desde: number) {
  let fila = desde
  if (tabla.descripcion) {
    const celda = hoja.getCell(fila, 1)
    celda.value = tabla.descripcion
    celda.font = { name: 'Calibri', size: 10, italic: true, color: { argb: GRIS } }
    fila += 2
  }

  const titulos = hoja.getRow(fila)
  titulos.height = 22
  tabla.columnas.forEach((columna, i) => {
    const celda = titulos.getCell(i + 1)
    celda.value = columna.titulo
    celda.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } }
    celda.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: AZUL } }
    celda.alignment = {
      vertical: 'middle',
      horizontal: ['moneda', 'numero', 'porcentaje'].includes(columna.tipo ?? '') ? 'right' : 'left',
      wrapText: true,
    }
    celda.border = borde
  })
  const filaTitulos = fila
  fila += 1

  tabla.filas.forEach((valores, indice) => {
    const renglon = hoja.getRow(fila)
    tabla.columnas.forEach((columna, i) => {
      const celda = renglon.getCell(i + 1)
      celda.value = valorDeCelda(valores[i] ?? null, columna)
      celda.font = { name: 'Calibri', size: 10, color: { argb: 'FF1F2937' } }
      celda.border = borde
      celda.alignment = { vertical: 'middle' }
      const formato = columna.tipo ? FORMATO[columna.tipo] : undefined
      if (formato && typeof celda.value === 'number') celda.numFmt = formato
      if (indice % 2 === 1) celda.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: CEBRA } }
      if (columna.tipo === 'estado') {
        const color = colorEstado(valores[i] ?? null)
        if (color) celda.font = { name: 'Calibri', size: 10, bold: true, color: { argb: `FF${color}` } }
      }
    })
    fila += 1
  })

  if (tabla.filas.length === 0) {
    hoja.mergeCells(fila, 1, fila, Math.max(tabla.columnas.length, 1))
    const celda = hoja.getCell(fila, 1)
    celda.value = 'Sin registros'
    celda.font = { name: 'Calibri', size: 10, italic: true, color: { argb: GRIS } }
    fila += 1
  }

  if (tabla.total) {
    const renglon = hoja.getRow(fila)
    tabla.columnas.forEach((columna, i) => {
      const celda = renglon.getCell(i + 1)
      celda.value = valorDeCelda(tabla.total?.[i] ?? null, columna)
      celda.font = { name: 'Calibri', size: 10, bold: true, color: { argb: TINTA } }
      celda.border = { ...borde, top: { style: 'medium', color: { argb: AZUL } } }
      const formato = columna.tipo ? FORMATO[columna.tipo] : undefined
      if (formato && typeof celda.value === 'number') celda.numFmt = formato
    })
    fila += 1
  }

  /* Anchos a la medida del contenido, con tope para que una observación
     larga no deje la hoja ilegible. */
  tabla.columnas.forEach((columna, i) => {
    const largos = [columna.titulo, ...tabla.filas.map(f => f[i])].map(v =>
      v === null || v === undefined ? 0 : String(v).length
    )
    const medida = Math.min(Math.max(...largos, 8) + 3, 48)
    const col = hoja.getColumn(i + 1)
    col.width = Math.max(col.width ?? 0, i === 0 ? Math.max(medida, 9) : medida)
  })

  return { filaTitulos, ultimaFila: fila - 1 }
}

export async function generarExcel(informe: Informe, contexto: Contexto): Promise<Blob> {
  const { default: ExcelJS } = await import('exceljs')
  const libro = new ExcelJS.Workbook()
  libro.creator = 'Kooaly'
  libro.company = contexto.institucion
  libro.created = contexto.generado
  libro.title = informe.titulo

  const logoId = contexto.logo
    ? libro.addImage({ base64: contexto.logo.replace(/^data:image\/\w+;base64,/, ''), extension: 'png' })
    : null

  const usados = new Set<string>()
  const tablas = informe.tablas.length > 0 ? informe.tablas : [{ titulo: informe.titulo, columnas: [], filas: [] }]

  tablas.forEach((t, indice) => {
    const hoja = libro.addWorksheet(nombreHoja(t.titulo, usados), {
      properties: { tabColor: { argb: AZUL } },
      pageSetup: {
        orientation: t.columnas.length > 6 ? 'landscape' : 'portrait',
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0,
        paperSize: 9,
      },
      views: [{ showGridLines: false }],
    })
    cabecera(hoja, { ...informe, subtitulo: indice === 0 ? informe.subtitulo : t.titulo }, contexto, t.columnas.length, logoId)
    let fila = FILAS_CABECERA + 1
    /* Los datos sueltos van una sola vez, en la primera hoja. */
    if (indice === 0) fila = datos(hoja, informe, fila)
    const { filaTitulos, ultimaFila } = tabla(hoja, t, fila)

    if (t.columnas.length > 0) {
      hoja.views = [{ state: 'frozen', ySplit: filaTitulos, showGridLines: false }]
      if (t.filas.length > 0) {
        hoja.autoFilter = {
          from: { row: filaTitulos, column: 1 },
          to: { row: t.total ? ultimaFila - 1 : ultimaFila, column: t.columnas.length },
        }
      }
    }
    if (hoja.getColumn(1).width === undefined || (hoja.getColumn(1).width ?? 0) < 9) hoja.getColumn(1).width = 9
  })

  const buffer = await libro.xlsx.writeBuffer()
  return new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
}
