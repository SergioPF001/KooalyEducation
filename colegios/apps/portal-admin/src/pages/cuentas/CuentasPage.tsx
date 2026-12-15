import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Plus, Search, ShieldPlus, Trash2 } from 'lucide-react'
import AppShell from '../../components/layout/AppShell'
import PillRoles from '../../components/cuentas/PillRoles'
import CarruselCuentas from '../../components/cuentas/CarruselCuentas'
import TablaCuentas, { type Campo, type Orden } from '../../components/cuentas/TablaCuentas'
import { Paginacion, ToolbarButton } from '../../components/ui/explorador'
import { ROLES, type RolCuenta, type VistaCuentas } from '../../data/cuentas'
import { CarruselEsqueleto } from '../../components/esqueletos/Explorador'
import { TablaCuentasEsqueleto } from '../../components/esqueletos/Tablas'
import { Esqueleto, EstadoCarga, useRefrescoVisible, type AccesoAdministrativo, TITULO_PAGINA } from '@kooaly/api'
import {
  useAccesosAdministrativos,
  useAccionesCuentas,
  useCuentasPanel,
  type CuentaPanel,
} from '../../datos'
import { useAccesoPanel } from '../../acceso'
import TablaAdministradores from '../../components/cuentas/TablaAdministradores'
import AsignarAdministrador from '../../components/cuentas/AsignarAdministrador'
import { BOTON_PRIMARIO, BOTON_SECUNDARIO } from '../../components/ui/boton'

/** Filas por página; también es el salto de «Cargar más». */
const TAMANO = 10

const esMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent)

/**
 * Control Académico › Cuentas.
 *
 * La píldora elige el rol y manda sobre todo lo demás: el carrusel y la tabla
 * solo muestran cuentas de ese rol. Abajo conviven las dos formas de avanzar,
 * saltar de página o estirar la lista con «Cargar más».
 */
