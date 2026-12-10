import { useEffect, useState, type DragEvent, type FormEvent } from 'react'
import {
  Image as IconoImagen,
  ImageUp,
  LayoutPanelLeft,
  Link2,
  LoaderCircle,
  Megaphone,
  MousePointerClick,
  type LucideIcon,
} from 'lucide-react'
import {
  api,
  ENLACE_NEXA,
  mensajeAmable,
  OrbeNexa,
  subirArchivo,
  TarjetaAnuncio,
  useArchivoLocal,
  type AnuncioAdmin,
  type DatosAnuncio,
  type DisenoAnuncio,
  type PiezaAnuncio,
  SelectorFecha
} from '@kooaly/api'
import { Campo, Casilla, Entrada } from '../ui/formulario'
import { BOTON_FANTASMA, BOTON_PRIMARIO, BOTON_SECUNDARIO } from '../ui/boton'

/* ────────────────────────────────────────────────────────────
   El editor de un anuncio de la cartelera: una sección de la
   página, no un modal —el formulario a la izquierda y, a la
   derecha, el anuncio tal como lo van a ver alumnos, docentes y padres,
   que cambia con cada tecla—.

   Dos diseños: la tarjeta —imagen o GIF, título, texto y botón,
   cada pieza donde se la ubique— o solo la imagen, que es el
   cartel entero y puede llevar un enlace. La imagen se sube al
   elegirla, así al publicar solo viaja su identificador.
   ──────────────────────────────────────────────────────────── */

const TIPOS = ['image/png', 'image/jpeg', 'image/webp', 'image/gif']
const MAXIMO_BYTES = 5 * 1024 * 1024

const DISENOS: { valor: DisenoAnuncio; titulo: string; descripcion: string; Icono: LucideIcon }[] = [
  {
    valor: 'tarjeta',
    titulo: 'Tarjeta',
    descripcion: 'Imagen o GIF, título, texto y botón, donde quieras.',
    Icono: LayoutPanelLeft,
  },
  {
    valor: 'imagen',
    titulo: 'Solo imagen',
    descripcion: 'Un cartel ya diseñado, a todo el ancho.',
    Icono: IconoImagen,
  },
]

/** Las piezas de la tarjeta que se ubican por separado. */
const PIEZAS: { valor: PiezaAnuncio; rotulo: string }[] = [
  { valor: 'imagen', rotulo: 'Imagen' },
  { valor: 'texto', rotulo: 'Texto' },
  { valor: 'boton', rotulo: 'Botón' },
]

/**
 * El tamaño de imagen que pide cada diseño.
 *
 * Sale de lo que mide el anuncio en el portal —ver `TarjetaAnuncio`—: 136 px
 * de alto y, en pantallas grandes, la mitad del ancho de la página (unos
 * 900 px en un monitor común). En la tarjeta la imagen es una pieza más y
 * mide como mucho el alto útil, 104 px. Se pide el doble o el triple porque
 * las pantallas de celulares, Mac y monitores 4K pintan dos o tres píxeles
 * por cada uno: con la medida justa, la imagen se ve borrosa.
 */
const TAMANOS = {
  pieza: {
    ideal: [360, 360],
    minimo: [120, 120],
    forma: 'libre',
    conForma: false,
    detalle:
      'Se ve entera, sin recortes, al alto que elijas abajo. Un PNG o GIF con fondo transparente se funde con el anuncio.',
  },
  ancho: {
    ideal: [1800, 300],
    minimo: [900, 150],
    forma: 'apaisada, de 6 a 1',
    conForma: true,
    detalle:
      'Ocupa todo el anuncio: en pantallas angostas se recortan los costados, así que dejá lo importante al centro.',
  },
} as const

type Medidas = { ancho: number; alto: number }

/** Si la imagen elegida no alcanza o se va a recortar mucho, lo dice. */
function avisoDeTamano(medidas: Medidas | null, pedido: (typeof TAMANOS)[keyof typeof TAMANOS]) {
  if (!medidas) return null
  const [minAncho, minAlto] = pedido.minimo
  const [idealAncho, idealAlto] = pedido.ideal
  if (medidas.ancho < minAncho || medidas.alto < minAlto) {
    return `Tu imagen mide ${medidas.ancho} × ${medidas.alto} px: se va a ver borrosa. Subí una de al menos ${minAncho} × ${minAlto} px, mejor ${idealAncho} × ${idealAlto}.`
  }
  if (!pedido.conForma) return null
  const proporcion = medidas.ancho / medidas.alto / (idealAncho / idealAlto)
  if (proporcion < 0.6 || proporcion > 1.6) {
    return `Tu imagen mide ${medidas.ancho} × ${medidas.alto} px: tiene otra forma que el hueco (${pedido.forma}) y se va a recortar bastante.`
  }
  return null
}

