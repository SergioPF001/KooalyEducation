import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import {
  BookOpen,
  ChevronDown,
  Columns2,
  Download,
  File as Hoja,
  FileCog,
  FileText,
  GalleryVertical,
  Hand,
  LoaderCircle,
  Maximize,
  Minimize,
  Moon,
  PanelLeft,
  Printer,
  RectangleVertical,
  RotateCcw,
  RotateCw,
  Search,
  Settings,
  TextCursor,
  TriangleAlert,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from 'pdfjs-dist'
import type { EventBus, PDFLinkService, PDFViewer } from 'pdfjs-dist/web/pdf_viewer.mjs'
import { ErrorApi, mensajeAmable } from '../errores'
import { guardarArchivo } from '../archivos'
import { abrirDocumento, cargarPdfjs, type ModuloVisor } from './pdfjs'
import {
  BotonHerramienta,
  Divisor,
  MenuDesplegable,
  OpcionMenu,
  SeccionMenu,
} from './piezas'
import PanelLateral, { type PestanaLateral } from './PanelLateral'
import PanelBusqueda, { type Coincidencias } from './PanelBusqueda'
import 'pdfjs-dist/web/pdf_viewer.css'
import './visor-pdf.css'

/**
 * Visor de PDF del material, el mismo en el portal del docente y en el del
 * alumno.
 *
 * Arriba la barra de herramientas; al medio el documento; a los lados, los
 * paneles que se abren desde la barra —páginas e índice a la izquierda,
 * búsqueda a la derecha—; abajo, el nombre y la descarga.
 *
 * pdf.js y no el visor del navegador en un `<iframe>`: el del navegador no se
 * adapta a este diseño, no dice en qué página va y pide el archivo entero de
 * una vez. Una separata escaneada pasa de los setenta megas; así se pide por
 * tramos y la primera página se ve cuando llegó su tramo, no el documento.
 */

export type ArchivoPdf = {
  nombre: string
  peso: string
  /** Identificador en el almacén: se pide a la API por tramos. */
  archivoId?: string
  /** URL local, para el que se acaba de elegir y todavía no subió. */
  url?: string
}

type Herramienta = 'seleccionar' | 'mano'
type Desplazamiento = 'continuo' | 'pagina'
type Diseno = 'simple' | 'doble' | 'portada'
type Estado = 'cargando' | 'listo' | 'error'

/** Lo que se arma una vez por documento y usan la barra y los paneles. */
type Motor = {
  viewer: PDFViewer
  eventBus: EventBus
  link: PDFLinkService
  visor: ModuloVisor
}

const AJUSTES = [
  { valor: 'auto', rotulo: 'Automático' },
  { valor: 'page-width', rotulo: 'Ajustar al ancho' },
  { valor: 'page-fit', rotulo: 'Página completa' },
]
const TAMANOS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4].map(n => ({
  valor: String(n),
  rotulo: `${n * 100} %`,
}))

const ICONO = { size: 18, strokeWidth: 1.75 } as const
const ICONO_MENU = { size: 16, strokeWidth: 1.75 } as const

