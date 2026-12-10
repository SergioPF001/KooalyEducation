import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  SlidersHorizontal,
  Search,
  Trash2,
  Plus,
  RotateCcw,
  UserStar,
} from 'lucide-react'
import type { Nivel } from '../../data/aulas'
import type { AulaPanel as Aula } from '../../datos'
import { useAulasPanel } from '../../datos'
import { CuadriculaExploradorEsqueleto } from '../esqueletos/Explorador'
import { api, Esqueleto, EstadoCarga, MenuOpciones, mensajeAmable } from '@kooaly/api'
import { AvatarPila, ControlesTarjeta, Paginacion, Pestana, ToolbarButton } from '../ui/explorador'
import { estiloFilas, useColumnas } from '../ui/explorador-utils'
import { BOTON_SECUNDARIO } from '../../components/ui/boton'

/** Cursos que se muestran como píldora antes de los puntos suspensivos. */
const CURSOS_VISIBLES = 2

const niveles: Nivel[] = ['Inicial', 'Primaria', 'Secundaria']
const turnos = ['Mañana', 'Tarde']

type Props = {
  paginado?: boolean
  filas?: number
}

/**
 * Explorador de aulas: una pestaña por nivel, barra de acciones y cuadrícula
 * de tarjetas. Cada tarjeta abre el detalle del aula.
 */