/** El difuminado con que nace una tarjeta, y al que vuelve «Restablecer». */
const FONDO_DE_OMISION = {
  fondoColor: null,
  fondoIntensidad: 30,
  fondoAlcance: 50,
  fondoSuavidad: 100,
  fondoX: 100,
  fondoY: 80,
} satisfies Partial<DatosAnuncio>

/** Tonos a un toque; el selector de color admite cualquier otro. */
const TONOS: { valor: string | null; nombre: string; muestra: string }[] = [
  { valor: null, nombre: 'Azul del proyecto', muestra: '#2d6ef0' },
  { valor: '#7c3aed', nombre: 'Violeta', muestra: '#7c3aed' },
  { valor: '#db2777', nombre: 'Rosa', muestra: '#db2777' },
  { valor: '#ea580c', nombre: 'Naranja', muestra: '#ea580c' },
  { valor: '#ca8a04', nombre: 'Ámbar', muestra: '#ca8a04' },
  { valor: '#16a34a', nombre: 'Verde', muestra: '#16a34a' },
  { valor: '#0891b2', nombre: 'Turquesa', muestra: '#0891b2' },
]

const hoy = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date())

function vacio(): DatosAnuncio {
  return {
    diseno: 'tarjeta',
    posicionImagen: 'izquierda',
    titulo: '',
    descripcion: '',
    textoBoton: null,
    enlace: null,
    imagenArchivoId: null,
    /* Como el modelo: la imagen a la izquierda, el texto a su lado y el
       botón debajo del texto. */
    botonX: 15,
    botonY: 100,
    imagenX: 0,
    imagenY: 50,
    imagenTam: 55,
    textoX: 50,
    textoY: 10,
    textoAncho: 72,
    /* El difuminado de siempre: azul, desde abajo a la derecha. */
    ...FONDO_DE_OMISION,
    desde: hoy(),
    hasta: null,
    activo: true,
  }
}

