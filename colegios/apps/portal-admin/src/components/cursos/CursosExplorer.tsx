import { Fragment, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  SlidersHorizontal,
  Search,
  Trash2,
  Plus,
  RotateCcw,
  CalendarDays,
  User,
} from 'lucide-react'
import { CuadriculaExploradorEsqueleto } from '../esqueletos/Explorador'
import { api, Esqueleto, EstadoCarga, MenuOpciones, mensajeAmable } from '@kooaly/api'
import { useCursosExplorador, useNiveles, type CursoPanel } from '../../datos'
import { AvatarPila, ControlesTarjeta, Paginacion, Pestana, ToolbarButton } from '../ui/explorador'
import { estiloFilas, useColumnas } from '../ui/explorador-utils'
import { BOTON_SECUNDARIO } from '../../components/ui/boton'

/**
 * Los dos estados en que puede estar un curso.
 *
 * No es un campo suyo: un curso está «en curso» porque alguna aula lo dicta.
 * Vive acá porque es el vocabulario del filtro de esta pantalla.
 */
const ESTADOS: CursoPanel['estado'][] = ['En curso', 'Por iniciar']

type Props = {
  /** Reparte las tarjetas en páginas y muestra el pie de paginación. */
  paginado?: boolean
  /** Filas por página; el ancho decide cuántas columnas entran en cada una. */
  filas?: number
}

/**
 * Explorador de cursos: una pestaña por sección del colegio, barra de acciones
 * y cuadrícula de tarjetas. Cada tarjeta abre la ficha del curso.
 */
