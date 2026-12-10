import { useState } from 'react'
import { DoorOpen, Hash, Layers, RotateCcw, UserRound } from 'lucide-react'
import { ErrorApi, Esqueleto, EstadoCarga, mensajeAmable, useRefrescoVisible } from '@kooaly/api'
import {
  useAccionesCursos,
  useAreas,
  useAsignacionesDeCurso,
  useDocentes,
  type CursoPanel,
  type SeccionDeCurso,
} from '../../datos'
import SelectMenu from '../ui/SelectMenu'
import { Campo, Seccion, control } from '../academico/ficha'
import { BOTON_PRIMARIO, BOTON_SECUNDARIO } from '../ui/boton'

/* ────────────────────────────────────────────────────────────
   Configuración del curso.

   Se edita lo que se decide acá: el nombre, el área y quién lo
   dicta en cada aula. El código y las aulas se muestran pero no
   se tocan: el código es la llave con la que se lo encuentra —en
   la dirección de esta misma pantalla, en los reportes— y el aula
   se decide al asignar el curso, desde la configuración del aula.

   ── El docente es por aula ──────────────────────────────────

   Un curso del plan se dicta en una o varias aulas, y cada una
   puede tenerlo con un docente distinto. Por eso no hay un único
   «docente del curso» sino una fila por aula. Cambiarlo mueve la
   asignación entera —actividades, entregas y notas incluidas— al
   docente nuevo, y el canal en vivo hace que el curso desaparezca
   del portal del anterior y aparezca en el del nuevo.
   ──────────────────────────────────────────────────────────── */

/** Lo que el administrativo tocó y todavía no guardó. */
interface Borrador {
  nombre?: string
  areaId?: string
  /** Docente elegido por asignación. */
  docentes: Record<string, string>
}

const VACIO: Borrador = { docentes: {} }

