/* ────────────────────────────────────────────────────────────
   Gráfico de líneas → PNG, dibujado desde los datos.

   El gráfico de la pantalla son capas de HTML sobre un SVG
   estirado: «fotografiarlo» daría un recorte con el tamaño de la
   ventana y los colores del tema elegido. Acá se vuelve a trazar
   en un lienzo fijo, siempre claro, con el logo, el título y la
   leyenda: sale igual desde cualquier pantalla y se puede pegar
   en un informe o en una presentación.
   ──────────────────────────────────────────────────────────── */

export type SerieGrafico = { nombre: string; color: string; valores: number[] }

const ANCHO = 1600
const ALTO = 900
const TINTA = '#0B335C'
const GRIS = '#5B6675'
const REJILLA = '#E4E8EF'
const DEGRADADO = ['#025084', '#0079B5', '#00B8B0', '#31C978', '#6BD83D']

function cargarImagen(src: string): Promise<HTMLImageElement | null> {
  return new Promise(resolver => {
    const imagen = new Image()
    imagen.onload = () => resolver(imagen)
    imagen.onerror = () => resolver(null)
    imagen.src = src
  })
}

/** Paso redondo para la rejilla: unas cinco divisiones. */
function escala(maximo: number) {
  const bruto = (maximo || 1) / 5
  const magnitud = Math.pow(10, Math.floor(Math.log10(bruto)))
  const paso = [1, 2, 2.5, 5, 10].map(m => m * magnitud).find(p => p >= bruto) ?? magnitud * 10
  return { paso, techo: Math.max(Math.ceil((maximo || 1) / paso) * paso, paso) }
}

const moneda = (n: number) =>
  n >= 1000 ? `S/ ${(n / 1000).toLocaleString('es-PE', { maximumFractionDigits: 1 })}k` : `S/ ${n}`

export async function dibujarGrafico({
  titulo,
  subtitulo,
  etiquetas,
  series,
  logo,
}: {
  titulo: string
  subtitulo: string
  etiquetas: string[]
  series: SerieGrafico[]
  logo: string | null
}): Promise<{ blob: Blob; dataUrl: string }> {
  const lienzo = document.createElement('canvas')
  lienzo.width = ANCHO
  lienzo.height = ALTO
  const c = lienzo.getContext('2d')
  if (!c) throw new Error('El navegador no pudo preparar el gráfico.')

  c.fillStyle = '#FFFFFF'
  c.fillRect(0, 0, ANCHO, ALTO)

  /* Cabecera: logo, título y subtítulo, y la franja de la marca. */
  const imagen = logo ? await cargarImagen(logo) : null
  if (imagen) c.drawImage(imagen, 64, 48, 76, 76)
  const x0 = imagen ? 160 : 64
  c.fillStyle = TINTA
  c.font = 'bold 40px Helvetica, Arial, sans-serif'
  c.fillText(titulo, x0, 88)
  c.fillStyle = GRIS
  c.font = '24px Helvetica, Arial, sans-serif'
  c.fillText(subtitulo, x0, 122)
  const franja = c.createLinearGradient(64, 0, ANCHO - 64, 0)
  DEGRADADO.forEach((color, i) => franja.addColorStop(i / (DEGRADADO.length - 1), color))
  c.fillStyle = franja
  c.fillRect(64, 150, ANCHO - 128, 5)

  /* Leyenda, a la derecha de la cabecera. */
  c.font = '22px Helvetica, Arial, sans-serif'
  let xl = ANCHO - 64
  for (const serie of [...series].reverse()) {
    const ancho = c.measureText(serie.nombre).width
    xl -= ancho
    c.fillStyle = GRIS
    c.fillText(serie.nombre, xl, 96)
    xl -= 30
    c.fillStyle = serie.color
    c.beginPath()
    c.arc(xl + 10, 88, 9, 0, Math.PI * 2)
    c.fill()
    xl -= 28
  }

  /* Área de trazado. */
  const izq = 150
  const der = ANCHO - 70
  const arriba = 210
  const abajo = ALTO - 110
  const maximo = Math.max(0, ...series.flatMap(s => s.valores))
  const { paso, techo } = escala(maximo)

  c.font = '20px Helvetica, Arial, sans-serif'
  c.textAlign = 'right'
  c.textBaseline = 'middle'
  for (let v = 0; v <= techo + 0.001; v += paso) {
    const y = abajo - (v / techo) * (abajo - arriba)
    c.strokeStyle = REJILLA
    c.lineWidth = 2
    c.beginPath()
    c.moveTo(izq, y)
    c.lineTo(der, y)
    c.stroke()
    c.fillStyle = GRIS
    c.fillText(moneda(v), izq - 18, y)
  }

  const n = etiquetas.length
  const equis = (i: number) => (n <= 1 ? (izq + der) / 2 : izq + (i / (n - 1)) * (der - izq))
  const ye = (v: number) => abajo - (v / techo) * (abajo - arriba)

  c.textAlign = 'center'
  c.textBaseline = 'top'
  etiquetas.forEach((etiqueta, i) => {
    c.fillStyle = GRIS
    c.fillText(etiqueta, equis(i), abajo + 22)
  })

  for (const serie of series) {
    /* Relleno suave bajo la curva, en el color de la serie. */
    const area = c.createLinearGradient(0, arriba, 0, abajo)
    area.addColorStop(0, `${serie.color}33`)
    area.addColorStop(1, `${serie.color}00`)
    c.fillStyle = area
    c.beginPath()
    c.moveTo(equis(0), abajo)
    serie.valores.forEach((v, i) => c.lineTo(equis(i), ye(v)))
    c.lineTo(equis(serie.valores.length - 1), abajo)
    c.closePath()
    c.fill()

    c.strokeStyle = serie.color
    c.lineWidth = 5
    c.lineJoin = 'round'
    c.beginPath()
    serie.valores.forEach((v, i) => (i === 0 ? c.moveTo(equis(i), ye(v)) : c.lineTo(equis(i), ye(v))))
    c.stroke()

    serie.valores.forEach((v, i) => {
      c.fillStyle = '#FFFFFF'
      c.beginPath()
      c.arc(equis(i), ye(v), 9, 0, Math.PI * 2)
      c.fill()
      c.strokeStyle = serie.color
      c.lineWidth = 4
      c.stroke()
    })
  }

  c.textAlign = 'left'
  c.textBaseline = 'alphabetic'
  c.fillStyle = GRIS
  c.font = '18px Helvetica, Arial, sans-serif'
  c.fillText(`Generado con Kooaly · ${new Date().toLocaleDateString('es-PE')}`, 64, ALTO - 36)

  const dataUrl = lienzo.toDataURL('image/png')
  const blob = await new Promise<Blob>((resolver, rechazar) =>
    lienzo.toBlob(b => (b ? resolver(b) : rechazar(new Error('No se pudo crear la imagen.'))), 'image/png')
  )
  return { blob, dataUrl }
}