export default function CursosExplorer({ paginado = false, filas = 3 }: Props) {
  const navigate = useNavigate()
  /** Catálogo con los ajustes que se hayan guardado desde la ficha del curso. */
  const { cursos, cargando, error, recargar } = useCursosExplorador()
  /* Las pestañas son los grados del colegio, en el orden del plan: salen del
     catálogo del servidor y no de una lista escrita en el portal, que traía
     grados que este colegio no tiene. */
  const { niveles } = useNiveles()
  const grados = niveles.flatMap(n => n.grados.map(g => ({ grado: g.nombre, nivel: n.nombre })))

  const lista = cursos
  const [eliminando, setEliminando] = useState(false)
  const [fallo, setFallo] = useState<string | null>(null)
  /*
   * El grado activo arranca en el primero que tenga cursos, no en el primero
   * del catálogo: un colegio sin inicial abría la pantalla vacía con los
   * cursos dos pestañas más allá.
   */
  const [elegido, setElegido] = useState<string | null>(null)
  const conCursos = grados.filter(s => lista.some(c => c.grado === s.grado))
  const tab = elegido ?? conCursos[0]?.grado ?? grados[0]?.grado ?? ''
  const setTab = setElegido
  const [estado, setEstado] = useState('')
  const [busqueda, setBusqueda] = useState('')
  const [buscando, setBuscando] = useState(false)
  const [pagina, setPagina] = useState(1)
  const [sel, setSel] = useState<Set<string>>(() => new Set())
  const [favoritos, setFavoritos] = useState<Set<string>>(() => new Set())
  const { refGrid, columnas } = useColumnas()

  const filtrados = lista.filter(
    c =>
      c.grado === tab &&
      (estado === '' || c.estado === estado) &&
      (busqueda === '' ||
        `${c.nombre} ${c.codigo} ${c.docente}`.toLowerCase().includes(busqueda.toLowerCase()))
  )

  // Tamaño y página se derivan en cada render: así ningún filtro —ni un cambio
  // de ancho— deja fuera de rango, y las filas siempre se llenan por completo.
  const tamano = columnas > 0 ? columnas * filas : filtrados.length
  const totalPaginas = paginado ? Math.max(1, Math.ceil(filtrados.length / Math.max(1, tamano))) : 1
  const paginaActual = Math.min(pagina, totalPaginas)
  const visibles = paginado
    ? filtrados.slice((paginaActual - 1) * tamano, paginaActual * tamano)
    : filtrados

  const alternar = (set: Set<string>, codigo: string) => {
    const next = new Set(set)
    if (!next.delete(codigo)) next.add(codigo)
    return next
  }

  /**
   * Elimina cursos del plan de estudios en el servidor.
   *
   * El servidor solo borra un curso que no se dicta en ningún aula —sus
   * clases, notas y horario dependen de la asignación— y dice en cuáles se
   * dicta si se niega. Sus competencias y criterios se van con él.
   */
  const eliminar = async (codigos: string[]) => {
    if (codigos.length === 0 || eliminando) return
    const elegidos = codigos
      .map(codigo => lista.find(c => c.codigo === codigo))
      .filter((c): c is CursoPanel => Boolean(c))
    const [unico] = elegidos
    const pregunta =
      elegidos.length === 1 && unico
        ? `¿Eliminar el curso ${unico.nombre}?`
        : `¿Eliminar estos ${elegidos.length} cursos?`
    if (
      !window.confirm(
        `${pregunta}\n\nSe eliminan también sus competencias y criterios. Solo se puede eliminar un curso que no esté asignado a ningún aula.`
      )
    )
      return

    setEliminando(true)
    setFallo(null)
    try {
      for (const curso of elegidos) {
        await api.eliminarCurso(curso.id)
        setSel(prev => {
          const next = new Set(prev)
          next.delete(curso.codigo)
          return next
        })
      }
    } catch (problema) {
      setFallo(mensajeAmable(problema))
    } finally {
      setEliminando(false)
      recargar()
    }
  }

  const seleccionados = [...sel].filter(codigo => lista.some(c => c.codigo === codigo))

  /** Primera carga: la cuadrícula está vacía y no hay nada que conservar. */
  const primeraCarga = cargando && cursos.length === 0

  /** Vuelve a la lista completa: sin filtros, sin búsqueda, sin selección. */
  const restaurar = () => {
    setElegido(null)
    setEstado('')
    setBusqueda('')
    setBuscando(false)
    setSel(new Set())
    setPagina(1)
  }

  return (
    /* `flex-1` solo surte efecto si el padre es una columna flexible: así la
       página de Cursos lo estira a pantalla completa y cualquier otro uso lo
       deja a su alto natural. */
    <div className="flex flex-1 flex-col">
      {/* En la primera carga avisa la cuadrícula en gris; acá quedan las
          recargas y los errores. */}
      <EstadoCarga cargando={cargando && !primeraCarga} error={error} que="los cursos" />
      {fallo && (
        <p role="alert" className="pb-3 text-xs font-medium leading-5 text-error">
          {fallo}
        </p>
      )}
      <div className="flex flex-1 flex-col overflow-hidden rounded-[18px] bg-surface">
        {/* Pestañas: una sección por pestaña */}
        <div className="flex shrink-0 items-center gap-1 overflow-x-auto px-[18px] pt-2">
          {grados.map((seccion, i) => (
            <Fragment key={seccion.grado}>
              {/* Separador entre Inicial, Primaria y Secundaria */}
              {i > 0 && seccion.nivel !== grados[i - 1].nivel && (
                <span aria-hidden className="mx-1 h-4 w-px shrink-0 bg-outline-variant" />
              )}
              <Pestana
                activa={tab === seccion.grado}
                onClick={() => {
                  setTab(seccion.grado)
                  setPagina(1)
                }}
              >
                {seccion.grado}
              </Pestana>
            </Fragment>
          ))}
        </div>

        {/* Barra de acciones — botones al centro del componente, conteo a la derecha */}
        <div className="grid shrink-0 items-center gap-2.5 border-y border-outline-variant bg-surface-container-low px-[18px] py-2 sm:grid-cols-[1fr_auto_1fr]">
          <div className="flex flex-wrap items-center justify-center gap-2.5 sm:col-start-2">
            {/* Filtro por estado  — menú propio, no el `select` del navegador */}
            <MenuOpciones
              etiqueta="Filtrar por estado"
              rotulo="Filtros"
              icono={SlidersHorizontal}
              valor={estado}
              opciones={[
                { valor: '', etiqueta: 'Todos' },
                ...ESTADOS.map(v => ({ valor: v, etiqueta: v })),
              ]}
              onCambio={v => {
                setEstado(v)
                setPagina(1)
              }}
            />

            {/* Búsqueda: se despliega al pulsar */}
            {buscando ? (
              <div className="relative">
                <Search
                  size={14}
                  strokeWidth={1.75}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant"
                />
                <input
                  autoFocus
                  value={busqueda}
                  onChange={e => {
                    setBusqueda(e.target.value)
                    setPagina(1)
                  }}
                  onBlur={() => {
                    if (busqueda === '') setBuscando(false)
                  }}
                  placeholder="Buscar curso o docente"
                  className="h-[34px] w-[190px] rounded-[7px] border border-outline-variant bg-surface pl-8 pr-3 text-xs text-on-surface outline-none transition-colors placeholder:text-on-surface-variant focus:border-primary"
                />
              </div>
            ) : (
              <ToolbarButton icono={Search} onClick={() => setBuscando(true)}>
                Buscar
              </ToolbarButton>
            )}

            <ToolbarButton icono={Plus} onClick={() => navigate('/cursos/nueva')}>
              Nuevo curso
            </ToolbarButton>

            <ToolbarButton
              icono={Trash2}
              peligro
              disabled={seleccionados.length === 0 || eliminando}
              onClick={() => void eliminar(seleccionados)}
            >
              {eliminando ? 'Eliminando…' : 'Eliminar'}
            </ToolbarButton>
          </div>

          {/* Contando sobre una lista que aún no llegó, el recuento dice «0
              cursos», que se lee como un plan de estudios vacío. */}
          {primeraCarga ? (
            <Esqueleto className="h-3 w-14 sm:col-start-3 sm:justify-self-end" />
          ) : (
            <p className="text-[11px] font-medium text-on-surface-variant sm:col-start-3 sm:justify-self-end">
              {seleccionados.length > 0
                ? `${seleccionados.length} seleccionado${seleccionados.length > 1 ? 's' : ''}`
                : `${filtrados.length} curso${filtrados.length === 1 ? '' : 's'}`}
            </p>
          )}
        </div>

        {/* Cuadrícula: las filas reparten el alto disponible del panel.
            Sin tarjetas y cargando es «están llegando»; sin tarjetas con la
            lista ya leída es «no hay ninguna que coincida», y entonces toca
            el cartel con el botón de restaurar. */}
        {primeraCarga ? (
          <CuadriculaExploradorEsqueleto que="los cursos" />
        ) : visibles.length > 0 ? (
          <div
            ref={refGrid}
            style={estiloFilas(filas, 184)}
            className="grid min-h-0 flex-1 content-start gap-4 overflow-y-auto p-[18px] [grid-template-columns:repeat(auto-fill,minmax(196px,1fr))]"
          >
            {visibles.map(curso => (
              <CursoCard
                key={curso.codigo}
                curso={curso}
                elegido={sel.has(curso.codigo)}
                favorito={favoritos.has(curso.codigo)}
                onElegir={() => setSel(prev => alternar(prev, curso.codigo))}
                onFavorito={() => setFavoritos(prev => alternar(prev, curso.codigo))}
                onEliminar={() => void eliminar([curso.codigo])}
                onVer={() => navigate(`/cursos/${curso.codigo}`)}
              />
            ))}
          </div>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-[18px] py-14 text-center">
            <p className="text-[13px] font-medium text-on-surface">No hay cursos que coincidan</p>
            <p className="text-xs text-on-surface-variant">
              Ajusta los filtros o quítalos para ver la lista completa.
            </p>
            <button type="button" onClick={restaurar} className={`${BOTON_SECUNDARIO} mt-1`}>
              <RotateCcw size={14} strokeWidth={1.75} />
              Quitar filtros
            </button>
          </div>
        )}
      </div>

      {/* Paginación: solo cuando los cursos no entran en una sola página */}
      {paginado && totalPaginas > 1 && (
        <Paginacion pagina={paginaActual} total={totalPaginas} onCambio={setPagina} />
      )}
    </div>
  )
}