export default function AjustesCurso({
  curso,
  onGuardado,
}: {
  curso: CursoPanel
  /** Avisa a la página para releer lo que muestra en su encabezado. */
  onGuardado: () => void
}) {
  const { areas, cargando: cargandoAreas, error: errorAreas, recargar: recargarAreas } = useAreas()
  const { docentes, cargando: cargandoDocentes } = useDocentes()
  const secciones = useAsignacionesDeCurso(curso.id)
  const { editar, reasignarDocente } = useAccionesCursos()

  /*
   * Solo lo tocado va al borrador; lo demás se lee del servidor en cada
   * render. Así, si otra persona renombra el curso mientras esta ficha está
   * abierta, el nombre nuevo aparece solo —salvo que acá también se lo esté
   * editando, y entonces manda lo que se está escribiendo—.
   */
  const [borrador, setBorrador] = useState<Borrador>(VACIO)
  const [guardando, setGuardando] = useState(false)
  const [fallo, setFallo] = useState<string | null>(null)

  const nombre = borrador.nombre ?? curso.nombre
  const areaId = borrador.areaId ?? curso.areaId
  const docenteDe = (s: SeccionDeCurso) => borrador.docentes[s.id] ?? s.docenteId

  const nombreCambiado = nombre.trim() !== '' && nombre.trim() !== curso.nombre
  const areaCambiada = areaId !== curso.areaId
  const reasignaciones = secciones.secciones.filter(s => docenteDe(s) !== s.docenteId)
  const cambiado = nombreCambiado || areaCambiada || reasignaciones.length > 0

  const guardar = async () => {
    setGuardando(true)
    setFallo(null)
    try {
      if (nombreCambiado || areaCambiada) {
        await editar(curso.id, {
          ...(nombreCambiado ? { nombre: nombre.trim() } : {}),
          ...(areaCambiada ? { areaId } : {}),
        })
      }
      /* Una por una y no todas a la vez: si el docente nuevo tiene clase a
         esa hora en otra aula, esa reasignación falla sola y el mensaje dice
         cuál fue, sin arrastrar a las demás. */
      for (const s of reasignaciones) {
        try {
          await reasignarDocente(s.id, docenteDe(s))
        } catch (problema) {
          throw new Error(
            `${s.aula}: ${problema instanceof ErrorApi ? mensajeAmable(problema) : 'no se pudo cambiar el docente.'}`
          )
        }
      }
      setBorrador(VACIO)
      secciones.recargar()
      onGuardado()
    } catch (problema) {
      setFallo(
        problema instanceof ErrorApi
          ? mensajeAmable(problema)
          : problema instanceof Error
            ? problema.message
            : 'No se pudo guardar.'
      )
      /* Lo que sí se guardó antes del fallo ya está en el servidor: se relee
         para que la ficha no muestre como pendiente algo que ya no lo está. */
      secciones.recargar()
      onGuardado()
    } finally {
      setGuardando(false)
    }
  }

  /* Un cambio de docente hecho desde otra sesión relee las aulas. El gris va
     solo sobre esa lista, y no mientras se está guardando desde acá. */
  const releyendoSecciones = useRefrescoVisible(secciones.refrescando && !guardando)

  const opcionesDocente = docentes.map(d => ({ valor: d.perfilId, etiqueta: d.nombre }))

  return (
    <>
      {/* Encabezado: resumen de la sección y acciones de la ficha */}
      <div className="flex shrink-0 flex-wrap items-center gap-3 pb-3 pt-[18px]">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
          <h2 className="text-[13px] font-semibold text-on-surface">Configuración</h2>
          <span className="text-[11px] font-medium text-on-surface-variant">
            Ajustes generales del curso
          </span>
          {cambiado && (
            <span className="flex h-[22px] items-center rounded-full bg-warning-container px-2.5 text-[10px] font-semibold text-warning">
              Sin guardar
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setBorrador(VACIO)
              setFallo(null)
            }}
            disabled={!cambiado || guardando}
            className={BOTON_SECUNDARIO}
          >
            <RotateCcw size={13} strokeWidth={1.75} />
            Descartar
          </button>

          <button
            type="button"
            onClick={() => void guardar()}
            disabled={!cambiado || guardando}
            className={BOTON_PRIMARIO}
          >
            {guardando ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </div>

      {fallo && (
        <p
          role="alert"
          className="mb-3 rounded-[7px] bg-error-container px-3 py-2 text-xs font-medium text-error"
        >
          {fallo}
        </p>
      )}
      {errorAreas && (
        <EstadoCarga cargando={false} error={errorAreas} recargar={recargarAreas} que="las áreas" />
      )}

      <div className="min-h-0 flex-1 overflow-y-auto rounded-[14px] border border-outline-variant">
        <div className="grid gap-5 p-[18px] lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)] lg:gap-0">
          {/* ── Identidad: nombre, código y área ───────────────── */}
          <div className="lg:pr-5">
            <Seccion titulo="Identidad">
              <Campo rotulo="Nombre del curso">
                <input
                  value={nombre}
                  onChange={e => setBorrador(b => ({ ...b, nombre: e.target.value }))}
                  placeholder={curso.nombre}
                  disabled={guardando}
                  className={`${control} placeholder:text-on-surface-variant`}
                />
              </Campo>

              {/* De solo lectura: es la llave con la que se encuentra al curso. */}
              <Campo rotulo="Código">
                <p className={`${control} flex items-center gap-2 text-on-surface-variant`}>
                  <Hash size={13} strokeWidth={1.75} className="shrink-0" />
                  <span className="tabular-nums">{curso.codigo}</span>
                </p>
              </Campo>
            </Seccion>

            <Seccion titulo="Área" ultima>
              {cargandoAreas && areas.length === 0 ? (
                <Esqueleto className="h-9 w-full rounded-[7px]" />
              ) : (
                <SelectMenu
                  compacto
                  icono={Layers}
                  etiqueta="Área temática del curso"
                  valor={areaId}
                  onCambio={valor => setBorrador(b => ({ ...b, areaId: valor }))}
                  opciones={areas.map(a => ({ valor: a.id, etiqueta: a.nombre }))}
                />
              )}
              <p className="mt-2 text-[10px] font-medium leading-[15px] text-on-surface-variant">
                El área agrupa al curso con los de su misma familia en los listados y en la boleta.
              </p>
            </Seccion>
          </div>

          {/* ── Aulas y docentes ───────────────────────────────── */}
          <div className="lg:border-l lg:border-outline-variant lg:pl-5">
            <Seccion titulo="Aulas y docentes" ultima>
              {(secciones.cargando && secciones.secciones.length === 0) || releyendoSecciones ? (
                <FilasEsqueleto />
              ) : secciones.secciones.length === 0 ? (
                <p className="rounded-[10px] border border-dashed border-outline-variant px-4 py-6 text-center text-[11px] font-medium text-on-surface-variant">
                  Todavía no se dicta en ninguna aula. Se asigna desde la configuración del aula.
                </p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {secciones.secciones.map(s => {
                    const elegido = docenteDe(s)
                    return (
                      <li
                        key={s.id}
                        className="grid items-center gap-3 sm:grid-cols-[minmax(0,180px)_minmax(0,1fr)]"
                      >
                        {/* El aula, de solo lectura: se decide al asignar. */}
                        <p className={`${control} flex items-center gap-2 text-on-surface-variant`}>
                          <DoorOpen size={13} strokeWidth={1.75} className="shrink-0" />
                          <span className="min-w-0 truncate">{s.aula}</span>
                        </p>

                        <div className="flex min-w-0 items-center gap-2">
                          <div className="min-w-0 flex-1">
                            {cargandoDocentes && docentes.length === 0 ? (
                              <Esqueleto className="h-9 w-full rounded-[7px]" />
                            ) : (
                              <SelectMenu
                                compacto
                                icono={UserRound}
                                etiqueta={`Docente en ${s.aula}`}
                                valor={elegido}
                                onCambio={valor =>
                                  setBorrador(b => ({
                                    ...b,
                                    docentes: { ...b.docentes, [s.id]: valor },
                                  }))
                                }
                                opciones={opcionesDocente}
                              />
                            )}
                          </div>
                          {elegido !== s.docenteId && (
                            <span className="shrink-0 text-[10px] font-semibold text-warning">
                              antes: {s.docente}
                            </span>
                          )}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}

              <p className="mt-3 text-[10px] font-medium leading-[15px] text-on-surface-variant">
                Cambiar el docente le pasa el curso de esa aula con todo lo publicado y calificado:
                deja de verlo quien lo tenía y lo recibe el nuevo, en el momento.
              </p>
            </Seccion>
          </div>
        </div>
      </div>
    </>
  )
}

function FilasEsqueleto() {
  return (
    <div role="status" aria-busy className="flex flex-col gap-2">
      <span className="sr-only">Cargando las aulas del curso…</span>
      {Array.from({ length: 2 }, (_, i) => (
        <div key={i} className="grid gap-3 sm:grid-cols-[minmax(0,180px)_minmax(0,1fr)]">
          <Esqueleto className="h-9 w-full rounded-[7px]" />
          <Esqueleto className="h-9 w-full rounded-[7px]" />
        </div>
      ))}
    </div>
  )
}