export default function VisorPdf({ archivo, alto }: { archivo: ArchivoPdf; alto: string }) {
  const { archivoId, url } = archivo

  const raizRef = useRef<HTMLDivElement>(null)
  const contenedorRef = useRef<HTMLDivElement>(null)
  const capaRef = useRef<HTMLDivElement>(null)
  const entradaBusquedaRef = useRef<HTMLInputElement>(null)
  const descartarPagina = useRef(false)

  const [intento, setIntento] = useState(0)
  const [estado, setEstado] = useState<Estado>('cargando')
  const [fallo, setFallo] = useState<string | null>(null)
  const [motor, setMotor] = useState<Motor | null>(null)
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null)

  const [pagina, setPagina] = useState(1)
  const [paginaEscrita, setPaginaEscrita] = useState<string | null>(null)
  const [escala, setEscala] = useState(1)
  const [valorEscala, setValorEscala] = useState('1')
  const [rotacion, setRotacion] = useState(0)
  const [desplazamiento, setDesplazamiento] = useState<Desplazamiento>('continuo')
  const [diseno, setDiseno] = useState<Diseno>('simple')
  const [herramienta, setHerramienta] = useState<Herramienta>('seleccionar')

  const [lateralAbierto, setLateralAbierto] = useState(false)
  const [pestana, setPestana] = useState<PestanaLateral>('miniaturas')
  const [busquedaAbierta, setBusquedaAbierta] = useState(false)
  const [coincidencias, setCoincidencias] = useState<Coincidencias>(null)

  const [oscuro, setOscuro] = useState(false)
  const [pantallaCompleta, setPantallaCompleta] = useState(false)
  const [ocupado, setOcupado] = useState<'imprimir' | 'descargar' | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)

  // ── Apertura ─────────────────────────────────────────────

  useEffect(() => {
    const contenedor = contenedorRef.current
    const capa = capaRef.current
    if (!contenedor || !capa) return

    const control = new AbortController()
    let tarea: PDFDocumentLoadingTask | null = null

    const fallar = (problema: unknown) => {
      if (control.signal.aborted) return
      setFallo(mensajeDe(problema))
      setEstado('error')
    }

    void (async () => {
      try {
        const { pdfjs, visor } = await cargarPdfjs()
        if (control.signal.aborted) return

        const eventBus = new visor.EventBus()
        const link = new visor.PDFLinkService({ eventBus })
        const buscador = new visor.PDFFindController({ eventBus, linkService: link })
        const viewer = new visor.PDFViewer({
          container: contenedor,
          viewer: capa,
          eventBus,
          linkService: link,
          findController: buscador,
          removePageBorders: true,
        })
        link.setViewer(viewer)

        /* Ajustado al ancho, pero nunca más del 100 %: al ancho sin tope se
           agrandaba en paneles anchos, y a 100 % fijo la hoja se cortaba por
           los costados en los angostos —la ficha de una actividad del panel—.
           Queda como porcentaje fijo y no como «al ancho»: así el visor no
           intenta reajustarse mientras se oculta, que pdf.js no tolera. */
        eventBus.on('pagesinit', () => {
          viewer.currentScaleValue = 'page-width'
          viewer.currentScaleValue = String(Math.min(viewer.currentScale, 1))
        })
        eventBus.on('pagechanging', (e: { pageNumber: number }) => setPagina(e.pageNumber))
        eventBus.on('scalechanging', (e: { scale: number; presetValue?: string }) => {
          setEscala(e.scale)
          setValorEscala(e.presetValue ?? String(e.scale))
        })
        eventBus.on('rotationchanging', (e: { pagesRotation: number }) =>
          setRotacion(e.pagesRotation)
        )
        eventBus.on(
          'updatefindcontrolstate',
          (e: { state: number; matchesCount?: { current: number; total: number } }) =>
            setCoincidencias({
              actual: e.matchesCount?.current ?? 0,
              total: e.matchesCount?.total ?? 0,
              sinResultados: e.state === visor.FindState.NOT_FOUND,
            })
        )
        eventBus.on(
          'updatefindmatchescount',
          (e: { matchesCount: { current: number; total: number } }) =>
            setCoincidencias(previas => ({
              actual: e.matchesCount.current,
              total: e.matchesCount.total,
              sinResultados: previas?.sinResultados ?? false,
            }))
        )

        tarea = await abrirDocumento(pdfjs, { archivoId, url }, control.signal, fallar)
        if (control.signal.aborted) {
          void tarea.destroy()
          return
        }

        const documento = await tarea.promise
        if (control.signal.aborted) return

        viewer.setDocument(documento)
        link.setDocument(documento)
        setMotor({ viewer, eventBus, link, visor })
        setPdf(documento)
        setEstado('listo')
      } catch (problema) {
        fallar(problema)
      }
    })()

    return () => {
      control.abort()
      void tarea?.destroy()
    }
  }, [archivoId, url, intento])

  // ── Gestos sobre el documento ────────────────────────────

  /* Ctrl + rueda acerca y aleja el documento, no la página del portal. Va a
     mano porque React registra la rueda como pasiva y ahí no se puede frenar
     el zoom del navegador. */
  useEffect(() => {
    const contenedor = contenedorRef.current
    if (!contenedor || !motor) return
    const rueda = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      if (e.deltaY < 0) motor.viewer.increaseScale()
      else motor.viewer.decreaseScale()
    }
    contenedor.addEventListener('wheel', rueda, { passive: false })
    return () => contenedor.removeEventListener('wheel', rueda)
  }, [motor])

  /* Al abrir un panel o pasar a pantalla completa cambia el ancho, y pdf.js
     no reajusta solo: deja eso a quien lo integra. Si el zoom es un ajuste
     —al ancho, página completa—, se vuelve a aplicar con la medida nueva; si
     se eligió un porcentaje, se respeta. */
  useEffect(() => {
    const contenedor = contenedorRef.current
    if (!contenedor || !motor) return
    const observador = new ResizeObserver(() => {
      const valor = motor.viewer.currentScaleValue
      if (valor === 'page-width' || valor === 'page-fit' || valor === 'auto') {
        motor.viewer.currentScaleValue = valor
      }
    })
    observador.observe(contenedor)
    return () => observador.disconnect()
  }, [motor])

  /* La mano arrastra el documento como una hoja sobre la mesa. */
  useEffect(() => {
    const contenedor = contenedorRef.current
    if (!contenedor || herramienta !== 'mano') return

    let origen: { x: number; y: number; izquierda: number; arriba: number } | null = null

    const bajar = (e: PointerEvent) => {
      if (e.button !== 0) return
      origen = {
        x: e.clientX,
        y: e.clientY,
        izquierda: contenedor.scrollLeft,
        arriba: contenedor.scrollTop,
      }
      contenedor.setPointerCapture(e.pointerId)
      contenedor.classList.add('arrastrando')
      e.preventDefault()
    }
    const mover = (e: PointerEvent) => {
      if (!origen) return
      contenedor.scrollLeft = origen.izquierda - (e.clientX - origen.x)
      contenedor.scrollTop = origen.arriba - (e.clientY - origen.y)
    }
    const soltar = () => {
      origen = null
      contenedor.classList.remove('arrastrando')
    }

    contenedor.addEventListener('pointerdown', bajar)
    contenedor.addEventListener('pointermove', mover)
    contenedor.addEventListener('pointerup', soltar)
    contenedor.addEventListener('pointercancel', soltar)
    return () => {
      contenedor.removeEventListener('pointerdown', bajar)
      contenedor.removeEventListener('pointermove', mover)
      contenedor.removeEventListener('pointerup', soltar)
      contenedor.removeEventListener('pointercancel', soltar)
      contenedor.classList.remove('arrastrando')
    }
  }, [herramienta])

  useEffect(() => {
    const alCambiar = () => setPantallaCompleta(document.fullscreenElement === raizRef.current)
    document.addEventListener('fullscreenchange', alCambiar)
    return () => document.removeEventListener('fullscreenchange', alCambiar)
  }, [])

  // ── Acciones ─────────────────────────────────────────────

  const paginas = pdf?.numPages ?? 0

  const irAPagina = (numero: number) => {
    if (!motor || !paginas) return
    motor.viewer.currentPageNumber = Math.min(Math.max(1, Math.round(numero)), paginas)
  }

  const confirmarPagina = () => {
    const escrita = paginaEscrita
    setPaginaEscrita(null)
    if (descartarPagina.current) {
      descartarPagina.current = false
      return
    }
    if (escrita) irAPagina(Number(escrita))
  }

  const ponerEscala = (valor: string) => {
    if (motor) motor.viewer.currentScaleValue = valor
  }

  const cambiarDesplazamiento = (valor: Desplazamiento) => {
    if (!motor) return
    const { ScrollMode } = motor.visor
    motor.viewer.scrollMode = valor === 'pagina' ? ScrollMode.PAGE : ScrollMode.VERTICAL
    setDesplazamiento(valor)
  }

  const cambiarDiseno = (valor: Diseno) => {
    if (!motor) return
    /* «Doble» empareja 1-2, 3-4; «Portada» deja la primera sola, como un
       libro: 1, 2-3, 4-5. */
    const { SpreadMode } = motor.visor
    motor.viewer.spreadMode =
      valor === 'doble' ? SpreadMode.ODD : valor === 'portada' ? SpreadMode.EVEN : SpreadMode.NONE
    setDiseno(valor)
  }

  const girar = (grados: 90 | -90) => {
    if (motor) motor.viewer.pagesRotation = (rotacion + grados + 360) % 360
  }

  const alternarLateral = () => {
    setLateralAbierto(abierto => !abierto)
    setBusquedaAbierta(false)
  }

  /* Los dos paneles no conviven: en una columna de lectura quedaría el
     documento a un tercio del ancho. */
  const abrirBusqueda = () => {
    setLateralAbierto(false)
    setBusquedaAbierta(true)
    entradaBusquedaRef.current?.focus({ preventScroll: true })
    entradaBusquedaRef.current?.select()
  }

  const cerrarBusqueda = () => {
    setBusquedaAbierta(false)
    setCoincidencias(null)
    motor?.eventBus.dispatch('findbarclose', { source: null })
  }

  const alternarPantallaCompleta = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void raizRef.current?.requestFullscreen()
  }

  const descargar = async () => {
    setAviso(null)
    setOcupado('descargar')
    try {
      if (archivoId) {
        await guardarArchivo(archivoId, archivo.nombre)
      } else if (url) {
        const enlace = document.createElement('a')
        enlace.href = url
        enlace.download = archivo.nombre
        enlace.click()
      }
    } catch (problema) {
      setAviso(problema instanceof ErrorApi ? mensajeAmable(problema) : 'No se pudo descargar el archivo.')
    } finally {
      setOcupado(null)
    }
  }

  /**
   * Imprime con el diálogo del navegador.
   *
   * Los bytes salen de pdf.js y no de otra descarga: los tramos que ya
   * llegaron no se vuelven a pedir. El documento se carga en un marco
   * invisible y se imprime desde ahí, que es lo que respeta tamaños de hoja
   * y márgenes del PDF.
   */
  const imprimir = async () => {
    if (!pdf) return
    setAviso(null)
    setOcupado('imprimir')
    try {
      const datos = await pdf.getData()
      const direccion = URL.createObjectURL(
        new Blob([datos as Uint8Array<ArrayBuffer>], { type: 'application/pdf' })
      )
      const marco = document.createElement('iframe')
      marco.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'
      marco.src = direccion
      marco.onload = () => {
        marco.contentWindow?.focus()
        marco.contentWindow?.print()
      }
      document.body.appendChild(marco)
      /* El diálogo no avisa al cerrarse: el marco se retira pasado un rato. */
      setTimeout(() => {
        marco.remove()
        URL.revokeObjectURL(direccion)
      }, 60_000)
    } catch {
      setAviso('No se pudo preparar la impresión.')
    } finally {
      setOcupado(null)
    }
  }

  const reintentar = () => {
    setFallo(null)
    setEstado('cargando')
    setIntento(n => n + 1)
  }

  const alTeclear = (e: KeyboardEvent<HTMLDivElement>) => {
    const comando = e.ctrlKey || e.metaKey
    const tecla = e.key.toLowerCase()

    if (comando && tecla === 'f') {
      e.preventDefault()
      abrirBusqueda()
    } else if (comando && (tecla === '+' || tecla === '=')) {
      e.preventDefault()
      motor?.viewer.increaseScale()
    } else if (comando && tecla === '-') {
      e.preventDefault()
      motor?.viewer.decreaseScale()
    } else if (!(e.target instanceof HTMLInputElement) && !comando) {
      if (tecla === 'escape') setHerramienta('seleccionar')
      else if (tecla === 'h') setHerramienta('mano')
    }
  }

  // ── Pantalla ─────────────────────────────────────────────

  return (
    <div
      ref={raizRef}
      onKeyDown={alTeclear}
      className={`visor-pdf @container flex flex-col overflow-hidden rounded-2xl border border-outline-variant bg-surface ${alto} [&:fullscreen]:h-screen [&:fullscreen]:rounded-none [&:fullscreen]:border-0`}
    >
      {/* ── Barra ───────────────────────────────────────────── */}
      <div
        role="toolbar"
        aria-label="Herramientas del documento"
        className="flex h-12 shrink-0 items-center gap-1 border-b border-outline-variant bg-surface px-2"
      >
        <BotonHerramienta
          etiqueta="Panel"
          onClick={alternarLateral}
          activo={lateralAbierto}
          deshabilitado={!motor}
          alinear="inicio"
        >
          <PanelLeft {...ICONO} />
        </BotonHerramienta>

        <Divisor />

        <MenuDesplegable
          etiqueta="Ver controles"
          deshabilitado={!motor}
          disparador={<FileCog {...ICONO} />}
        >
          {cerrar => (
            <>
              <SeccionMenu titulo="Desplazamiento" primera>
                <OpcionMenu
                  icono={<GalleryVertical {...ICONO_MENU} />}
                  rotulo="Continuo"
                  activa={desplazamiento === 'continuo'}
                  onClick={() => {
                    cambiarDesplazamiento('continuo')
                    cerrar()
                  }}
                />
                <OpcionMenu
                  icono={<RectangleVertical {...ICONO_MENU} />}
                  rotulo="Página a página"
                  activa={desplazamiento === 'pagina'}
                  onClick={() => {
                    cambiarDesplazamiento('pagina')
                    cerrar()
                  }}
                />
              </SeccionMenu>
              <SeccionMenu titulo="Girar">
                <OpcionMenu
                  icono={<RotateCw {...ICONO_MENU} />}
                  rotulo="Sentido horario"
                  onClick={() => girar(90)}
                />
                <OpcionMenu
                  icono={<RotateCcw {...ICONO_MENU} />}
                  rotulo="Sentido antihorario"
                  onClick={() => girar(-90)}
                />
              </SeccionMenu>
              <SeccionMenu titulo="Diseño">
                <OpcionMenu
                  icono={<Hoja {...ICONO_MENU} />}
                  rotulo="Simple"
                  activa={diseno === 'simple'}
                  onClick={() => {
                    cambiarDiseno('simple')
                    cerrar()
                  }}
                />
                <OpcionMenu
                  icono={<Columns2 {...ICONO_MENU} />}
                  rotulo="Doble"
                  activa={diseno === 'doble'}
                  onClick={() => {
                    cambiarDiseno('doble')
                    cerrar()
                  }}
                />
                <OpcionMenu
                  icono={<BookOpen {...ICONO_MENU} />}
                  rotulo="Portada"
                  activa={diseno === 'portada'}
                  onClick={() => {
                    cambiarDiseno('portada')
                    cerrar()
                  }}
                />
              </SeccionMenu>
            </>
          )}
        </MenuDesplegable>

        <div className="flex shrink-0 items-center gap-0.5 rounded-[10px] bg-surface-container-low p-0.5">
          <MenuDesplegable
            etiqueta="Zoom"
            ancho="w-48"
            deshabilitado={!motor}
            disparador={
              <>
                <span className="min-w-[3.25rem] text-right text-[13px] font-semibold tabular-nums text-on-surface">
                  {Math.round(escala * 100)} %
                </span>
                <ChevronDown size={14} strokeWidth={2} />
              </>
            }
          >
            {cerrar => (
              <>
                <SeccionMenu titulo="Ajuste" primera>
                  {AJUSTES.map(o => (
                    <OpcionMenu
                      key={o.valor}
                      rotulo={o.rotulo}
                      activa={valorEscala === o.valor}
                      onClick={() => {
                        ponerEscala(o.valor)
                        cerrar()
                      }}
                    />
                  ))}
                </SeccionMenu>
                <SeccionMenu titulo="Tamaño">
                  {TAMANOS.map(o => (
                    <OpcionMenu
                      key={o.valor}
                      rotulo={o.rotulo}
                      activa={valorEscala === o.valor}
                      onClick={() => {
                        ponerEscala(o.valor)
                        cerrar()
                      }}
                    />
                  ))}
                </SeccionMenu>
              </>
            )}
          </MenuDesplegable>
          <BotonHerramienta
            etiqueta="Alejar (Ctrl −)"
            onClick={() => motor?.viewer.decreaseScale()}
            deshabilitado={!motor}
          >
            <ZoomOut {...ICONO} />
          </BotonHerramienta>
          <BotonHerramienta
            etiqueta="Acercar (Ctrl +)"
            onClick={() => motor?.viewer.increaseScale()}
            deshabilitado={!motor}
          >
            <ZoomIn {...ICONO} />
          </BotonHerramienta>
        </div>

        <div className="hidden @min-[480px]:contents">
        <BotonHerramienta
          etiqueta="Mano (H)"
          onClick={() => setHerramienta('mano')}
          activo={herramienta === 'mano'}
        >
          <Hand {...ICONO} />
        </BotonHerramienta>
        <BotonHerramienta
          etiqueta="Seleccionar texto (Esc)"
          onClick={() => setHerramienta('seleccionar')}
          activo={herramienta === 'seleccionar'}
        >
          <TextCursor {...ICONO} />
        </BotonHerramienta>

        </div>

        <div className="min-w-0 flex-1" />

        <div className="hidden shrink-0 items-center gap-1.5 px-1 text-[13px] text-on-surface-variant @min-[560px]:flex">
          <input
            value={paginaEscrita ?? String(pagina)}
            onFocus={e => {
              setPaginaEscrita(String(pagina))
              e.currentTarget.select()
            }}
            onChange={e => setPaginaEscrita(e.target.value.replace(/\D/g, ''))}
            onBlur={confirmarPagina}
            onKeyDown={e => {
              if (e.key === 'Enter') e.currentTarget.blur()
              else if (e.key === 'Escape') {
                descartarPagina.current = true
                e.currentTarget.blur()
              }
            }}
            disabled={!motor}
            inputMode="numeric"
            aria-label="Ir a la página"
            className="h-8 w-11 rounded-lg border border-outline-variant bg-surface text-center font-semibold tabular-nums text-on-surface outline-none transition-colors focus:border-primary disabled:opacity-40"
          />
          <span className="tabular-nums">/ {paginas || '–'}</span>
        </div>

        <BotonHerramienta
          etiqueta="Buscar (Ctrl + F)"
          onClick={busquedaAbierta ? cerrarBusqueda : abrirBusqueda}
          activo={busquedaAbierta}
          deshabilitado={!motor}
        >
          <Search {...ICONO} />
        </BotonHerramienta>

        <MenuDesplegable
          etiqueta="Más opciones"
          alinear="fin"
          ancho="w-72"
          deshabilitado={!motor}
          disparador={<Settings {...ICONO} />}
        >
          {cerrar => (
            <>
              <OpcionMenu
                icono={pantallaCompleta ? <Minimize {...ICONO_MENU} /> : <Maximize {...ICONO_MENU} />}
                rotulo={pantallaCompleta ? 'Salir de pantalla completa' : 'Pantalla completa'}
                onClick={() => {
                  alternarPantallaCompleta()
                  cerrar()
                }}
              />
              <OpcionMenu
                icono={
                  ocupado === 'imprimir' ? (
                    <LoaderCircle {...ICONO_MENU} className="animate-spin" />
                  ) : (
                    <Printer {...ICONO_MENU} />
                  )
                }
                rotulo={ocupado === 'imprimir' ? 'Preparando impresión…' : 'Imprimir'}
                onClick={() => {
                  cerrar()
                  void imprimir()
                }}
              />
              <OpcionMenu
                icono={<Moon {...ICONO_MENU} />}
                rotulo="Modo oscuro del documento"
                casilla
                activa={oscuro}
                onClick={() => setOscuro(v => !v)}
              />
            </>
          )}
        </MenuDesplegable>
      </div>

      {/* ── Cuerpo ──────────────────────────────────────────── */}
      <div className="flex min-h-0 flex-1">
        {lateralAbierto && pdf && motor && (
          <PanelLateral
            pdf={pdf}
            pestana={pestana}
            onPestana={setPestana}
            pagina={pagina}
            rotacion={rotacion}
            oscuro={oscuro}
            onIrPagina={irAPagina}
            onIrDestino={destino => void motor.link.goToDestination(destino)}
          />
        )}

        {/* pdf.js exige que su contenedor esté posicionado en absoluto: mide
            y desplaza sobre él. */}
        <div className="relative min-w-0 flex-1 bg-surface-container">
          <div
            ref={contenedorRef}
            tabIndex={0}
            aria-label={`Documento: ${archivo.nombre}`}
            className={`scroll-con-flechas absolute inset-0 overflow-auto overscroll-contain outline-none ${
              herramienta === 'mano' ? 'con-mano' : ''
            } ${oscuro ? 'documento-oscuro' : ''}`}
          >
            <div ref={capaRef} className="pdfViewer" />
          </div>

          {estado === 'cargando' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-surface-container">
              <LoaderCircle size={24} strokeWidth={2} className="animate-spin text-on-surface-variant" />
              <p className="text-[13px] font-medium text-on-surface-variant">Abriendo documento…</p>
            </div>
          )}

          {estado === 'error' && (
            <div
              role="alert"
              className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-surface-container px-6 text-center"
            >
              <TriangleAlert size={24} strokeWidth={1.75} className="text-on-surface-variant" />
              <div className="flex flex-col gap-1">
                <p className="text-sm font-semibold text-on-surface">{fallo}</p>
                <p className="text-xs leading-5 text-on-surface-variant">
                  Podés reintentar o descargar el archivo para abrirlo en tu equipo.
                </p>
              </div>
              <button
                type="button"
                onClick={reintentar}
                className="flex h-9 items-center justify-center rounded-[7px] border border-outline-variant bg-surface px-4 text-[13px] font-semibold text-on-surface shadow-xs outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
              >
                Reintentar
              </button>
            </div>
          )}
        </div>

        {busquedaAbierta && pdf && motor && (
          <PanelBusqueda
            pdf={pdf}
            eventBus={motor.eventBus}
            coincidencias={coincidencias}
            entradaRef={entradaBusquedaRef}
            onIrPagina={irAPagina}
            onCerrar={cerrarBusqueda}
          />
        )}
      </div>

      {/* ── Pie ─────────────────────────────────────────────── */}
      <div className="flex shrink-0 items-center gap-3 border-t border-outline-variant bg-surface-container-low px-4 py-2.5">
        <FileText size={16} strokeWidth={1.75} className="shrink-0 text-on-surface-variant" />
        <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-on-surface" title={archivo.nombre}>
          {archivo.nombre}
          <span className="ml-2 font-normal text-on-surface-variant">{archivo.peso}</span>
        </span>

        {aviso ? (
          <span role="alert" className="shrink-0 text-xs font-medium text-error">
            {aviso}
          </span>
        ) : (
          <span className="hidden shrink-0 text-xs text-on-surface-variant @min-[720px]:inline">
            Recordá que podés descargar el archivo.
          </span>
        )}

        <button
          type="button"
          onClick={() => void descargar()}
          disabled={ocupado === 'descargar'}
          className="flex h-9 shrink-0 items-center justify-center gap-2 rounded-[7px] border border-outline-variant bg-surface px-4 text-[13px] font-semibold leading-5 text-on-surface shadow-xs outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-wait disabled:opacity-60"
        >
          {ocupado === 'descargar' ? (
            <LoaderCircle size={15} strokeWidth={2} className="animate-spin" />
          ) : (
            <Download size={15} strokeWidth={2} />
          )}
          Descargar archivo
        </button>
      </div>
    </div>
  )
}

function mensajeDe(problema: unknown): string {
  if (problema instanceof ErrorApi) return mensajeAmable(problema)
  if (problema instanceof Error) {
    if (problema.name === 'InvalidPDFException') return 'El archivo está dañado o no es un PDF.'
    if (problema.name === 'PasswordException') return 'El documento está protegido con contraseña.'
  }
  return 'No se pudo abrir el documento.'
}
