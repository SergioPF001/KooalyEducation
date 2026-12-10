import { useState } from 'react'
import { ArrowDown, ArrowUp, Megaphone, Pause, Pencil, Play, Plus, Trash2 } from 'lucide-react'
import {
  api,
  CarruselAnuncios,
  Esqueleto,
  EstadoCarga,
  EstadoVacio,
  mensajeAmable,
  useArchivoLocal,
  useConsulta,
  type AnuncioAdmin,
  type EstadoAnuncio,
  TITULO_PAGINA,
} from '@kooaly/api'
import AppShell from '../../components/layout/AppShell'
import EditorAnuncio from '../../components/anuncios/EditorAnuncio'
import { BOTON_ICONO_FANTASMA, BOTON_PRIMARIO } from '../../components/ui/boton'

/* ────────────────────────────────────────────────────────────
   Anuncios: la cartelera de los portales de alumnos, docentes y padres.

   Arriba, el carrusel tal como lo ve cada portal hoy; debajo,
   todos los anuncios con su estado —publicado, programado,
   vencido o pausado—, en el orden del carrusel. El editor se
   abre como una sección de la página, con su vista previa.
   ──────────────────────────────────────────────────────────── */

const ESTADO: Record<EstadoAnuncio, { rotulo: string; clase: string }> = {
  publicado: { rotulo: 'Publicado', clase: 'bg-success-container text-on-success-container' },
  programado: { rotulo: 'Programado', clase: 'bg-primary-container text-on-primary-container' },
  vencido: { rotulo: 'Vencido', clase: 'bg-surface-container text-on-surface-variant' },
  pausado: { rotulo: 'Pausado', clase: 'bg-warning-container text-on-warning-container' },
}

/** Cómo se dibuja: para reconocerlo en la lista sin abrirlo. */
const disenoDe = (a: AnuncioAdmin) =>
  a.diseno === 'imagen'
    ? a.textoBoton
      ? 'Solo imagen, con botón'
      : 'Solo imagen'
    : a.imagenArchivoId
      ? 'Tarjeta con imagen'
      : 'Tarjeta sin imagen'