export default function CuentasPage() {
  const navigate = useNavigate()
  const buscador = useRef<HTMLInputElement>(null)
  const tabla = useRef<HTMLDivElement>(null)

  /* `?vista=docentes` abre directamente ese rol: es a donde llevan el menú
     móvil y las direcciones viejas /alumnos, /profesores y /padres. */
  const [parametros] = useSearchParams()
  const pedida = parametros.get('vista')
  const rolInicial: RolCuenta =
    pedida === 'docentes' || pedida === 'padres' ? pedida : 'alumnos'
  const [rol, setRol] = useState<RolCuenta>(rolInicial)
  /* La pestaña «Administración» es solo de la cuenta de dirección: para
     cualquier otra ni se dibuja ni se piden sus datos. */
  const { superAdmin } = useAccesoPanel()
  const [vistaElegida, setVista] = useState<VistaCuentas>(
    pedida === 'administracion' ? 'administracion' : rolInicial
  )
  const vista: VistaCuentas = vistaElegida === 'administracion' && !superAdmin ? rol : vistaElegida
  const enAdministracion = vista === 'administracion'
  const administracion = useAccesosAdministrativos(superAdmin)
  /** `null`: sección cerrada; `{}`: asignar a alguien nuevo; con `inicial`: editar. */
  const [ventana, setVentana] = useState<{ inicial?: AccesoAdministrativo } | null>(null)

  const { cuentas, cargando, error, recargar } = useCuentasPanel(rol)
  const { cambiarEstado, eliminar: eliminarCuentas } = useAccionesCuentas()
  const [eliminando, setEliminando] = useState(false)
  const [avisoBaja, setAvisoBaja] = useState<string | null>(null)
  const [busqueda, setBusqueda] = useState('')
  const [orden, setOrden] = useState<Orden>({ campo: 'nombre', asc: true })
  const [pagina, setPagina] = useState(1)
  /** Filas añadidas con «Cargar más» sobre el tamaño de página. */
  const [extra, setExtra] = useState(0)
  const [sel, setSel] = useState<Set<string>>(() => new Set())
  const [favoritos, setFavoritos] = useState<Set<string>>(() => new Set())
  const [resaltada, setResaltada] = useState<string>()

  const columna = ROLES.find(r => r.key === rol)!.columna

  const filtradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    const lista = cuentas.filter(
      c => q === '' || `${c.nombre} ${c.detalle} ${c.vinculo} ${c.email}`.toLowerCase().includes(q)
    )

    const signo = orden.asc ? 1 : -1
    return [...lista].sort((a, b) => {
      if (orden.campo === 'alta') return (a.altaOrden - b.altaOrden) * signo
      if (orden.campo === 'activa') return (Number(b.activa) - Number(a.activa)) * signo
      return a[orden.campo].localeCompare(b[orden.campo], 'es') * signo
    })
  }, [cuentas, busqueda, orden])

  const totalPaginas = Math.max(1, Math.ceil(filtradas.length / TAMANO))
  const paginaActual = Math.min(pagina, totalPaginas)
  const inicio = (paginaActual - 1) * TAMANO
  const fin = Math.min(filtradas.length, inicio + TAMANO + extra)
  const visibles = filtradas.slice(inicio, fin)
  const hayMas = fin < filtradas.length
  const activas = filtradas.filter(c => c.activa).length

  // El resaltado que llega desde el carrusel es un aviso, no un estado: se apaga solo.
  useEffect(() => {
    if (!resaltada) return
    const t = setTimeout(() => setResaltada(undefined), 2600)
    return () => clearTimeout(t)
  }, [resaltada])

  // ⌘K / Ctrl K lleva el foco a la búsqueda.
  useEffect(() => {
    const alPulsar = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        buscador.current?.focus()
      }
    }
    document.addEventListener('keydown', alPulsar)
    return () => document.removeEventListener('keydown', alPulsar)
  }, [])

  /** Cualquier cambio de filtro devuelve la lista al principio. */
  const reiniciar = () => {
    setPagina(1)
    setExtra(0)
  }

  const alternar = (set: Set<string>, id: string) => {
    const next = new Set(set)
    if (!next.delete(id)) next.add(id)
    return next
  }

  const ordenar = (campo: Campo) => {
    setOrden(prev => (prev.campo === campo ? { campo, asc: !prev.asc } : { campo, asc: true }))
    reiniciar()
  }

  /**
   * La baja se confirma y llega al servidor. El backend conserva historial,
   * pero rechaza de forma explícita las cuentas con matrícula, cursos o
   * vínculos vigentes: ocultarlas localmente sería mentir sobre el resultado.
   */
  const eliminar = async (ids: string[]) => {
    if (ids.length === 0 || eliminando) return
    const cantidad = ids.length
    const pregunta =
      cantidad === 1
        ? '¿Eliminar esta cuenta? Se cerrará su acceso y dejará de aparecer en el directorio.'
        : `¿Eliminar estas ${cantidad} cuentas? Se cerrará su acceso y dejarán de aparecer en el directorio.`
    if (!window.confirm(pregunta)) return

    setEliminando(true)
    setAvisoBaja(null)
    try {
      await eliminarCuentas(ids)
      setSel(prev => new Set([...prev].filter(id => !ids.includes(id))))
      await recargar()
    } catch (problema) {
      setAvisoBaja(
        problema instanceof Error && problema.message
          ? problema.message
          : 'No se pudo eliminar la cuenta. Vuelve a intentarlo.'
      )
    } finally {
      setEliminando(false)
    }
  }

  /** Suspende o reactiva; suspender cierra además sus sesiones abiertas. */
  const alternarEstado = (id: string) => {
    const cuenta = cuentas.find(c => c.id === id)
    if (!cuenta) return
    void cambiarEstado(id, !cuenta.activa).then(recargar)
  }

  /** Lleva la tabla a la página donde está esa cuenta y la resalta. */
  const enfocar = (cuenta: CuentaPanel) => {
    const indice = filtradas.findIndex(c => c.id === cuenta.id)
    if (indice < 0) return

    setPagina(Math.floor(indice / TAMANO) + 1)
    setExtra(0)
    setResaltada(cuenta.id)
    tabla.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  const seleccionadas = [...sel].filter(id => cuentas.some(c => c.id === id))

  return (
    <AppShell title="Control Académico / Cuentas">
      <div className="flex flex-col gap-4">
        {/* En la primera carga avisan el carrusel y la tabla en gris; acá
            quedan las recargas —cambiar de rol, por ejemplo— y los errores. */}
        <EstadoCarga
          cargando={cargando && cuentas.length > 0}
          error={error}
          recargar={recargar}
          que="las cuentas"
        />
        {avisoBaja && (
          <div
            role="alert"
            className="rounded-[10px] border border-error/35 bg-error-container px-4 py-3 text-xs font-medium text-on-error-container"
          >
            {avisoBaja}
          </div>
        )}
        {/* Encabezado: título, bajada y —debajo— la píldora de roles, igual
            que en Pagos. Las acciones acompañan a la derecha. */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <header className="min-w-0 lg:max-w-xl">
            <h1 className={TITULO_PAGINA}>Cuentas</h1>
            <p className="mt-3 text-base font-medium leading-6 text-on-surface-variant">
              {enAdministracion
                ? 'Quién administra el panel y qué parte. Asigná módulos a una cuenta que ya existe para que los vea en su menú.'
                : 'Todas las cuentas del portal, con su vínculo, contacto y estado. Elegí el tipo de cuenta o buscá por nombre o correo para encontrar a alguien.'}
            </p>

            <div className="mt-4">
              <PillRoles<VistaCuentas>
                rol={vista}
                conAdministracion={superAdmin}
                onCambio={v => {
                  setVista(v)
                  if (v !== 'administracion') setRol(v)
                  /* Lo que se estaba asignando no sobrevive a cambiar de pestaña. */
                  setVentana(null)
                  reiniciar()
                }}
              />
            </div>
          </header>

          {/* Mismas medidas que la barra de Matricular alumnos */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search
                size={15}
                strokeWidth={1.75}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant"
              />
              <input
                ref={buscador}
                value={busqueda}
                onChange={e => {
                  setBusqueda(e.target.value)
                  reiniciar()
                }}
                placeholder="Buscar"
                aria-label={enAdministracion ? 'Buscar administradores' : 'Buscar cuentas'}
                title={`Buscar cuentas (${esMac ? '⌘K' : 'Ctrl K'})`}
                className="h-[34px] w-[180px] rounded-[7px] border border-outline-variant bg-surface pl-9 pr-3.5 text-xs text-on-surface outline-none transition-colors placeholder:text-on-surface-variant focus:border-primary"
              />
            </div>

            {enAdministracion ? (
              <button type="button" onClick={() => setVentana({})} className={BOTON_PRIMARIO}>
                <ShieldPlus size={14} strokeWidth={2} />
                Asignar administrador
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('/cuentas/nueva')}
                className={BOTON_PRIMARIO}
              >
                <Plus size={14} strokeWidth={2} />
                Añadir cuenta
              </button>
            )}
          </div>
        </div>

        <div className="h-px bg-outline-variant" />

        {enAdministracion ? (
          <SeccionAdministracion
            administracion={administracion}
            busqueda={busqueda}
            ventana={ventana}
            onEditar={acceso => setVentana({ inicial: acceso })}
            onCerrar={() => setVentana(null)}
          />
        ) : (
          <>
            {cargando && cuentas.length === 0 ? (
              <CarruselEsqueleto />
            ) : (
              <CarruselCuentas
                cuentas={filtradas}
                clave={`${rol}|${busqueda.trim().toLowerCase()}`}
                seleccion={sel}
                favoritos={favoritos}
                onElegir={id => setSel(prev => alternar(prev, id))}
                onFavorito={id => setFavoritos(prev => alternar(prev, id))}
                onEliminar={id => void eliminar([id])}
                onVer={enfocar}
                onAbrir={cuenta => navigate(`/cuentas/${cuenta.id}`)}
              />
            )}

            {/* Resumen del rol y baja en lote */}
            <div className="flex items-center justify-between gap-3">
              {/* Contando sobre una lista que aún no llegó, el recuento dice «0
              cuentas · 0 activas», que se lee como un colegio sin cuentas. */}
              {cargando && cuentas.length === 0 ? (
                <Esqueleto className="h-3 w-40" />
              ) : (
                <p className="text-[11px] font-medium text-on-surface-variant">
                  {filtradas.length} cuenta{filtradas.length === 1 ? '' : 's'} · {activas} activa
                  {activas === 1 ? '' : 's'}
                </p>
              )}

              {seleccionadas.length > 0 && (
                <ToolbarButton
                  icono={Trash2}
                  peligro
                  disabled={eliminando}
                  onClick={() => void eliminar(seleccionadas)}
                >
                  {eliminando ? 'Eliminando…' : `Eliminar ${seleccionadas.length}`}
                </ToolbarButton>
              )}
            </div>

            <div ref={tabla}>
              {cargando && cuentas.length === 0 ? (
                <TablaCuentasEsqueleto />
              ) : (
                <TablaCuentas
                  cuentas={visibles}
                  columna={columna}
                  orden={orden}
                  onOrdenar={ordenar}
                  seleccion={sel}
                  onElegir={id => setSel(prev => alternar(prev, id))}
                  onAlternarEstado={alternarEstado}
                  onEliminar={id => void eliminar([id])}
                  resaltada={resaltada}
                  onAbrir={cuenta => navigate(`/cuentas/${cuenta.id}`)}
                />
              )}
            </div>

            {/* Pie: paginación a la izquierda, «Cargar más» al centro y el recuento
            a la derecha. Las dos formas conviven: saltar de página o estirar
            la lista sin moverse de ella. */}
            {filtradas.length > 0 && (
              <div className="grid items-center gap-2 pb-2 sm:grid-cols-[1fr_auto_1fr]">
                <div className="justify-self-start">
                  {totalPaginas > 1 && (
                    <Paginacion
                      pagina={paginaActual}
                      total={totalPaginas}
                      className=""
                      onCambio={p => {
                        setPagina(p)
                        setExtra(0)
                      }}
                    />
                  )}
                </div>

                <div className="sm:col-start-2 sm:justify-self-center">
                  {hayMas && (
                    <button
                      type="button"
                      onClick={() => setExtra(e => e + TAMANO)}
                      className={BOTON_SECUNDARIO}
                    >
                      Cargar más
                    </button>
                  )}
                </div>

                <p className="text-[11px] font-medium tabular-nums text-on-surface-variant sm:col-start-3 sm:justify-self-end">
                  Mostrando {inicio + 1}–{fin} de {filtradas.length}
                </p>
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  )
}

/**
 * La pestaña «Administración»: la sección para asignar, cuando está abierta,
 * y debajo las cuentas con acceso al panel.
 *
 * Asignar va en la página y no en una ventana: la lista sigue a la vista
 * mientras se marcan los módulos, y la fila que se edita queda resaltada.
 * Una asignación hecha desde otra pestaña —o por otra sesión de la
 * dirección— llega por el canal en vivo y relee la lista; el gris cubre solo
 * la tabla mientras tanto.
 */
function SeccionAdministracion({
  administracion,
  busqueda,
  ventana,
  onEditar,
  onCerrar,
}: {
  administracion: ReturnType<typeof useAccesosAdministrativos>
  busqueda: string
  ventana: { inicial?: AccesoAdministrativo } | null
  onEditar: (acceso: AccesoAdministrativo) => void
  onCerrar: () => void
}) {
  const { accesos, candidatos, cargando, refrescando, error, recargar, asignar } = administracion
  const releyendo = useRefrescoVisible(refrescando)

  /* Al abrirla —o al pasar a editar otra cuenta— la sección se trae a la
     vista: desde una fila del final de la lista quedaría fuera de pantalla. */
  const seccion = useRef<HTMLElement>(null)
  const clave = ventana ? (ventana.inicial?.usuarioId ?? 'nueva') : null
  useEffect(() => {
    if (clave) seccion.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [clave])

  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    if (!q) return accesos
    return accesos.filter(a => `${a.nombre} ${a.email}`.toLowerCase().includes(q))
  }, [accesos, busqueda])

  const delegadas = accesos.filter(a => !a.completo).length
  const primeraCarga = cargando && accesos.length === 0

  return (
    <>
      {error && (
        <EstadoCarga cargando={false} error={error} recargar={recargar} que="los accesos" />
      )}

      {ventana && clave && (
        <AsignarAdministrador
          /* Otra cuenta es otro formulario: sin la llave arrastraría las
             casillas de la anterior. */
          key={clave}
          ref={seccion}
          candidatos={candidatos}
          inicial={ventana.inicial}
          onGuardar={asignar}
          onCerrar={onCerrar}
        />
      )}

      {primeraCarga ? (
        <Esqueleto className="h-3 w-48" />
      ) : (
        <p className="text-[11px] font-medium text-on-surface-variant">
          {accesos.length} cuenta{accesos.length === 1 ? '' : 's'} con acceso · {delegadas} con
          módulos delegados
        </p>
      )}

      {primeraCarga || releyendo ? (
        <TablaCuentasEsqueleto />
      ) : (
        <TablaAdministradores
          accesos={visibles}
          onEditar={onEditar}
          editando={ventana?.inicial?.usuarioId}
        />
      )}

      {!primeraCarga && delegadas === 0 && !ventana && (
        <p className="rounded-[14px] border border-dashed border-outline-variant px-6 py-8 text-center text-xs font-medium text-on-surface-variant">
          Todavía nadie administra una parte del panel. Con «Asignar administrador» elegís una
          cuenta —un docente, por ejemplo— y los módulos que va a ver.
        </p>
      )}
    </>
  )
}
