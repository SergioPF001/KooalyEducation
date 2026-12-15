import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  BadgePercent,
  Ban,
  ChevronRight,
  Download,
  FileSpreadsheet,
  FileText,
  History,
  Pencil,
  Hourglass,
  Printer,
  Plus,
  ReceiptText,
  Tags,
  Trash2,
  TriangleAlert,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { EstadoCarga, type BecaAsignada, type ConceptoCobrable } from '@kooaly/api'
import { MenuOpciones } from '../ui/explorador'
import NuevoConceptoForm from './NuevoConceptoForm'
import NuevaBecaForm, { QuitarBeca } from './NuevaBecaForm'
import { AnularPago, type PagoPorAnular } from './AnularPago'
import { NuevoMedioForm, QuitarMedio } from './MedioPagoForm'
import { useSeccionesTesoreria } from './secciones'
import { useExportar } from '../exportar/useExportar'
import { informeSeccion, informeSecciones } from '../exportar/informes'
import {
  tonoEstado,
  type Columna,
  type EstadoPago,
  type Fila,
  type Formulario,
  type SeccionId,
} from '../../data/pensiones'
import { BOTON_PRIMARIO } from '../../components/ui/boton'

/* ────────────────────────────────────────────────────────────
   Panel inferior: las opciones de tesorería a la izquierda y,
   a la derecha, la tabla de la opción elegida. Mismo reparto
   que el explorador de Notas y Asistencia, pero con una sola
   columna de opciones porque acá no hay aulas que filtrar.

   Las ocho listas las sirve el backend. Las dos piezas miden lo
   mismo y ese alto no cambia al pasar de una opción a otra: la
   altura sale de una cuenta fija de filas. Lo que sobra se
   desplaza dentro de la tabla y lo que falta se completa con
   filas vacías, así la cuadrícula se dibuja entera aunque la
   opción traiga un solo registro.
   ──────────────────────────────────────────────────────────── */

const ICONOS: Record<SeccionId, LucideIcon> = {
  recientes: ReceiptText,
  historial: History,
  pendientes: Hourglass,
  vencidos: TriangleAlert,
  comprobantes: FileText,
  conceptos: Tags,
  becas: BadgePercent,
  medios: Wallet,
}

/**
 * Con qué pestaña del reporte abre cada sección: los comprobantes llevan a
 * los comprobantes del alumno y las cuotas, a su historial —ya filtrado por
 * el estado del que se venía—.
 */
const DESTINO: Partial<Record<SeccionId, string>> = {
  recientes: '?vista=historial',
  pendientes: '?vista=historial&estado=Pendiente',
  vencidos: '?vista=historial&estado=Pendiente',
  comprobantes: '?vista=comprobantes',
}

/** Filas visibles del panel; de acá sale el alto de las dos columnas. */
const FILAS = 9
const ALTO_FILA = 42
const ALTO_CABECERA = 63
const ALTO_ENCABEZADOS = 37
const ALTO_PANEL = ALTO_CABECERA + ALTO_ENCABEZADOS + FILAS * ALTO_FILA

const CARD =
  'rounded-[14px] bg-surface'

const th =
  'sticky top-0 z-10 border-b border-outline-variant bg-surface px-3 text-left text-[11px] font-semibold text-on-surface-variant'

