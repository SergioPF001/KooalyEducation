import { nombreDeArchivo, type DatosBoleta } from './modelo'
import { plantillaDe, type PlantillaLibreta } from './plantillas'

/**
 * Genera el PDF de la boleta en el navegador y lo descarga.
 *
 * ── Por qué en el cliente ───────────────────────────────────
 *
 * Armar un PDF cuesta CPU, y una boleta se descarga por alumno: al cierre de
 * bimestre son cientos casi a la vez. Hecho en el navegador de quien la pide,
 * ese costo se reparte entre cientos de máquinas en vez de caer entero sobre
 * el servidor, que solo entrega los datos que ya entregaba para la vista
 * previa.
 *
 * ── Por qué @react-pdf y no `window.print()` ────────────────
 *
 * Imprimir desde el navegador abre el diálogo de impresión, y lo que sale
 * depende de él: márgenes, escala, encabezados con la URL y la fecha que cada
 * quien tiene activados. Una boleta es un documento oficial y tiene que salir
 * igual para todos. react-pdf arma el archivo con medidas exactas, lo baja con
 * su nombre sin preguntar nada y además sabe cortar la hoja y numerar las
 * páginas, que el HTML no.
 *
 * ── Por qué con `import()` ──────────────────────────────────
 *
 * react-pdf trae su propio motor de maquetación y de PDF: pesa bastante más
 * que el resto del panel. Se pide recién al pulsar «Descargar», en un trozo
 * aparte, así quien nunca baja una boleta nunca lo carga.
 */
/** Construye el PDF sin descargarlo; lo reutiliza la emisión por salón. */
export async function crearPdfBoleta(
  datos: DatosBoleta,
  plantilla: PlantillaLibreta = plantillaDe(null)
): Promise<Blob> {
  const [{ pdf }, { default: Documento }] = await Promise.all([
    import('@react-pdf/renderer'),
    plantilla.cargarPdf(),
  ])

  /* react-pdf pide la imagen por su cuenta: con la URL absoluta no depende de
     contra qué documento resuelva una ruta relativa. El logo subido ya viene
     como `data:` y va tal cual. */
  const { escudo } = datos.institucion
  const absoluto =
    escudo && !escudo.startsWith('data:') ? new URL(escudo, window.location.origin).href : escudo
  return pdf(
    <Documento datos={{ ...datos, institucion: { ...datos.institucion, escudo: absoluto } }} />
  ).toBlob()
}

export async function descargarBoleta(
  datos: DatosBoleta,
  plantilla: PlantillaLibreta = plantillaDe(null)
): Promise<void> {
  const archivo = await crearPdfBoleta(datos, plantilla)

  const url = URL.createObjectURL(archivo)
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = nombreDeArchivo(datos)
  document.body.appendChild(enlace)
  enlace.click()
  enlace.remove()
  /* Se suelta después y no en el acto: algunos navegadores todavía están
     leyendo el blob cuando `click()` ya volvió. */
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
