import { Component, useEffect, type ErrorInfo, type ReactNode } from 'react'
import { useLocation, useRouteError } from 'react-router-dom'
import { TriangleAlert } from 'lucide-react'
import { esFalloDeCarga, recargarPorVersionNueva, reportarFallo } from './fallos'

type Variante = 'pantalla' | 'seccion'

interface Props {
  children: ReactNode
  /** Cuando cambia, el límite se rearma: navegar a otra página borra el fallo. */
  reinicio?: unknown
  variante?: Variante
}

interface Estado {
  /* Un booleano aparte porque se puede lanzar `null` o `undefined`, y
     entonces el propio error no serviría para saber si hubo fallo. */
  hayFallo: boolean
  error: unknown
}

/**
 * Límite de errores: lo que impide que un fallo de render deje la pestaña en
 * blanco.
 *
 * Sin él, un solo `undefined.map` en cualquier pantalla desmonta la aplicación
 * entera —React no deja nada pintado—, y la persona no tiene más salida que
 * recargar a ciegas. Con él, la parte rota se cambia por un aviso con la forma
 * de volver a intentarlo.
 *
 * No atrapa lo que pasa fuera del render (un `onClick`, un `setTimeout`, una
 * promesa): eso lo vigila `vigilarFallosGlobales`.
 */
export class LimiteErrores extends Component<Props, Estado> {
  state: Estado = { hayFallo: false, error: null }

  static getDerivedStateFromError(error: unknown): Estado {
    return { hayFallo: true, error }
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    /* Un paquete que no está es una versión nueva publicada, no un error:
       se recarga en silencio y no hace falta registrarlo. */
    if (esFalloDeCarga(error) && recargarPorVersionNueva()) return
    reportarFallo(error, `pantalla rota${info.componentStack ?? ''}`)
  }

  componentDidUpdate(previas: Props) {
    if (this.state.hayFallo && !Object.is(previas.reinicio, this.props.reinicio)) {
      this.setState({ hayFallo: false, error: null })
    }
  }

  private reintentar = () => this.setState({ hayFallo: false, error: null })

  render() {
    if (!this.state.hayFallo) return this.props.children
    return (
      <AvisoFallo
        error={this.state.error}
        variante={this.props.variante ?? 'pantalla'}
        onReintentar={this.reintentar}
      />
    )
  }
}

/**
 * El límite de una ruta: se rearma al cambiar de dirección, así que el menú
 * lateral sigue sirviendo para salir de la página rota.
 */
export function LimiteRuta({ children, variante = 'seccion' }: { children: ReactNode; variante?: Variante }) {
  const { pathname } = useLocation()
  return (
    <LimiteErrores reinicio={pathname} variante={variante}>
      {children}
    </LimiteErrores>
  )
}

/**
 * Para `errorElement` en los enrutadores de datos (`createBrowserRouter`):
 * ahí React Router atrapa el fallo antes que cualquier límite propio y, sin
 * esto, pinta su aviso genérico en inglés.
 */
export function FalloDeRuta() {
  const error = useRouteError()
  const recargando = esFalloDeCarga(error)

  useEffect(() => {
    if (recargando && recargarPorVersionNueva()) return
    reportarFallo(error, 'ruta rota')
  }, [error, recargando])

  return <AvisoFallo error={error} variante="pantalla" onReintentar={() => window.location.reload()} />
}

function AvisoFallo({
  error,
  variante,
  onReintentar,
}: {
  error: unknown
  variante: Variante
  onReintentar: () => void
}) {
  const versionNueva = esFalloDeCarga(error)
  const detalle = import.meta.env?.DEV && error instanceof Error ? error.message : null

  return (
    <div
      role="alert"
      className={`flex w-full flex-col items-center justify-center gap-4 px-6 text-center ${
        variante === 'pantalla' ? 'min-h-screen bg-background py-12' : 'min-h-[320px] py-16'
      }`}
    >
      <TriangleAlert size={28} strokeWidth={2} className="shrink-0 text-on-surface-variant" />
      <div className="max-w-[460px]">
        <h2 className="text-2xl font-bold leading-tight text-on-surface">
          {versionNueva ? 'Hay una versión nueva del portal' : 'Algo salió mal'}
        </h2>
        <p className="mt-2 text-base font-normal leading-6 text-on-surface-variant">
          {versionNueva
            ? 'Recarga la página para seguir con la versión actualizada.'
            : 'Esta parte no se pudo mostrar. Vuelve a intentarlo y, si se repite, recarga la página.'}
        </p>
        {detalle && (
          <p className="mt-3 break-words font-mono text-xs leading-5 text-error">{detalle}</p>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3">
        {!versionNueva && (
          <button
            type="button"
            onClick={onReintentar}
            className="h-9 rounded-[9px] bg-action px-5 text-sm font-bold text-on-action outline-none transition-colors hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-primary"
          >
            Volver a intentar
          </button>
        )}
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="h-9 rounded-[9px] border border-outline-variant bg-surface px-5 text-sm font-semibold text-on-surface outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
        >
          Recargar página
        </button>
      </div>
    </div>
  )
}
