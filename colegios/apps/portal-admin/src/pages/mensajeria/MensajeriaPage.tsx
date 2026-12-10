import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import AppShell from '../../components/layout/AppShell'
import PillOpciones from '../../components/ui/PillOpciones'
import { useNavigate } from 'react-router-dom'
import { Paginacion } from '../../components/ui/explorador'
import { useColumnas } from '../../components/ui/explorador-utils'
import TarjetaContacto from '../../components/mensajeria/TarjetaContacto'
import { ROLES, type RolCuenta } from '../../data/cuentas'
import { ContactosEsqueleto } from '../../components/esqueletos/Explorador'
import { EstadoCarga, TITULO_PAGINA } from '@kooaly/api'
import { useCuentasPanel, useUltimoMensaje } from '../../datos'
import { BOTON_SECUNDARIO } from '../../components/ui/boton'

/* ────────────────────────────────────────────────────────────
   Mensajería: los contactos del portal en tarjetas, filtrados
   por rol con la píldora. Las dos formas de recorrerlos conviven
   —saltar de página o estirar la que se está viendo—, igual que
   en Cuentas y en Reportes.
   ──────────────────────────────────────────────────────────── */

/** Filas que se cargan de entrada; el ancho decide cuántas tarjetas son. */
const FILAS = 3

/**
 * Cuándo se habló por última vez, en la forma que lo pinta la tarjeta.
 *
 * Salía de un hash del identificador —estable entre renders, pero falso— y
 * después quedó en blanco. Ahora viene de los hilos propios: si no hay
 * ninguno, lo dice en vez de inventar una fecha.
 */
function cuando(iso: string | undefined): string {
  if (!iso) return 'Sin conversaciones'

  const dias = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)
  if (dias === 0) return 'Hoy'
  if (dias === 1) return 'Ayer'
  if (dias < 7) return `Hace ${dias} días`

  return new Date(iso).toLocaleDateString('es-PE', { day: '2-digit', month: 'short' })
}

export default function MensajeriaPage() {
  const [rol, setRol] = useState<RolCuenta>('alumnos')
  const [busqueda, setBusqueda] = useState('')
  const [pagina, setPagina] = useState(1)
  /** Tarjetas añadidas con «Cargar más» sobre el tamaño de página. */
  const [extra, setExtra] = useState(0)
  const navigate = useNavigate()

  /* El tamaño de página sale de las columnas que resolvió la cuadrícula, así
     que siempre entran tres filas enteras y ninguna queda a medio llenar. */
  const { refGrid, columnas } = useColumnas()
  const porPagina = Math.max(columnas, 1) * FILAS

  const { cuentas, cargando, error, recargar } = useCuentasPanel(rol)
  const { ultimo } = useUltimoMensaje()
  const columna = ROLES.find(r => r.key === rol)!.columna

  const filtradas = useMemo(() => {
    const texto = busqueda.trim().toLowerCase()
    if (!texto) return cuentas
    return cuentas.filter(c =>
      `${c.nombre} ${c.detalle} ${c.vinculo} ${c.email}`.toLowerCase().includes(texto)
    )
  }, [cuentas, busqueda])

  const totalPaginas = Math.max(Math.ceil(filtradas.length / porPagina), 1)
  const actual = Math.min(pagina, totalPaginas)
  const inicio = (actual - 1) * porPagina
  const fin = Math.min(filtradas.length, inicio + porPagina + extra)
  const visibles = filtradas.slice(inicio, fin)
  const hayMas = fin < filtradas.length

  /** Cambiar de rol o de búsqueda devuelve la lista al principio. */
  function reiniciar<T>(set: (valor: T) => void) {
    return (valor: T) => {
      set(valor)
      setPagina(1)
      setExtra(0)
    }
  }

  return (
    <AppShell title="Comunicación / Mensajería">
      {/* En la primera carga avisan las tarjetas en gris. */}
      <EstadoCarga
        cargando={cargando && cuentas.length > 0}
        error={error}
        recargar={recargar}
        que="los contactos"
      />
      <div className="flex flex-col gap-4">
        {/* Encabezado: título, bajada y —debajo— el filtro de contactos */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <header className="min-w-0 lg:max-w-xl">
            <h1 className={TITULO_PAGINA}>Mensajería</h1>
            <p className="mt-3 text-base font-medium leading-6 text-on-surface-variant">
              Los contactos del colegio en un solo lugar. Abrí una cuenta para leer las
              conversaciones que tuvo con el colegio.
            </p>

            <div className="mt-4">
              <PillOpciones
                etiqueta="Tipo de contacto"
                opciones={ROLES.map(r => ({ id: r.key, label: r.label }))}
                valor={rol}
                onCambio={reiniciar(setRol)}
                className="w-full min-w-[300px] max-w-[420px]"
              />
            </div>
          </header>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search
                size={15}
                strokeWidth={1.75}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant"
              />
              <input
                value={busqueda}
                onChange={e => reiniciar(setBusqueda)(e.target.value)}
                placeholder="Buscar contacto"
                aria-label="Buscar contacto"
                className="h-[34px] w-[200px] rounded-[7px] border border-outline-variant bg-surface pl-9 pr-3.5 text-xs text-on-surface outline-none transition-colors placeholder:text-on-surface-variant focus:border-primary"
              />
            </div>
          </div>
        </div>

        <div className="h-px bg-outline-variant" />

        {/* Recuento de lo que se está viendo. Con cuántos se ha hablado y no
            cuántos están «en línea»: no hay presencia en tiempo real, así que
            ese número era siempre cero. */}
        <p className="text-[11px] font-medium text-on-surface-variant">
          {filtradas.length.toLocaleString('en-US')} contactos ·{' '}
          {filtradas.filter(c => ultimo.has(c.id)).length} con conversación
        </p>

        {/* Tarjetas: van sueltas sobre el lienzo, sin marco que las agrupe */}
        {cargando && cuentas.length === 0 ? (
          <ContactosEsqueleto />
        ) : visibles.length > 0 ? (
          <div
            ref={refGrid}
            className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(224px,1fr))]"
          >
            {visibles.map(cuenta => (
              <TarjetaContacto
                key={cuenta.id}
                cuenta={cuenta}
                rol={rol}
                columna={columna}
                ultimo={cuando(ultimo.get(cuenta.id))}
                onAbrir={() => navigate(`/mensajeria/${cuenta.id}`)}
              />
            ))}
          </div>
        ) : (
          <p className="rounded-[14px] bg-surface px-4 py-12 text-center text-xs font-medium text-on-surface-variant">
            Ningún contacto coincide con la búsqueda.
          </p>
        )}

        {/* Pie: paginación, «Cargar más» y el recuento */}
        {filtradas.length > 0 && (
          <div className="grid items-center gap-2 pb-2 sm:grid-cols-[1fr_auto_1fr]">
            <div className="justify-self-start">
              {totalPaginas > 1 && (
                <Paginacion
                  pagina={actual}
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
                  onClick={() => setExtra(e => e + porPagina)}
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
      </div>
    </AppShell>
  )
}