const fechaCorta = (texto: string) =>
  new Date(`${texto}T12:00:00`).toLocaleDateString('es-PE', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

const vigencia = (a: AnuncioAdmin) =>
  a.hasta
    ? `${fechaCorta(a.desde)} – ${fechaCorta(a.hasta)}`
    : `Desde ${fechaCorta(a.desde)} · sin fecha de fin`

export default function AnunciosPage() {
  const { datos, cargando, error, recargar } = useConsulta(
    senal => api.anunciosCartelera(senal),
    [],
    { temas: ['contenido'] }
  )
  const anuncios = datos ?? []

  /* `null` cerrado; `'nuevo'` alta; un anuncio, su edición. */
  const [editor, setEditor] = useState<AnuncioAdmin | 'nuevo' | null>(null)
  const [ocupado, setOcupado] = useState<string | null>(null)
  const [aBorrar, setABorrar] = useState<string | null>(null)
  const [fallo, setFallo] = useState<string | null>(null)

  const escribir = async (id: string, accion: () => Promise<unknown>) => {
    setOcupado(id)
    setFallo(null)
    try {
      await accion()
      recargar()
    } catch (problema) {
      setFallo(mensajeAmable(problema))
    } finally {
      setOcupado(null)
    }
  }

  const alternarPausa = (a: AnuncioAdmin) =>
    void escribir(a.id, () =>
      api.editarAnuncioCartelera(a.id, {
        diseno: a.diseno,
        posicionImagen: a.posicionImagen,
        titulo: a.titulo,
        descripcion: a.descripcion,
        textoBoton: a.textoBoton,
        enlace: a.enlace,
        imagenArchivoId: a.imagenArchivoId,
        botonX: a.botonX,
        botonY: a.botonY,
        imagenX: a.imagenX,
        imagenY: a.imagenY,
        imagenTam: a.imagenTam,
        textoX: a.textoX,
        textoY: a.textoY,
        textoAncho: a.textoAncho,
        fondoColor: a.fondoColor,
        fondoIntensidad: a.fondoIntensidad,
        fondoAlcance: a.fondoAlcance,
        fondoSuavidad: a.fondoSuavidad,
        fondoX: a.fondoX,
        fondoY: a.fondoY,
        desde: a.desde,
        hasta: a.hasta,
        activo: !a.activo,
      })
    )

  const mover = (i: number, paso: -1 | 1) => {
    const ids = anuncios.map(a => a.id)
    const j = i + paso
    if (j < 0 || j >= ids.length) return
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
    void escribir('orden', () => api.ordenarAnunciosCartelera(ids))
  }

  const borrar = (a: AnuncioAdmin) => {
    if (aBorrar !== a.id) {
      setABorrar(a.id)
      return
    }
    setABorrar(null)
    void escribir(a.id, () => api.eliminarAnuncioCartelera(a.id))
  }

  /* Lo que ven hoy alumnos, docentes y padres: los publicados, en orden. */
  const enPortal = anuncios.filter(a => a.estado === 'publicado')

  return (
    <AppShell title="Comunicación / Anuncios">
      <div className="flex flex-col gap-6">
        {/* ── Encabezado ── */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="lg:max-w-xl">
            <h1 className={TITULO_PAGINA}>Anuncios</h1>
            <p className="mt-3 text-base font-medium leading-6 text-on-surface-variant">
              Carteles del colegio arriba del inicio de alumnos, docentes y padres: una tarjeta con
              imagen, mensaje y botón, o solo una imagen. Si hay varios vigentes, se muestran en
              carrusel.
            </p>
          </div>
          {editor === null && (
            <button type="button" onClick={() => setEditor('nuevo')} className={BOTON_PRIMARIO}>
              <Plus size={16} strokeWidth={2} />
              Nuevo anuncio
            </button>
          )}
        </div>

        <EstadoCarga cargando={false} error={error} recargar={recargar} que="los anuncios" />

        {editor !== null && (
          <EditorAnuncio
            key={editor === 'nuevo' ? 'nuevo' : editor.id}
            anuncio={editor === 'nuevo' ? null : editor}
            onCancelar={() => setEditor(null)}
            onListo={() => {
              setEditor(null)
              recargar()
            }}
          />
        )}

        {/* ── Así se ve hoy ── */}
        <section className="flex flex-col gap-3 rounded-2xl bg-surface p-5 shadow-sm">
          <div>
            <h2 className="text-[15px] font-bold text-on-surface">Así se ve hoy</h2>
            <p className="mt-1 text-[11px] leading-4 text-on-surface-variant">
              El carrusel del inicio de alumnos, docentes y padres, con los anuncios publicados en este
              momento.
            </p>
          </div>
          <div className="rounded-2xl bg-background p-4">
            {cargando && !datos ? (
              <Esqueleto className="h-[136px] w-full rounded-2xl" />
            ) : enPortal.length > 0 ? (
              <div className="xl:w-1/2">
                <CarruselAnuncios anuncios={enPortal} />
              </div>
            ) : (
              <p className="py-8 text-center text-[12px] font-medium text-on-surface-variant">
                Hoy los portales no muestran ningún anuncio.
              </p>
            )}
          </div>
        </section>

        {/* ── Todos los anuncios ── */}
        <section className="flex flex-col gap-3">
          <h2 className="text-[15px] font-bold text-on-surface">
            Todos los anuncios{anuncios.length > 0 ? ` · ${anuncios.length}` : ''}
          </h2>

          {fallo && (
            <p role="alert" className="text-[11px] font-medium text-error">
              {fallo}
            </p>
          )}

          {cargando && !datos ? (
            Array.from({ length: 3 }, (_, i) => (
              <Esqueleto key={i} className="h-[88px] w-full rounded-2xl" />
            ))
          ) : anuncios.length === 0 ? (
            <div className="rounded-2xl bg-surface py-6 shadow-sm">
              <EstadoVacio
                titulo="Todavía no hay anuncios"
                descripcion="Creá el primero: aparece arriba del inicio de los portales que elijas."
              />
            </div>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {anuncios.map((a, i) => (
                <FilaAnuncio
                  key={a.id}
                  anuncio={a}
                  ocupado={ocupado !== null}
                  primero={i === 0}
                  ultimo={i === anuncios.length - 1}
                  confirmando={aBorrar === a.id}
                  onSubir={() => mover(i, -1)}
                  onBajar={() => mover(i, 1)}
                  onEditar={() => {
                    setEditor(a)
                    window.scrollTo({ top: 0, behavior: 'smooth' })
                  }}
                  onPausa={() => alternarPausa(a)}
                  onBorrar={() => borrar(a)}
                  onDesistir={() => setABorrar(null)}
                />
              ))}
            </ul>
          )}
        </section>
      </div>
    </AppShell>
  )
}

function FilaAnuncio({
  anuncio: a,
  ocupado,
  primero,
  ultimo,
  confirmando,
  onSubir,
  onBajar,
  onEditar,
  onPausa,
  onBorrar,
  onDesistir,
}: {
  anuncio: AnuncioAdmin
  ocupado: boolean
  primero: boolean
  ultimo: boolean
  confirmando: boolean
  onSubir: () => void
  onBajar: () => void
  onEditar: () => void
  onPausa: () => void
  onBorrar: () => void
  onDesistir: () => void
}) {
  const imagen = useArchivoLocal(a.imagenArchivoId)
  const estado = ESTADO[a.estado]

  return (
    <li className="flex flex-wrap items-center gap-4 rounded-2xl bg-surface p-3 shadow-sm">
      <div className="flex h-16 w-[88px] shrink-0 items-center justify-center overflow-hidden rounded-xl bg-surface-container-low">
        {imagen ? (
          <img
            src={imagen}
            alt=""
            className={`h-full w-full object-cover ${a.diseno === 'imagen' ? '' : 'object-top'}`}
          />
        ) : (
          <Megaphone size={18} strokeWidth={2} className="text-on-surface-variant" />
        )}
      </div>

      <div className="min-w-[220px] flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate text-[13px] font-bold text-on-surface">{a.titulo}</p>
          <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold leading-4 ${estado.clase}`}>
            {estado.rotulo}
          </span>
        </div>
        {a.descripcion && (
          <p className="mt-0.5 truncate text-[11px] text-on-surface-variant">{a.descripcion}</p>
        )}
        <p className="mt-1 text-[11px] font-medium text-on-surface-variant">
          {vigencia(a)} · {disenoDe(a)}
        </p>
      </div>

      <div className="flex shrink-0 items-center">
        <button
          type="button"
          onClick={onSubir}
          disabled={primero || ocupado}
          aria-label={`Subir «${a.titulo}» en el carrusel`}
          title="Antes en el carrusel"
          className={BOTON_ICONO_FANTASMA}
        >
          <ArrowUp size={16} strokeWidth={2} />
        </button>
        <button
          type="button"
          onClick={onBajar}
          disabled={ultimo || ocupado}
          aria-label={`Bajar «${a.titulo}» en el carrusel`}
          title="Después en el carrusel"
          className={BOTON_ICONO_FANTASMA}
        >
          <ArrowDown size={16} strokeWidth={2} />
        </button>
        <button
          type="button"
          onClick={onPausa}
          disabled={ocupado}
          aria-label={a.activo ? `Pausar «${a.titulo}»` : `Reanudar «${a.titulo}»`}
          title={a.activo ? 'Pausar' : 'Reanudar'}
          className={BOTON_ICONO_FANTASMA}
        >
          {a.activo ? <Pause size={16} strokeWidth={2} /> : <Play size={16} strokeWidth={2} />}
        </button>
        <button
          type="button"
          onClick={onEditar}
          disabled={ocupado}
          aria-label={`Editar «${a.titulo}»`}
          title="Editar"
          className={BOTON_ICONO_FANTASMA}
        >
          <Pencil size={15} strokeWidth={2} />
        </button>
        {confirmando ? (
          <button
            type="button"
            onClick={onBorrar}
            onBlur={onDesistir}
            autoFocus
            className="h-9 rounded-[7px] px-2.5 text-[11px] font-semibold text-error outline-none transition-colors hover:bg-error-container focus-visible:ring-2 focus-visible:ring-primary"
          >
            ¿Retirar?
          </button>
        ) : (
          <button
            type="button"
            onClick={onBorrar}
            disabled={ocupado}
            aria-label={`Retirar «${a.titulo}»`}
            title="Retirar"
            className={`${BOTON_ICONO_FANTASMA} hover:text-error`}
          >
            <Trash2 size={15} strokeWidth={2} />
          </button>
        )}
      </div>
    </li>
  )
}