export default function EditorAnuncio({
  anuncio,
  onListo,
  onCancelar,
}: {
  /** El que se edita; sin él, uno nuevo. */
  anuncio: AnuncioAdmin | null
  onListo: () => void
  onCancelar: () => void
}) {
  const [datos, setDatos] = useState<DatosAnuncio>(() =>
    anuncio
      ? {
          diseno: anuncio.diseno,
          posicionImagen: anuncio.posicionImagen,
          titulo: anuncio.titulo,
          descripcion: anuncio.descripcion,
          textoBoton: anuncio.textoBoton,
          enlace: anuncio.enlace,
          imagenArchivoId: anuncio.imagenArchivoId,
          botonX: anuncio.botonX,
          botonY: anuncio.botonY,
          imagenX: anuncio.imagenX,
          imagenY: anuncio.imagenY,
          imagenTam: anuncio.imagenTam,
          textoX: anuncio.textoX,
          textoY: anuncio.textoY,
          textoAncho: anuncio.textoAncho,
          fondoColor: anuncio.fondoColor,
          fondoIntensidad: anuncio.fondoIntensidad,
          fondoAlcance: anuncio.fondoAlcance,
          fondoSuavidad: anuncio.fondoSuavidad,
          fondoX: anuncio.fondoX,
          fondoY: anuncio.fondoY,
          desde: anuncio.desde,
          hasta: anuncio.hasta,
          activo: anuncio.activo,
        }
      : vacio()
  )
  const [conBoton, setConBoton] = useState(Boolean(anuncio?.textoBoton))
  const [ilimitado, setIlimitado] = useState(anuncio ? anuncio.hasta === null : true)
  const [imagenLocal, setImagenLocal] = useState<string | null>(null)
  /* Lo que mide la imagen que se ve en la miniatura: la nueva o la guardada. */
  const [medidas, setMedidas] = useState<Medidas | null>(null)
  const [avance, setAvance] = useState<number | null>(null)
  const [arrastrando, setArrastrando] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [errores, setErrores] = useState<Record<string, string>>({})
  const [fallo, setFallo] = useState<string | null>(null)
  /* La pieza de la tarjeta que se está ubicando. */
  const [pieza, setPieza] = useState<PiezaAnuncio>('texto')

  const remota = useArchivoLocal(imagenLocal ? null : datos.imagenArchivoId)
  const soloImagen = datos.diseno === 'imagen'

  /* La URL local de la imagen elegida se suelta al cambiarla o al salir. */
  useEffect(
    () => () => {
      if (imagenLocal) URL.revokeObjectURL(imagenLocal)
    },
    [imagenLocal]
  )

  const poner = <K extends keyof DatosAnuncio>(campo: K, valor: DatosAnuncio[K]) =>
    setDatos(d => ({ ...d, [campo]: valor }))

  const quitarError = (campo: string) =>
    setErrores(e => {
      const resto = { ...e }
      delete resto[campo]
      return resto
    })

  const elegirImagen = async (archivo: File | undefined) => {
    if (!archivo || avance !== null) return
    if (!TIPOS.includes(archivo.type)) {
      setErrores(e => ({ ...e, imagen: 'La imagen tiene que ser PNG, JPG, WebP o GIF' }))
      return
    }
    if (archivo.size > MAXIMO_BYTES) {
      setErrores(e => ({ ...e, imagen: 'La imagen no puede pesar más de 5 MB' }))
      return
    }
    quitarError('imagen')
    setImagenLocal(URL.createObjectURL(archivo))
    setAvance(0)
    try {
      const subido = await subirArchivo('anuncios', archivo, { alAvanzar: setAvance })
      poner('imagenArchivoId', subido.id)
    } catch (problema) {
      setImagenLocal(null)
      setErrores(e => ({ ...e, imagen: mensajeAmable(problema) }))
    } finally {
      setAvance(null)
    }
  }

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    const enlace = datos.enlace?.trim() ?? ''
    /* En el cartel de solo imagen puede haber enlace sin botón: se pulsa la
       imagen. Con botón, en cualquier diseño, el enlace es obligatorio. */
    const conEnlace = conBoton || (soloImagen && enlace !== '')
    const faltan: Record<string, string> = {}
    if (datos.titulo.trim().length < 3)
      faltan.titulo = soloImagen
        ? 'Poné un nombre de al menos tres letras: lo lee el lector de pantalla'
        : 'El título necesita al menos tres letras'
    if (soloImagen && !datos.imagenArchivoId) faltan.imagen = 'Este diseño es la imagen: subila'
    if (conBoton && !datos.textoBoton?.trim()) faltan.boton = 'Escribí el texto del botón'
    if (conEnlace && !/^(https?:\/\/|\/)/.test(enlace))
      faltan.enlace = 'El enlace empieza con https:// o con /'
    if (!ilimitado && (!datos.hasta || datos.hasta < datos.desde))
      faltan.hasta = 'La fecha de fin va después de la de inicio'
    setErrores(faltan)
    if (Object.keys(faltan).length > 0 || avance !== null) return

    const cuerpo: DatosAnuncio = {
      ...datos,
      titulo: datos.titulo.trim(),
      descripcion: soloImagen ? '' : datos.descripcion.trim(),
      textoBoton: conBoton ? (datos.textoBoton?.trim() ?? null) : null,
      enlace: conEnlace ? enlace : null,
      hasta: ilimitado ? null : datos.hasta,
    }

    setGuardando(true)
    setFallo(null)
    try {
      if (anuncio) await api.editarAnuncioCartelera(anuncio.id, cuerpo)
      else await api.crearAnuncioCartelera(cuerpo)
      onListo()
    } catch (problema) {
      setFallo(mensajeAmable(problema))
    } finally {
      setGuardando(false)
    }
  }

  const soltar = (e: DragEvent) => {
    e.preventDefault()
    setArrastrando(false)
    void elegirImagen(e.dataTransfer.files[0])
  }

  const imagen = imagenLocal ?? remota
  const pedido = soloImagen ? TAMANOS.ancho : TAMANOS.pieza

  /* Las piezas que existen: sin imagen o sin botón no hay nada que ubicar. */
  const piezas = PIEZAS.filter(
    p => (p.valor !== 'imagen' || imagen) && (p.valor !== 'boton' || conBoton)
  )
  const piezaActiva = piezas.some(p => p.valor === pieza) ? pieza : 'texto'
  const moverPieza = (p: PiezaAnuncio, x: number, y: number) =>
    setDatos(d =>
      p === 'imagen'
        ? { ...d, imagenX: x, imagenY: y }
        : p === 'texto'
          ? { ...d, textoX: x, textoY: y }
          : { ...d, botonX: x, botonY: y }
    )
  const [px, py] =
    piezaActiva === 'imagen'
      ? [datos.imagenX, datos.imagenY]
      : piezaActiva === 'texto'
        ? [datos.textoX, datos.textoY]
        : [datos.botonX, datos.botonY]
  const aviso = avisoDeTamano(medidas, pedido)

  return (
    <form
      onSubmit={e => void enviar(e)}
      className="grid gap-6 rounded-2xl bg-surface p-5 shadow-sm lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]"
    >
      {/* ── Formulario ── */}
      <div className="flex flex-col gap-5">
        <div>
          <h2 className="text-[15px] font-bold text-on-surface">
            {anuncio ? 'Editar anuncio' : 'Nuevo anuncio'}
          </h2>
          <p className="mt-1 text-[11px] leading-4 text-on-surface-variant">
            Sale arriba del inicio de alumnos, docentes y padres durante las fechas que fijes.
          </p>
        </div>

        {/* Diseño */}
        <Campo etiqueta="Diseño">
          <div role="radiogroup" aria-label="Diseño" className="grid gap-2 sm:grid-cols-2">
            {DISENOS.map(({ valor, titulo, descripcion, Icono }) => {
              const activo = datos.diseno === valor
              return (
                <button
                  key={valor}
                  type="button"
                  role="radio"
                  aria-checked={activo}
                  onClick={() => poner('diseno', valor)}
                  className={`flex items-start gap-3 rounded-xl p-3 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary ${
                    activo
                      ? 'bg-primary-container ring-1 ring-primary'
                      : 'bg-surface-container-low hover:bg-surface-container'
                  }`}
                >
                  <Icono
                    size={18}
                    strokeWidth={2}
                    className={`mt-0.5 shrink-0 ${activo ? 'text-primary' : 'text-on-surface-variant'}`}
                  />
                  <span>
                    <span className="block text-[12px] font-bold text-on-surface">{titulo}</span>
                    <span className="mt-0.5 block text-[11px] leading-4 text-on-surface-variant">
                      {descripcion}
                    </span>
                  </span>
                </button>
              )
            })}
          </div>
        </Campo>

        {/* Imagen */}
        <Campo etiqueta="Imagen" error={errores.imagen}>
          <div
            onDragOver={e => {
              e.preventDefault()
              setArrastrando(true)
            }}
            onDragLeave={() => setArrastrando(false)}
            onDrop={soltar}
            className={`flex items-center gap-4 rounded-xl p-3 transition-colors ${
              arrastrando ? 'bg-primary-container/60' : 'bg-surface-container-low'
            }`}
          >
            <div
              className={`flex h-[72px] shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface ${
                soloImagen ? 'w-[160px]' : 'w-[96px]'
              }`}
            >
              {imagen ? (
                <img
                  src={imagen}
                  alt=""
                  className="h-full w-full object-cover"
                  onLoad={e =>
                    setMedidas({
                      ancho: e.currentTarget.naturalWidth,
                      alto: e.currentTarget.naturalHeight,
                    })
                  }
                />
              ) : (
                <ImageUp size={20} strokeWidth={2} className="text-on-surface-variant" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] leading-4 text-on-surface">
                Tamaño recomendado:{' '}
                <span className="font-semibold">
                  {pedido.ideal[0]} × {pedido.ideal[1]} px
                </span>{' '}
                <span className="text-on-surface-variant">
                  (mínimo {pedido.minimo[0]} × {pedido.minimo[1]} px, forma {pedido.forma})
                </span>
              </p>
              <p className="mt-0.5 text-[11px] leading-4 text-on-surface-variant">
                {pedido.detalle}
{' '}
                PNG, JPG, WebP o GIF de hasta 5 MB; también podés soltarla acá.
              </p>
              {aviso && (
                <p role="status" className="mt-1 text-[11px] font-medium leading-4 text-warning">
                  {aviso}
                </p>
              )}
              <label
                aria-disabled={avance !== null}
                className={`${BOTON_SECUNDARIO} mt-2 w-fit cursor-pointer ${avance !== null ? 'pointer-events-none opacity-60' : ''}`}
              >
                {avance !== null ? (
                  <LoaderCircle size={16} strokeWidth={2} className="animate-spin" />
                ) : (
                  <ImageUp size={16} strokeWidth={2} />
                )}
                {avance !== null
                  ? `Subiendo… ${avance}%`
                  : imagen
                    ? 'Cambiar imagen'
                    : 'Subir imagen'}
                <input
                  type="file"
                  accept={TIPOS.join(',')}
                  className="sr-only"
                  onChange={e => {
                    void elegirImagen(e.target.files?.[0])
                    e.target.value = ''
                  }}
                />
              </label>
            </div>
          </div>
        </Campo>

        <Campo
          etiqueta={soloImagen ? 'Nombre del anuncio' : 'Título'}
          pista={
            soloImagen
              ? 'No se ve en el cartel: lo lee el lector de pantalla y así aparece en la lista.'
              : undefined
          }
          error={errores.titulo}
        >
          <Entrada
            icono={Megaphone}
            value={datos.titulo}
            maxLength={80}
            onChange={e => poner('titulo', e.target.value)}
            placeholder={
              soloImagen ? 'ej. Cartel de la Feria de Ciencias' : 'ej. Ya podés descargar la app del colegio'
            }
            error={!!errores.titulo}
          />
        </Campo>

        {soloImagen ? (
          <div className="flex flex-col gap-3">
            <Casilla
              marcada={conBoton}
              onCambio={() => setConBoton(v => !v)}
              titulo="Con botón sobre la imagen"
              descripcion="Un botón encima del cartel, donde lo ubiques. Sin botón, se pulsa la imagen entera."
            />
            {conBoton ? (
              <>
                <div className="grid gap-3 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
                  <Campo etiqueta="Texto del botón" error={errores.boton}>
                    <Entrada
                      icono={MousePointerClick}
                      value={datos.textoBoton ?? ''}
                      maxLength={30}
                      onChange={e => poner('textoBoton', e.target.value)}
                      placeholder="ej. Inscribite"
                      error={!!errores.boton}
                    />
                  </Campo>
                  <Campo
                    etiqueta="Enlace"
                    pista={`https://… abre otra pestaña; /ruta navega dentro del portal; ${ENLACE_NEXA} abre el chat de Nexa.`}
                    error={errores.enlace}
                  >
                    <Entrada
                      icono={Link2}
                      value={datos.enlace ?? ''}
                      maxLength={500}
                      onChange={e => poner('enlace', e.target.value)}
                      placeholder="https://… o /tareas"
                      error={!!errores.enlace}
                    />
                    {/* Atajo: que el botón abra el chat de Nexa en vez de
                        navegar, sin tener que recordar el enlace reservado. */}
                    {datos.enlace?.trim() === ENLACE_NEXA ? (
                      <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium text-on-surface-variant">
                        <OrbeNexa className="inline-block h-4 w-4" />
                        El botón abre el chat de Nexa.
                      </p>
                    ) : (
                      <button
                        type="button"
                        onClick={() => poner('enlace', ENLACE_NEXA)}
                        className="mt-1.5 flex items-center gap-1.5 rounded-[5px] text-[11px] font-semibold text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        <OrbeNexa className="inline-block h-4 w-4" />
                        Que abra el chat de Nexa
                      </button>
                    )}
                  </Campo>
                </div>
                <Campo etiqueta="Posición del botón">
                  <p className="text-[11px] leading-4 text-on-surface-variant">
                    Va donde quieras: hacé clic en cualquier punto de la vista previa, o arrastrá
                    el botón. Para afinar, usá los controles de abajo.
                  </p>
                  <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                    <div className="flex min-w-[220px] flex-1 flex-col gap-2.5">
                      <Deslizador
                        rotulo="Horizontal"
                        extremos={['Izquierda', 'Derecha']}
                        valor={datos.botonX}
                        onCambio={x => poner('botonX', x)}
                      />
                      <Deslizador
                        rotulo="Vertical"
                        extremos={['Arriba', 'Abajo']}
                        valor={datos.botonY}
                        onCambio={y => poner('botonY', y)}
                      />
                    </div>
                    <div className="flex flex-col items-center gap-1">
                      <SelectorPosicion
                        x={datos.botonX}
                        y={datos.botonY}
                        onCambio={(x, y) => setDatos(d => ({ ...d, botonX: x, botonY: y }))}
                      />
                      <span className="text-[10px] font-medium text-on-surface-variant">Atajos</span>
                    </div>
                  </div>
                </Campo>
              </>
            ) : (
              <Campo
                etiqueta="Enlace (opcional)"
                pista="Al pulsar el cartel se abre: https://… en otra pestaña; /ruta dentro del portal."
                error={errores.enlace}
              >
                <Entrada
                  icono={Link2}
                  value={datos.enlace ?? ''}
                  maxLength={500}
                  onChange={e => poner('enlace', e.target.value)}
                  placeholder="https://… o /tareas"
                  error={!!errores.enlace}
                />
              </Campo>
            )}
          </div>
        ) : (
          <>
            <Campo etiqueta="Descripción">
              <textarea
                value={datos.descripcion}
                maxLength={200}
                rows={2}
                onChange={e => poner('descripcion', e.target.value)}
                placeholder="Una o dos líneas que expliquen el anuncio."
                className="resize-none rounded-[7px] border border-outline-variant bg-surface px-4 py-2.5 text-xs leading-5 text-on-surface outline-none transition-colors placeholder:text-on-surface-variant focus:border-primary"
              />
            </Campo>

            <div className="flex flex-col gap-3">
              <Casilla
                marcada={conBoton}
                onCambio={() => setConBoton(v => !v)}
                titulo="Con botón"
                descripcion="Una llamada a la acción que lleva a una página del portal o a otro sitio."
              />
              {conBoton && (
                <div className="grid gap-3 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
                  <Campo etiqueta="Texto del botón" error={errores.boton}>
                    <Entrada
                      icono={MousePointerClick}
                      value={datos.textoBoton ?? ''}
                      maxLength={30}
                      onChange={e => poner('textoBoton', e.target.value)}
                      placeholder="ej. Cómo descargarla"
                      error={!!errores.boton}
                    />
                  </Campo>
                  <Campo
                    etiqueta="Enlace"
                    pista={`https://… abre otra pestaña; /ruta navega dentro del portal; ${ENLACE_NEXA} abre el chat de Nexa.`}
                    error={errores.enlace}
                  >
                    <Entrada
                      icono={Link2}
                      value={datos.enlace ?? ''}
                      maxLength={500}
                      onChange={e => poner('enlace', e.target.value)}
                      placeholder="https://… o /tareas"
                      error={!!errores.enlace}
                    />
                    {/* Atajo: que el botón abra el chat de Nexa en vez de
                        navegar, sin tener que recordar el enlace reservado. */}
                    {datos.enlace?.trim() === ENLACE_NEXA ? (
                      <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium text-on-surface-variant">
                        <OrbeNexa className="inline-block h-4 w-4" />
                        El botón abre el chat de Nexa.
                      </p>
                    ) : (
                      <button
                        type="button"
                        onClick={() => poner('enlace', ENLACE_NEXA)}
                        className="mt-1.5 flex items-center gap-1.5 rounded-[5px] text-[11px] font-semibold text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        <OrbeNexa className="inline-block h-4 w-4" />
                        Que abra el chat de Nexa
                      </button>
                    )}
                  </Campo>
                </div>
              )}
            </div>

            {/* Ubicación de cada pieza */}
            <Campo etiqueta="Ubicación">
              <p className="text-[11px] leading-4 text-on-surface-variant">
                Arrastrá la imagen, el texto o el botón en la vista previa, o hacé clic en un
                hueco para llevar ahí la pieza elegida. Para afinar, usá los controles de abajo.
              </p>
              <div
                role="radiogroup"
                aria-label="Pieza a ubicar"
                className="flex w-fit items-center gap-0.5 rounded-full bg-surface-container p-[3px]"
              >
                {piezas.map(({ valor, rotulo }) => (
                  <button
                    key={valor}
                    type="button"
                    role="radio"
                    aria-checked={piezaActiva === valor}
                    onClick={() => setPieza(valor)}
                    className={`h-8 rounded-full px-4 text-[12px] font-semibold transition-colors ${
                      piezaActiva === valor
                        ? 'bg-surface text-on-surface shadow-xs'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {rotulo}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                <div className="flex min-w-[220px] flex-1 flex-col gap-2.5">
                  <Deslizador
                    rotulo="Horizontal"
                    extremos={['Izquierda', 'Derecha']}
                    valor={px}
                    onCambio={x => moverPieza(piezaActiva, x, py)}
                  />
                  <Deslizador
                    rotulo="Vertical"
                    extremos={['Arriba', 'Abajo']}
                    valor={py}
                    onCambio={y => moverPieza(piezaActiva, px, y)}
                  />
                  {piezaActiva === 'imagen' && (
                    <Deslizador
                      rotulo="Tamaño"
                      extremos={['Chica', 'Todo el alto']}
                      minimo={20}
                      valor={datos.imagenTam}
                      onCambio={t => poner('imagenTam', t)}
                    />
                  )}
                  {piezaActiva === 'texto' && (
                    <Deslizador
                      rotulo="Ancho"
                      extremos={['Angosto', 'Todo el ancho']}
                      minimo={20}
                      valor={datos.textoAncho}
                      onCambio={a => poner('textoAncho', a)}
                    />
                  )}
                </div>
                <div className="flex flex-col items-center gap-1">
                  <SelectorPosicion
                    x={px}
                    y={py}
                    nombre={PIEZAS.find(p => p.valor === piezaActiva)?.rotulo ?? ''}
                    onCambio={(x, y) => moverPieza(piezaActiva, x, y)}
                  />
                  <span className="text-[10px] font-medium text-on-surface-variant">Atajos</span>
                </div>
              </div>
            </Campo>

            {/* El difuminado de color */}
            <Campo etiqueta="Fondo">
              <div className="flex items-center justify-between gap-3">
                <p className="text-[11px] leading-4 text-on-surface-variant">
                  El color que se funde con el fondo de la página. En modo oscuro se ve un poco más
                  suave.
                </p>
                <button
                  type="button"
                  onClick={() => setDatos(d => ({ ...d, ...FONDO_DE_OMISION }))}
                  className="shrink-0 text-[11px] font-semibold text-primary hover:underline"
                >
                  Restablecer
                </button>
              </div>
              <div role="radiogroup" aria-label="Color del fondo" className="flex flex-wrap items-center gap-2">
                {TONOS.map(({ valor, nombre, muestra }) => {
                  const activo = datos.fondoColor === valor
                  return (
                    <button
                      key={nombre}
                      type="button"
                      role="radio"
                      aria-checked={activo}
                      aria-label={nombre}
                      title={nombre}
                      onClick={() => poner('fondoColor', valor)}
                      className={`h-7 w-7 rounded-full outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-primary ${
                        activo ? 'ring-2 ring-on-surface ring-offset-2 ring-offset-surface' : ''
                      }`}
                      style={{ background: muestra }}
                    />
                  )
                })}
                {/* Cualquier otro tono: el selector del sistema. */}
                <label
                  title="Otro color"
                  className={`relative flex h-7 cursor-pointer items-center gap-1.5 rounded-full border border-outline-variant pl-1 pr-2.5 text-[11px] font-semibold text-on-surface-variant hover:bg-surface-container ${
                    datos.fondoColor && !TONOS.some(t => t.valor === datos.fondoColor)
                      ? 'ring-2 ring-on-surface ring-offset-2 ring-offset-surface'
                      : ''
                  }`}
                >
                  <span
                    className="h-5 w-5 rounded-full border border-outline-variant"
                    style={{ background: datos.fondoColor ?? '#2d6ef0' }}
                  />
                  Otro
                  <input
                    type="color"
                    value={datos.fondoColor ?? '#2d6ef0'}
                    onChange={e => poner('fondoColor', e.target.value.toLowerCase())}
                    aria-label="Otro color del fondo"
                    className="absolute inset-0 cursor-pointer opacity-0"
                  />
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                <div className="flex min-w-[220px] flex-1 flex-col gap-2.5">
                  <Deslizador
                    rotulo="Intensidad"
                    extremos={['Sin color', 'Fuerte']}
                    valor={datos.fondoIntensidad}
                    onCambio={v => poner('fondoIntensidad', v)}
                  />
                  <Deslizador
                    rotulo="Alcance"
                    extremos={['Una esquina', 'Todo el anuncio']}
                    minimo={10}
                    valor={datos.fondoAlcance}
                    onCambio={v => poner('fondoAlcance', v)}
                  />
                  <Deslizador
                    rotulo="Suavidad"
                    extremos={['Borde marcado', 'Muy difuminado']}
                    valor={datos.fondoSuavidad}
                    onCambio={v => poner('fondoSuavidad', v)}
                  />
                  <Deslizador
                    rotulo="Foco horizontal"
                    extremos={['Izquierda', 'Derecha']}
                    valor={datos.fondoX}
                    onCambio={v => poner('fondoX', v)}
                  />
                  <Deslizador
                    rotulo="Foco vertical"
                    extremos={['Arriba', 'Abajo']}
                    valor={datos.fondoY}
                    onCambio={v => poner('fondoY', v)}
                  />
                </div>
                <div className="flex flex-col items-center gap-1">
                  <SelectorPosicion
                    x={datos.fondoX}
                    y={datos.fondoY}
                    nombre="Foco del color"
                    onCambio={(x, y) => setDatos(d => ({ ...d, fondoX: x, fondoY: y }))}
                  />
                  <span className="text-[10px] font-medium text-on-surface-variant">Foco</span>
                </div>
              </div>
            </Campo>
          </>
        )}

        {/* Vigencia */}
        <div className="flex flex-col gap-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo etiqueta="Desde">
              <SelectorFecha
                modo="fecha"
                etiqueta="Desde"
                valor={datos.desde}
                onCambio={v => v && poner('desde', v)}
              />
            </Campo>
            <Campo etiqueta="Hasta" error={errores.hasta}>
              <SelectorFecha
                modo="fecha"
                etiqueta="Hasta"
                valor={ilimitado ? '' : (datos.hasta ?? '')}
                min={datos.desde}
                disabled={ilimitado}
                placeholder={ilimitado ? 'Sin fecha de fin' : 'Elegir fecha'}
                onCambio={v => poner('hasta', v || null)}
                className={
                  errores.hasta
                    ? 'flex h-11 w-full min-w-0 items-center justify-between gap-2.5 rounded-[7px] border border-error bg-surface px-4 text-left text-xs font-medium tabular-nums outline-none transition-colors hover:bg-surface-container-low'
                    : undefined
                }
              />
            </Campo>
          </div>
          <Casilla
            marcada={ilimitado}
            onCambio={() => setIlimitado(v => !v)}
            titulo="Sin fecha de fin"
            descripcion="Se muestra desde el inicio hasta que lo pauses o lo retires."
          />
        </div>

        {fallo && (
          <p role="alert" className="text-[11px] font-medium text-error">
            {fallo}
          </p>
        )}

        <div className="flex items-center justify-end gap-3 border-t border-outline-variant pt-4">
          <button type="button" onClick={onCancelar} className={BOTON_FANTASMA}>
            Cancelar
          </button>
          <button
            type="submit"
            disabled={guardando || avance !== null}
            className={BOTON_PRIMARIO}
          >
            {guardando ? 'Guardando…' : anuncio ? 'Guardar cambios' : 'Publicar anuncio'}
          </button>
        </div>
      </div>

      {/* ── Así lo ven alumnos, docentes y padres ──
          El cartel de solo imagen se recorta para llenar el ancho: con la
          vista previa a la mitad del ancho del editor —como en el portal,
          donde la cartelera ocupa media página—, el botón cae sobre la misma
          parte de la imagen. */}
      <div
        className={`flex flex-col gap-3 ${
          soloImagen ? 'lg:order-first lg:col-span-2' : 'lg:sticky lg:top-0 lg:self-start'
        }`}
      >
        <p className="text-[11px] font-semibold text-on-surface-variant">Vista previa</p>
        {/* Es una muestra: el botón, el enlace y la ✕ no hacen nada. En la
            tarjeta cada pieza se arrastra; en el cartel de solo imagen, el
            botón. */}
        <div
          className={`rounded-2xl bg-background p-4 ${soloImagen ? 'xl:w-1/2' : ''} ${
            !soloImagen || conBoton ? '' : 'pointer-events-none'
          }`}
        >
          <TarjetaAnuncio
            anuncio={{
              id: anuncio?.id ?? 'nuevo',
              diseno: datos.diseno,
              posicionImagen: datos.posicionImagen,
              titulo: datos.titulo.trim() || (soloImagen ? 'Cartel' : 'Título del anuncio'),
              descripcion: soloImagen
                ? ''
                : datos.descripcion.trim() || 'La descripción aparece acá.',
              textoBoton: conBoton ? datos.textoBoton?.trim() || 'Botón' : null,
              enlace: conBoton ? datos.enlace?.trim() || '/' : null,
              imagenArchivoId: datos.imagenArchivoId,
              botonX: datos.botonX,
              botonY: datos.botonY,
              imagenX: datos.imagenX,
              imagenY: datos.imagenY,
              imagenTam: datos.imagenTam,
              textoX: datos.textoX,
              textoY: datos.textoY,
              textoAncho: datos.textoAncho,
              fondoColor: datos.fondoColor,
              fondoIntensidad: datos.fondoIntensidad,
              fondoAlcance: datos.fondoAlcance,
              fondoSuavidad: datos.fondoSuavidad,
              fondoX: datos.fondoX,
              fondoY: datos.fondoY,
            }}
            imagenLocal={imagen}
            onMoverBoton={
              soloImagen && conBoton
                ? (x, y) => setDatos(d => ({ ...d, botonX: x, botonY: y }))
                : undefined
            }
            edicion={
              soloImagen
                ? undefined
                : { elegida: piezaActiva, onElegir: setPieza, onMover: moverPieza }
            }
            onCerrar={() => {}}
          />
        </div>
        <p className="text-[11px] leading-4 text-on-surface-variant">
          Alumnos, docentes y padres ven los mismos anuncios. Cada quien puede cerrarlo con la ✕ y deja
          de verlo en su navegador; para todos se va al pausarlo, al retirarlo o cuando vence su
          fecha. Si hay varios vigentes, se muestran en carrusel con los puntos de posición debajo.
        </p>
      </div>
    </form>
  )
}

/**
 * Un eje de la posición del botón, de 0 a 100 %, con los nombres de sus
 * extremos debajo. Las flechas del teclado lo mueven de a uno.
 */
function Deslizador({
  rotulo,
  extremos,
  valor,
  onCambio,
  minimo = 0,
}: {
  rotulo: string
  extremos: [string, string]
  valor: number
  onCambio: (valor: number) => void
  /** El tamaño y el ancho no bajan del 20 %: la pieza dejaría de leerse. */
  minimo?: number
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="flex items-center justify-between text-[11px] font-semibold text-on-surface">
        {rotulo}
        <span className="font-medium tabular-nums text-on-surface-variant">{valor} %</span>
      </span>
      <input
        type="range"
        min={minimo}
        max={100}
        step={1}
        value={valor}
        onChange={e => onCambio(Number(e.target.value))}
        aria-label={`${rotulo}: ${valor} %`}
        className="h-1.5 w-full cursor-pointer accent-primary"
      />
      <span className="flex justify-between text-[10px] text-on-surface-variant">
        <span>{extremos[0]}</span>
        <span>{extremos[1]}</span>
      </span>
    </label>
  )
}

/** Las nueve posiciones de siempre: esquinas, bordes y centro. */
const PUNTOS = [0, 50, 100]

/**
 * Atajos: una grilla de 3 × 3 con la forma del cartel, para llevar una pieza
 * de un toque a una esquina, un borde o el centro. La posición puede ser
 * cualquier otra —con clic, arrastre o los deslizadores—, y entonces no se
 * marca ningún punto.
 */
function SelectorPosicion({
  x,
  y,
  onCambio,
  nombre: pieza = 'Botón',
}: {
  x: number
  y: number
  onCambio: (x: number, y: number) => void
  /** Qué pieza mueve, para el lector de pantalla. */
  nombre?: string
}) {
  const nombre = (px: number, py: number) =>
    `${py === 0 ? 'Arriba' : py === 50 ? 'Al medio' : 'Abajo'}, ${
      px === 0 ? 'a la izquierda' : px === 50 ? 'al centro' : 'a la derecha'
    }`

  return (
    <div
      role="radiogroup"
      aria-label={`Posición: ${pieza.toLowerCase()}`}
      className="grid h-[64px] w-[128px] shrink-0 grid-cols-3 grid-rows-3 rounded-lg bg-surface-container-low p-1.5"
    >
      {PUNTOS.map(py =>
        PUNTOS.map(px => {
          const activo = px === x && py === y
          return (
            <button
              key={`${px}-${py}`}
              type="button"
              role="radio"
              aria-checked={activo}
              aria-label={nombre(px, py)}
              title={nombre(px, py)}
              onClick={() => onCambio(px, py)}
              className="group flex items-center justify-center rounded outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span
                className={`rounded-full transition-all ${
                  activo
                    ? 'h-2.5 w-5 bg-primary'
                    : 'h-2 w-2 bg-outline group-hover:bg-on-surface-variant'
                }`}
              />
            </button>
          )
        })
      )}
    </div>
  )
}