/**
 * Tarjeta de curso: controles arriba y, debajo, nombre, horario, alumnos
 * matriculados y docente a cargo.
 */
function CursoCard({
  curso,
  elegido,
  favorito,
  onElegir,
  onFavorito,
  onEliminar,
  onVer,
}: {
  curso: CursoPanel
  elegido: boolean
  favorito: boolean
  onElegir: () => void
  onFavorito: () => void
  onEliminar: () => void
  onVer: () => void
}) {
  /* El conteo viene con el curso: pedir la nómina por cada tarjeta serían
     tantas peticiones como cursos. */

  return (
    <article
      className={`tarjeta-realce group relative flex flex-col rounded-xl p-3 bg-surface shadow-sm dark:bg-surface-container-low dark:shadow-none ${
        elegido ? 'outline-2 outline-offset-0 outline-primary' : ''
      }`}
    >
      <ControlesTarjeta
        etiqueta={curso.nombre}
        elegido={elegido}
        favorito={favorito}
        onElegir={onElegir}
        onFavorito={onFavorito}
        onVer={onVer}
        onEliminar={onEliminar}
        verTexto="Ver curso"
      />

      <button
        type="button"
        onClick={onVer}
        aria-label={`Ver ${curso.nombre}`}
        className="flex min-h-0 flex-1 flex-col items-start text-left outline-none"
      >
        <span
          className="line-clamp-2 w-full text-[13px] font-bold leading-[18px] text-on-surface"
          title={curso.nombre}
        >
          {curso.nombre}
        </span>

        {/* Horario semanal */}
        <span className="mt-2 flex w-full items-center gap-1.5 text-[11px] font-semibold text-on-surface-variant">
          <CalendarDays size={14} strokeWidth={1.75} className="shrink-0" />
          <span className="truncate">
            {curso.dias.length > 0 ? curso.dias.join(' | ') : 'Horario por definir'}
          </span>
        </span>

        {/* Alumnos matriculados */}
        <span className="mt-auto flex w-full items-center pt-3">
          <AvatarPila nombres={[]} restantes={curso.alumnos} />
        </span>

        {/* Docente a cargo */}
        <span className="mt-2 flex w-full items-center gap-1.5 text-[11px] font-medium text-on-surface">
          <User size={14} strokeWidth={1.75} className="shrink-0 text-on-surface-variant" />
          <span className="truncate">{curso.docente}</span>
        </span>
      </button>
    </article>
  )
}