export default function AulasExplorer({ paginado = false, filas = 3 }: Props) {
  const navigate = useNavigate()
  // Se lee con los ajustes ya aplicados: lo guardado en Configuración se ve acá.
  const { aulas, cargando, error, recargar } = useAulasPanel()

  const lista = aulas
  const [eliminando, setEliminando] = useState(false)
  const [fallo, setFallo] = useState<string | null>(null)
  /*
   * La pestaña activa arranca en el primer nivel que tenga aulas, no en
   * «Inicial» sin más: un colegio que solo da primaria y secundaria abría la
   * pantalla en una pestaña vacía, con el mensaje de «no hay aulas» encima de
   * una lista que sí existía dos pestañas más allá.
   */
  const [elegida, setElegida] = useState<Nivel | null>(null)
  const conAulas = niveles.filter(n => aulas.some(a => a.nivel === n))
  const tab = elegida ?? conAulas[0] ?? niveles[0]
  const setTab = setElegida
  const [turno, setTurno] = useState('')
  const [busqueda, setBusqueda] = useState('')
  const [buscando, setBuscando] = useState(false)
  const [pagina, setPagina] = useState(1)
  const [sel, setSel] = useState<Set<string>>(() => new Set())
  const [favoritos, setFavoritos] = useState<Set<string>>(() => new Set())
  const { refGrid, columnas } = useColumnas()

  const filtradas = lista.filter(
    a =>
      a.nivel === tab &&
      (turno === '' || a.turno === turno) &&
      (busqueda === '' ||
        `${a.nombre} ${a.tutor} ${a.cursos.join(' ')}`
          .toLowerCase()
          .includes(busqueda.toLowerCase()))
  )

  const tamano = columnas > 0 ? columnas * filas : filtradas.length
  const totalPaginas = paginado ? Math.max(1, Math.ceil(filtradas.length / Math.max(1, tamano))) : 1
  const paginaActual = Math.min(pagina, totalPaginas)
  const visibles = paginado
    ? filtradas.slice((paginaActual - 1) * tamano, paginaActual * tamano)
    : filtradas

  const alternar = (set: Set<string>, id: string) => {
    const next = new Set(set)
    if (!next.delete(id)) next.add(id)
    return next
  }

  /**
   * Elimina aulas en el servidor.
   *
   * El servidor solo borra un aula sin alumnos —con alumnos dentro los
   * dejaría sin aula a mitad de año— y se lleva con ella sus cursos asignados
   * y su horario. Si se niega, su motivo se muestra tal cual.
   */
  const eliminar = async (ids: string[]) => {
    if (ids.length === 0 || eliminando) return
    const unica = ids.length === 1 ? lista.find(a => a.id === ids[0]) : undefined
    const pregunta = unica
      ? `¿Eliminar el aula ${unica.nombre}?`
      : `¿Eliminar estas ${ids.length} aulas?`
    if (
      !window.confirm(
        `${pregunta}\n\nSe eliminan también sus cursos asignados y su horario. Solo se puede eliminar un aula sin alumnos matriculados.`
      )
    )
      return

    setEliminando(true)
    setFallo(null)
    try {
      for (const id of ids) {
        await api.eliminarAula(id)
        setSel(prev => {
          const next = new Set(prev)
          next.delete(id)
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

  const seleccionadas = [...sel].filter(id => lista.some(a => a.id === id))

  /** Primera carga: la cuadrícula está vacía y no hay nada que conservar. */
  const primeraCarga = cargando && aulas.length === 0

  /** Vuelve a la lista completa: sin filtros, sin búsqueda, sin selección. */
  const restaurar = () => {
    setElegida(null)
    setTurno('')
    setBusqueda('')
    setBuscando(false)
    setSel(new Set())
    setPagina(1)
  }

  return (
    <div className="flex flex-1 flex-col">
      {/* En la primera carga avisa la cuadrícula en gris; acá quedan las
          recargas y los errores. */}
      <EstadoCarga
        cargando={cargando && !primeraCarga}
        error={error}
        recargar={recargar}
        que="las aulas"
      />

      {fallo && (
        <p role="alert" className="pb-3 text-xs font-medium leading-5 text-error">
          {fallo}
        </p>
      )}

      <div className="flex flex-1 flex-col overflow-hidden rounded-[18px] bg-surface">
        {/* Pestañas: un nivel por pestaña */}
        <div className="flex shrink-0 items-center gap-1 overflow-x-auto px-[18px] pt-2">
          {niveles.map(nivel => (
            <Pestana
              key={nivel}
              activa={tab === nivel}
              onClick={() => {
                setTab(nivel)
                setPagina(1)
              }}
            >
              {nivel}
            </Pestana>
          ))}
        </div>

        {/* Barra de acciones — botones al centro del componente, conteo a la derecha */}
        <div className="grid shrink-0 items-center gap-2.5 border-y border-outline-variant bg-surface-container-low px-[18px] py-2 sm:grid-cols-[1fr_auto_1fr]">
          <div className="flex flex-wrap items-center justify-center gap-2.5 sm:col-start-2">
            {/* Filtro por turno  — menú propio, no el `select` del navegador */}
            <MenuOpciones
              etiqueta="Filtrar por turno"
              rotulo="Filtros"
              icono={SlidersHorizontal}
              valor={turno}
              opciones={[
                { valor: '', etiqueta: 'Todos' },
                ...turnos.map(v => ({ valor: v, etiqueta: v })),
              ]}
              onCambio={v => {
                setTurno(v)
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
                  placeholder="Buscar aula o tutor"
                  className="h-[34px] w-[190px] rounded-[7px] border border-outline-variant bg-surface pl-8 pr-3 text-xs text-on-surface outline-none transition-colors placeholder:text-on-surface-variant focus:border-primary"
                />
              </div>
            ) : (
              <ToolbarButton icono={Search} onClick={() => setBuscando(true)}>
                Buscar
              </ToolbarButton>
            )}

            <ToolbarButton icono={Plus} onClick={() => navigate('/aulas/nueva')}>
              Nueva aula
            </ToolbarButton>

            <ToolbarButton
              icono={Trash2}
              peligro
              disabled={seleccionadas.length === 0 || eliminando}
              onClick={() => void eliminar(seleccionadas)}
            >
              {eliminando ? 'Eliminando…' : 'Eliminar'}
            </ToolbarButton>
          </div>

          {/* Contando sobre una lista que aún no llegó, el recuento dice «0
              aulas», que se lee como un año lectivo sin salones. */}
          {primeraCarga ? (
            <Esqueleto className="h-3 w-14 sm:col-start-3 sm:justify-self-end" />
          ) : (
            <p className="text-[11px] font-medium text-on-surface-variant sm:col-start-3 sm:justify-self-end">
              {seleccionadas.length > 0
                ? `${seleccionadas.length} seleccionada${seleccionadas.length > 1 ? 's' : ''}`
                : `${filtradas.length} aula${filtradas.length === 1 ? '' : 's'}`}
            </p>
          )}
        </div>

        {/* Cuadrícula: las filas reparten el alto disponible del panel.
            Sin tarjetas y cargando es «están llegando»; sin tarjetas con la
            lista ya leída es «no hay ninguna que coincida», y entonces toca
            el cartel con el botón de restaurar. */}
        {primeraCarga ? (
          <CuadriculaExploradorEsqueleto que="las aulas" />
        ) : visibles.length > 0 ? (
          <div
            ref={refGrid}
            style={estiloFilas(filas, 184)}
            className="grid min-h-0 flex-1 content-start gap-4 overflow-y-auto p-[18px] [grid-template-columns:repeat(auto-fill,minmax(196px,1fr))]"
          >
            {visibles.map(aula => (
              <AulaTarjeta
                key={aula.id}
                aula={aula}
                elegida={sel.has(aula.id)}
                favorita={favoritos.has(aula.id)}
                onElegir={() => setSel(prev => alternar(prev, aula.id))}
                onFavorito={() => setFavoritos(prev => alternar(prev, aula.id))}
                onEliminar={() => void eliminar([aula.id])}
                onVer={() => navigate(`/aulas/${aula.id}`)}
              />
            ))}
          </div>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-[18px] py-14 text-center">
            <p className="text-[13px] font-medium text-on-surface">No hay aulas que coincidan</p>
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

      {paginado && totalPaginas > 1 && (
        <Paginacion pagina={paginaActual} total={totalPaginas} onCambio={setPagina} />
      )}
    </div>
  )
}

/**
 * Tarjeta de aula: controles arriba y, debajo, nombre, algunos de sus cursos
 * como píldoras, los alumnos matriculados y el tutor a cargo.
 */
function AulaTarjeta({
  aula,
  elegida,
  favorita,
  onElegir,
  onFavorito,
  onEliminar,
  onVer,
}: {
  aula: Aula
  elegida: boolean
  favorita: boolean
  onElegir: () => void
  onFavorito: () => void
  onEliminar: () => void
  onVer: () => void
}) {
  /* El conteo viene con el aula: pedir la nómina completa por cada tarjeta
     para enseñar un número serían tantas peticiones como aulas haya. */
  return (
    <article
      className={`tarjeta-realce group relative flex flex-col rounded-xl p-3 bg-surface shadow-sm dark:bg-surface-container-low dark:shadow-none ${
        elegida ? 'outline-2 outline-offset-0 outline-primary' : ''
      }`}
    >
      <ControlesTarjeta
        etiqueta={aula.nombre}
        elegido={elegida}
        favorito={favorita}
        onElegir={onElegir}
        onFavorito={onFavorito}
        onVer={onVer}
        onEliminar={onEliminar}
        verTexto="Ver aula"
      />

      <button
        type="button"
        onClick={onVer}
        aria-label={`Ver ${aula.nombre}`}
        className="flex min-h-0 flex-1 flex-col items-start text-left outline-none"
      >
        <span
          className="line-clamp-2 w-full text-[13px] font-bold leading-[18px] text-on-surface"
          title={aula.nombre}
        >
          {aula.nombre}
        </span>

        {/* Algunos de sus cursos; el resto queda en los puntos suspensivos */}
        <span
          className="mt-2 flex w-full items-center gap-1 overflow-hidden"
          title={aula.cursos.join(', ')}
        >
          {aula.cursos.slice(0, CURSOS_VISIBLES).map(curso => (
            <span
              key={curso}
              className="max-w-[92px] shrink-0 truncate rounded-full bg-surface-container px-2 py-0.5 text-[10px] font-medium text-on-surface-variant"
            >
              {curso}
            </span>
          ))}
          {aula.cursos.length > CURSOS_VISIBLES && (
            <span className="shrink-0 rounded-full bg-surface-container px-2 py-0.5 text-[10px] font-medium text-on-surface-variant">
              …
            </span>
          )}
        </span>

        {/* Alumnos del aula */}
        <span className="mt-auto flex w-full items-center pt-3">
          <AvatarPila
            /* Sin nombres: la pila queda como discos con la cuenta, que es
               la información que la tarjeta necesita dar. */
            nombres={[]}
            restantes={aula.alumnos}
          />
        </span>

        {/* Tutor a cargo */}
        <span className="mt-2 flex w-full items-center gap-1.5 text-[11px] font-medium text-on-surface">
          <UserStar size={14} strokeWidth={1.75} className="shrink-0 text-on-surface-variant" />
          <span className="truncate">{aula.tutor}</span>
        </span>
      </button>
    </article>
  )
}