export default function PanelSecciones() {
  const [elegida, setElegida] = useState<SeccionId>('recientes')
  const [formulario, setFormulario] = useState<Formulario | null>(null)
  const [conceptoEditar, setConceptoEditar] = useState<ConceptoCobrable | null>(null)
  /** El medio que se está por retirar, a la espera de confirmación. */
  const [medioQuitar, setMedioQuitar] = useState<{ id: string; nombre: string } | null>(null)
  /** La beca asignada que se edita o que se está por quitar. */
  const [becaEditar, setBecaEditar] = useState<BecaAsignada | null>(null)
  const [becaQuitar, setBecaQuitar] = useState<BecaAsignada | null>(null)
  /** El cobro que se está por anular, a la espera de confirmación. */
  const [pagoAnular, setPagoAnular] = useState<PagoPorAnular | null>(null)
  const navigate = useNavigate()

  const { secciones, panel, catalogo } = useSeccionesTesoreria()
  const { exportar, ocupado, error: falloExportar } = useExportar()
  const cargando = panel.cargando || catalogo.cargando
  const error = panel.error ?? catalogo.error
  const recargar = () => {
    panel.recargar()
    catalogo.recargar()
  }

  /**
   * Las ocho listas, en la forma que pinta la tabla.
   *
   * La conversión vive acá y no en `datos`: las columnas, los anchos y cómo se
   * lee cada celda son de esta pantalla, y el servidor devuelve los datos sin
   * formato —importes como números y fechas en ISO— para que cualquier otra
   * pantalla pueda leerlos a su manera.
   */

  const seccion = secciones.find(s => s.id === elegida) ?? secciones[0]

  /** Filas de relleno hasta completar la cuadrícula. */
  const huecos = Math.max(FILAS - seccion.filas.length, 0)

  return (
    <section aria-label="Detalle de pagos" className="flex flex-col gap-3">
      <EstadoCarga
        cargando={cargando}
        error={error}
        recargar={recargar}
        que="el detalle de tesorería"
      />

      {(ocupado || falloExportar) && (
        <p
          role={falloExportar ? 'alert' : 'status'}
          className={`text-[11px] font-medium ${falloExportar ? 'text-error' : 'text-on-surface-variant'}`}
        >
          {falloExportar ?? 'Generando el archivo…'}
        </p>
      )}

      <div className="grid gap-[18px] lg:grid-cols-[248px_1fr]">
        {/* Opciones */}
        <aside
          className={`${CARD} flex flex-col overflow-hidden p-[18px]`}
          style={{ height: ALTO_PANEL }}
        >
          <div className="mb-3 flex shrink-0 items-center justify-between gap-3">
            <h2 className="text-[13px] font-semibold leading-5 text-on-surface">Pagos</h2>
            <MenuOpciones
              etiqueta="las opciones de pagos"
              tamano={14}
              opciones={[
                /* Las ocho listas en un solo libro, una hoja por lista. */
                {
                  icono: Download,
                  label: 'Exportar todo',
                  onClick: () => void exportar('excel', informeSecciones(secciones)),
                },
                {
                  icono: Printer,
                  label: 'Imprimir',
                  onClick: () => void exportar('imprimir', informeSeccion(seccion)),
                },
              ]}
            />
          </div>

          <ul className="min-h-0 flex-1 space-y-0.5 overflow-y-auto">
            {secciones.map(item => {
              const Icono = ICONOS[item.id]
              const activa = item.id === elegida
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => setElegida(item.id)}
                    aria-pressed={activa}
                    className={`flex h-[34px] w-full items-center gap-2 rounded-full border px-3 text-xs font-medium transition-colors ${
                      activa
                        ? 'border-outline-variant bg-surface-container text-on-surface'
                        : 'border-transparent text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
                    }`}
                  >
                    <Icono size={15} strokeWidth={1.75} className="shrink-0" />
                    <span className="min-w-0 flex-1 truncate text-left">{item.label}</span>
                    <ChevronRight size={14} strokeWidth={1.75} className="shrink-0" />
                  </button>
                </li>
              )
            })}
          </ul>
        </aside>

        {/* Contenido de la opción */}
        <div
          className={`${CARD} flex min-w-0 flex-col overflow-hidden`}
          style={{ height: ALTO_PANEL }}
        >
          <header
            className="flex shrink-0 items-center justify-between gap-3 border-b border-outline-variant px-[18px]"
            style={{ height: ALTO_CABECERA }}
          >
            <div className="min-w-0">
              <h3 className="truncate text-[13px] font-semibold leading-5 text-on-surface">
                {seccion.titulo}
              </h3>
              <p className="mt-0.5 truncate text-[11px] font-medium text-on-surface-variant">
                {seccion.descripcion}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-3">
              <span className="rounded-full border border-outline-variant px-2.5 py-1 text-[11px] font-medium tabular-nums text-on-surface-variant">
                {seccion.filas.length} registros
              </span>

              {/* Acción propia de la sección: alta de concepto o de beca */}
              {seccion.accion && (
                <button
                  type="button"
                  onClick={() => setFormulario(seccion.accion!.formulario)}
                  className={BOTON_PRIMARIO}
                >
                  <Plus size={13} strokeWidth={2.25} />
                  {seccion.accion.label}
                </button>
              )}

              <MenuOpciones
                etiqueta={seccion.titulo}
                tamano={14}
                opciones={[
                  {
                    icono: FileSpreadsheet,
                    label: 'Exportar Excel',
                    onClick: () => void exportar('excel', informeSeccion(seccion)),
                  },
                  {
                    icono: Download,
                    label: 'Descargar PDF',
                    onClick: () => void exportar('pdf', informeSeccion(seccion)),
                  },
                ]}
              />
            </div>
          </header>

          {/* La cabecera de la tabla queda fija y el cuerpo se desplaza */}
          <div className="min-h-0 min-w-0 flex-1 overflow-auto">
            <table className="w-full min-w-[720px] table-fixed border-separate border-spacing-0">
              <colgroup>
                {seccion.columnas.map(columna => (
                  <col key={columna.key} style={{ width: columna.ancho }} />
                ))}
              </colgroup>

              <thead>
                <tr style={{ height: ALTO_ENCABEZADOS }}>
                  {seccion.columnas.map(columna => (
                    <th key={columna.key} scope="col" className={th}>
                      {columna.label}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {seccion.filas.map(fila => {
                  const abrir = fila.alumnoId
                    ? () => navigate(`/reportes/${fila.alumnoId}${DESTINO[seccion.id] ?? ''}`)
                    : seccion.id === 'conceptos' && fila.conceptoId
                      ? () => setConceptoEditar(catalogo.conceptos.find(c => c.id === fila.conceptoId) ?? null)
                      : undefined

                  return (
                    <tr
                      key={fila.filaId}
                      style={{ height: ALTO_FILA }}
                      role={abrir ? 'button' : undefined}
                      tabIndex={abrir ? 0 : undefined}
                      aria-label={fila.alumnoId ? `Abrir el reporte de ${fila.alumno}` : fila.conceptoId ? `Editar ${fila.concepto}` : undefined}
                      onClick={abrir}
                      onKeyDown={e => {
                        if (!abrir || (e.key !== 'Enter' && e.key !== ' ')) return
                        e.preventDefault()
                        abrir()
                      }}
                      className={`transition-colors hover:bg-surface-container-low ${
                        abrir ? 'cursor-pointer outline-none' : ''
                      }`}
                    >
                      {seccion.columnas.map(columna => (
                        <td
                          key={columna.key}
                          className="border-b border-outline-variant/60 px-3 text-xs"
                        >
                          {columna.tipo === 'acciones' && seccion.id === 'recientes' ? (
                            <AccionesDePago
                              anulado={fila.estado === 'Anulado'}
                              etiqueta={String(fila[columna.key])}
                              onAnular={() =>
                                setPagoAnular({
                                  id: fila.filaId,
                                  alumno: String(fila.alumno),
                                  monto: String(fila.monto),
                                  comprobante: fila.comprobante ? String(fila.comprobante) : null,
                                })
                              }
                            />
                          ) : columna.tipo === 'acciones' ? (
                            <AccionesDeBeca
                              asignada={panel.becas.find(b => b.id === fila.filaId)}
                              etiqueta={String(fila[columna.key])}
                              onEditar={setBecaEditar}
                              onQuitar={setBecaQuitar}
                            />
                          ) : columna.tipo === 'quitar' ? (
                            fila[columna.key] ? (
                              <button
                                type="button"
                                onClick={e => {
                                  e.stopPropagation()
                                  setMedioQuitar({ id: fila.filaId, nombre: String(fila[columna.key]) })
                                }}
                                aria-label={`Eliminar ${fila[columna.key]}`}
                                title="Eliminar el medio de pago"
                                className="inline-flex h-7 w-7 items-center justify-center rounded-[7px] text-on-surface-variant outline-none transition-colors hover:bg-error-container hover:text-error focus-visible:ring-2 focus-visible:ring-primary"
                              >
                                <Trash2 size={14} strokeWidth={1.75} />
                              </button>
                            ) : (
                              <span
                                title="Lo usa el pago en línea; se apaga desde Configuración"
                                className="text-[10px] font-medium text-on-surface-variant"
                              >
                                En línea
                              </span>
                            )
                          ) : (
                            <Celda columna={columna} fila={fila} />
                          )}
                        </td>
                      ))}
                    </tr>
                  )
                })}

                {/* Vacío de verdad: lo dice en vez de dejar la tabla en blanco */}
                {seccion.filas.length === 0 && !cargando && (
                  <tr style={{ height: ALTO_FILA }}>
                    <td
                      colSpan={seccion.columnas.length}
                      className="border-b border-outline-variant/60 px-3 text-center text-[11px] font-medium text-on-surface-variant"
                    >
                      Todavía no hay nada en esta lista.
                    </td>
                  </tr>
                )}

                {/* Filas vacías: sostienen la cuadrícula cuando sobran renglones */}
                {Array.from({ length: seccion.filas.length === 0 ? huecos - 1 : huecos }, (_, i) => (
                  <tr key={`hueco-${i}`} aria-hidden style={{ height: ALTO_FILA }}>
                    {seccion.columnas.map(columna => (
                      <td key={columna.key} className="border-b border-outline-variant/60 px-3" />
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {formulario === 'concepto' && (
        <NuevoConceptoForm
          onGuardado={() => {
            recargar()
            setElegida('conceptos')
          }}
          onCerrar={() => setFormulario(null)}
        />
      )}

      {conceptoEditar && (
        <NuevoConceptoForm
          concepto={conceptoEditar}
          onGuardado={() => {
            recargar()
            setConceptoEditar(null)
            setElegida('conceptos')
          }}
          onCerrar={() => setConceptoEditar(null)}
        />
      )}

      {formulario === 'medio' && (
        <NuevoMedioForm
          onGuardado={() => {
            recargar()
            setElegida('medios')
          }}
          onCerrar={() => setFormulario(null)}
        />
      )}

      {medioQuitar && (
        <QuitarMedio
          medio={medioQuitar}
          onQuitado={recargar}
          onCerrar={() => setMedioQuitar(null)}
        />
      )}

      {formulario === 'beca' && (
        <NuevaBecaForm
          onAsignada={() => {
            recargar()
            setElegida('becas')
          }}
          onCerrar={() => setFormulario(null)}
        />
      )}

      {becaEditar && (
        <NuevaBecaForm
          /* Una ventana por beca: abrir otra la arma de cero con sus datos. */
          key={becaEditar.id}
          asignada={becaEditar}
          onAsignada={recargar}
          onCerrar={() => setBecaEditar(null)}
        />
      )}

      {becaQuitar && (
        <QuitarBeca
          asignada={becaQuitar}
          onQuitada={recargar}
          onCerrar={() => setBecaQuitar(null)}
        />
      )}

      {pagoAnular && (
        <AnularPago
          key={pagoAnular.id}
          pago={pagoAnular}
          onAnulado={recargar}
          onCerrar={() => setPagoAnular(null)}
        />
      )}
    </section>
  )
}

/**
 * El menú de una beca asignada: editarla o quitarla. Va dentro de una fila
 * que al pulsarse abre el reporte del alumno, así que el clic y el teclado
 * no suben hasta ella.
 */
function AccionesDeBeca({
  asignada,
  etiqueta,
  onEditar,
  onQuitar,
}: {
  asignada: BecaAsignada | undefined
  etiqueta: string
  onEditar: (asignada: BecaAsignada) => void
  onQuitar: (asignada: BecaAsignada) => void
}) {
  if (!asignada) return null
  return (
    <span
      className="flex justify-end"
      onClick={e => e.stopPropagation()}
      onKeyDown={e => e.stopPropagation()}
    >
      <MenuOpciones
        etiqueta={etiqueta}
        tamano={14}
        flotante
        opciones={[
          { icono: Pencil, label: 'Editar beca', onClick: () => onEditar(asignada) },
          { icono: Trash2, label: 'Quitar beca', onClick: () => onQuitar(asignada), peligro: true },
        ]}
      />
    </span>
  )
}

/**
 * El menú de un cobro reciente: anularlo. Como el de becas, el clic no sube
 * a la fila, que abre el reporte del alumno. Un cobro ya anulado no lo ofrece.
 */
function AccionesDePago({
  anulado,
  etiqueta,
  onAnular,
}: {
  anulado: boolean
  etiqueta: string
  onAnular: () => void
}) {
  if (anulado) return null
  return (
    <span
      className="flex justify-end"
      onClick={e => e.stopPropagation()}
      onKeyDown={e => e.stopPropagation()}
    >
      <MenuOpciones
        etiqueta={etiqueta}
        tamano={14}
        flotante
        opciones={[{ icono: Ban, label: 'Anular pago', onClick: onAnular, peligro: true }]}
      />
    </span>
  )
}

/** Celda de la tabla; el tipo de la columna decide cómo se lee el valor. */
function Celda({ columna, fila }: { columna: Columna; fila: Fila }) {
  const valor = fila[columna.key]

  switch (columna.tipo) {
    case 'indice':
      return <span className="text-[11px] tabular-nums text-on-surface-variant">{valor}</span>

    case 'principal':
      return <span className="block truncate font-medium text-on-surface">{valor}</span>

    case 'enlace':
      return <span className="block truncate font-medium text-primary">{valor}</span>

    case 'numero':
      return <span className="tabular-nums text-on-surface-variant">{valor}</span>

    case 'monto':
      return (
        <span className="whitespace-nowrap font-semibold tabular-nums text-on-surface">
          {valor}
        </span>
      )

    case 'estado':
      return (
        <span
          className={`inline-flex h-[22px] items-center rounded-full px-2.5 text-[11px] font-medium ${
            tonoEstado[valor as EstadoPago]
          }`}
        >
          {valor}
        </span>
      )

    case 'barra':
      return (
        <span className="flex items-center gap-2.5">
          <span className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-surface-container">
            <span
              className="block h-full rounded-full bg-chart-1"
              style={{ width: `${Math.min(Number(valor), 100)}%` }}
            />
          </span>
          <span className="w-11 shrink-0 text-right text-[11px] tabular-nums text-on-surface-variant">
            {valor}%
          </span>
        </span>
      )

    default:
      return <span className="block truncate text-on-surface-variant">{valor}</span>
  }
}
