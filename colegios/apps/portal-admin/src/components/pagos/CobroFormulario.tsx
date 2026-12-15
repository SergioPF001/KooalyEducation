import { useMemo, useState } from 'react'
import { SelectorFecha } from '@kooaly/api'
import { CalendarDays, FileText, Pencil, Search, UserRound, Wallet, X } from 'lucide-react'
import SelectMenu from '../ui/SelectMenu'
import { degradados, iniciales, semillaTexto } from '../ui/explorador-utils'
import {
  soles,
  type AlumnoReporte,
  type Cargo,
  type TipoCargo,
} from '../../data/reportes'
import { useFichaAlumno, useReportePagos } from '../../datos'

/* ────────────────────────────────────────────────────────────
   Columna izquierda del alta de un pago: a quién se le cobra,
   con qué medio, y qué cuotas o conceptos entran en el recibo.
   Se lee como un comprobante: datos arriba, detalle abajo y el
   total al pie, a la derecha.
   ──────────────────────────────────────────────────────────── */

/** Píldora del tipo de cargo, con el mismo código de color del portal. */
const tonoCargo: Record<TipoCargo, string> = {
  Pendiente: 'bg-error-container text-on-error-container',
  Próximo: 'bg-surface-container text-on-surface-variant',
  Opcional: 'bg-primary-container text-on-primary-container',
}

type Props = {
  alumno: AlumnoReporte | null
  onElegirAlumno: (alumno: AlumnoReporte | null) => void
  cargos: Cargo[]
  seleccion: Set<string>
  onAlternar: (id: string) => void
  fecha: string
  onFecha: (valor: string) => void
  /** Los medios que tiene configurados el colegio; el valor es su id. */
  medios: { id: string; nombre: string }[]
  medioId: string
  onMedio: (id: string) => void
  /** Abre la corrección de un cargo: importe o vencimiento. */
  onEditar: (cargo: Cargo) => void
  total: number
}

export default function CobroFormulario({
  alumno,
  onElegirAlumno,
  cargos,
  seleccion,
  onAlternar,
  fecha,
  onFecha,
  medios,
  medioId,
  onMedio,
  onEditar,
  total,
}: Props) {
  return (
    <section className="min-w-0 rounded-[14px] bg-surface p-5">
      {/* Encabezado del comprobante */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[15px] font-semibold leading-5 text-on-surface">Detalle del cobro</h2>

        {/* Sin elección: todo cobro emite su boleta, sin excepción. */}
        <span className="flex items-center gap-1.5 text-[11px] font-medium text-on-surface-variant">
          <FileText size={14} strokeWidth={1.75} className="shrink-0" />
          Boleta automática
        </span>
      </header>

      <div className="my-4 h-px bg-outline-variant" />

      {/* Datos del cobro: a quién y cómo */}
      <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
        <div className="min-w-0">
          <p className="mb-2 text-[11px] font-semibold text-on-surface-variant">Alumno</p>
          {alumno ? (
            <AlumnoElegido alumno={alumno} onQuitar={() => onElegirAlumno(null)} />
          ) : (
            <BuscadorAlumno onElegir={onElegirAlumno} />
          )}
        </div>

        <div className="min-w-0 space-y-2.5">
          <p className="text-[11px] font-semibold text-on-surface-variant">Pago</p>

          <Campo>
            <CalendarDays
              size={15}
              strokeWidth={1.75}
              className="mr-2.5 shrink-0 text-on-surface-variant"
            />
            <span className="mr-2 shrink-0 text-[11px] font-medium text-on-surface-variant">
              Fecha
            </span>
            <SelectorFecha
              modo="fecha"
              valor={fecha}
              onCambio={onFecha}
              etiqueta="Fecha del pago"
              sinIcono
              className="flex h-full w-full min-w-0 items-center text-left text-xs font-medium tabular-nums outline-none"
            />
          </Campo>

          <SelectMenu
            icono={Wallet}
            etiqueta="Medio de pago"
            valor={medioId}
            onCambio={onMedio}
            opciones={medios.map(m => ({ valor: m.id, etiqueta: m.nombre }))}
          />
        </div>
      </div>

      <div className="my-4 h-px bg-outline-variant" />

      {/* Detalle: qué se está cobrando */}
      {!alumno ? (
        <p className="py-10 text-center text-xs font-medium text-on-surface-variant">
          Elegí al alumno para ver lo que tiene por pagar.
        </p>
      ) : (
        <>
          <div className="min-w-0 overflow-x-auto">
            <table className="w-full min-w-[560px] table-fixed border-separate border-spacing-0">
              <colgroup>
                <col style={{ width: '7%' }} />
                <col style={{ width: '31%' }} />
                <col style={{ width: '15%' }} />
                <col style={{ width: '14%' }} />
                <col style={{ width: '13%' }} />
                <col style={{ width: '13%' }} />
                <col style={{ width: '7%' }} />
              </colgroup>

              <thead>
                <tr>
                  <th scope="col" className={`${th} pl-1`}>
                    <span className="sr-only">Incluir</span>
                  </th>
                  <th scope="col" className={th}>
                    Concepto
                  </th>
                  <th scope="col" className={th}>
                    Periodo
                  </th>
                  <th scope="col" className={th}>
                    Vence
                  </th>
                  <th scope="col" className={th}>
                    Estado
                  </th>
                  <th scope="col" className={`${th} text-right`}>
                    Monto
                  </th>
                  <th scope="col" className={th}>
                    <span className="sr-only">Editar</span>
                  </th>
                </tr>
              </thead>

              <tbody>
                {cargos.map(cargo => {
                  const elegido = seleccion.has(cargo.id)
                  return (
                    <tr
                      key={cargo.id}
                      onClick={() => onAlternar(cargo.id)}
                      className={`cursor-pointer transition-colors ${
                        elegido ? 'bg-primary-container/40' : 'hover:bg-surface-container-low'
                      }`}
                    >
                      <td className={`${td} pl-1`}>
                        <input
                          type="checkbox"
                          checked={elegido}
                          onChange={() => onAlternar(cargo.id)}
                          onClick={e => e.stopPropagation()}
                          aria-label={`Incluir ${cargo.concepto}`}
                          className="h-4 w-4 cursor-pointer rounded-[5px] accent-primary"
                        />
                      </td>
                      <td className={`${td} font-medium text-on-surface`}>
                        <span className="block truncate">{cargo.concepto}</span>
                      </td>
                      <td className={`${td} whitespace-nowrap text-on-surface-variant`}>
                        {cargo.detalle}
                      </td>
                      <td className={`${td} whitespace-nowrap text-on-surface-variant`}>
                        {cargo.vence}
                      </td>
                      <td className={td}>
                        <span
                          className={`inline-flex h-[22px] items-center whitespace-nowrap rounded-full px-2.5 text-[11px] font-medium ${
                            tonoCargo[cargo.tipo]
                          }`}
                        >
                          {cargo.tipo}
                        </span>
                      </td>
                      <td
                        className={`${td} whitespace-nowrap text-right font-semibold tabular-nums text-on-surface`}
                      >
                        {soles(cargo.monto)}
                      </td>
                      <td className={`${td} text-right`}>
                        <button
                          type="button"
                          onClick={e => {
                            e.stopPropagation()
                            onEditar(cargo)
                          }}
                          aria-label={`Editar ${cargo.concepto}`}
                          title="Editar el cargo"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-[7px] text-on-surface-variant outline-none transition-colors hover:bg-surface-container hover:text-on-surface focus-visible:ring-2 focus-visible:ring-primary"
                        >
                          <Pencil size={14} strokeWidth={1.75} />
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* Total del recibo.
              Sin línea de mora: el colegio no tiene recargo por atraso en el
              modelo —un recargo sería un cargo más, con su concepto—, y la que
              había sumaba quince soles por cuota vencida que después no
              viajaban al servidor: el recibo decía un importe y se cobraba
              otro. */}
          <div className="mt-4 flex justify-end">
            <dl className="w-[240px] space-y-1.5">
              <Total etiqueta="Total a cobrar" valor={soles(total)} fuerte />
            </dl>
          </div>
        </>
      )}
    </section>
  )
}

const th =
  'border-b border-outline-variant px-3 py-2.5 text-left text-[11px] font-semibold text-on-surface-variant'
const td = 'border-b border-outline-variant/60 px-3 py-2.5 text-xs'

/** Fila de totales: rótulo a la izquierda, importe a la derecha. */
function Total({
  etiqueta,
  valor,
  fuerte = false,
}: {
  etiqueta: string
  valor: string
  fuerte?: boolean
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt
        className={`text-[11px] ${fuerte ? 'font-semibold text-on-surface' : 'font-medium text-on-surface-variant'}`}
      >
        {etiqueta}
      </dt>
      <dd
        className={`tabular-nums ${fuerte ? 'text-sm font-bold text-on-surface' : 'text-xs font-semibold text-on-surface'}`}
      >
        {valor}
      </dd>
    </div>
  )
}

/** Alumno ya elegido: avatar, nombre y sus datos de cuenta. */
function AlumnoElegido({ alumno, onQuitar }: { alumno: AlumnoReporte; onQuitar: () => void }) {
  const { ficha } = useFichaAlumno(alumno.id)

  return (
    <div className="rounded-[12px] border border-outline-variant p-3">
      <div className="flex items-start gap-2.5">
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-[11px] font-bold text-white ${
            degradados[semillaTexto(alumno.nombre) % degradados.length]
          }`}
        >
          {iniciales(alumno.nombre)}
        </span>

        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold text-on-surface">{alumno.nombre}</p>
          <p className="truncate text-[11px] font-medium text-on-surface-variant">
            {alumno.aula} · {alumno.nivel}
            {/* Salió del aula, pero lo que debía sigue cobrándose. */}
            {alumno.retirada && ' · Retirado'}
          </p>
        </div>

        <button
          type="button"
          onClick={onQuitar}
          aria-label="Elegir otro alumno"
          title="Elegir otro alumno"
          className="shrink-0 text-on-surface-variant transition-colors hover:text-on-surface"
        >
          <X size={15} strokeWidth={1.75} />
        </button>
      </div>

      <dl className="mt-3 space-y-1">
        <Dato etiqueta="Código" valor={ficha.codigo} />
        <Dato etiqueta="Correo" valor={alumno.email} />
        {ficha.apoderado && (
          <Dato etiqueta={ficha.parentesco ?? 'Apoderado'} valor={ficha.apoderado} />
        )}
      </dl>
    </div>
  )
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="shrink-0 text-[11px] font-medium text-on-surface-variant">{etiqueta}</dt>
      <dd className="min-w-0 truncate text-[11px] font-medium text-on-surface">{valor}</dd>
    </div>
  )
}

/** Buscador con sus coincidencias debajo; hasta seis por vez. */
function BuscadorAlumno({ onElegir }: { onElegir: (alumno: AlumnoReporte) => void }) {
  const [busqueda, setBusqueda] = useState('')
  const { alumnos } = useReportePagos()

  const sugerencias = useMemo(() => {
    const texto = busqueda.trim().toLowerCase()
    if (!texto) return []
    return alumnos
      .filter(
        a =>
          a.nombre.toLowerCase().includes(texto) ||
          a.aula.toLowerCase().includes(texto) ||
          a.email.toLowerCase().includes(texto)
      )
      .slice(0, 6)
  }, [alumnos, busqueda])

  return (
    <div className="relative">
      <Campo>
        <Search size={15} strokeWidth={1.75} className="mr-2.5 shrink-0 text-on-surface-variant" />
        <input
          value={busqueda}
          onChange={e => setBusqueda(e.target.value)}
          placeholder="Buscar por nombre, aula o correo"
          aria-label="Buscar alumno"
          className="h-full w-full min-w-0 bg-transparent text-xs font-medium text-on-surface outline-none placeholder:text-on-surface-variant"
        />
      </Campo>

      {sugerencias.length > 0 && (
        <ul role="listbox" aria-label="Alumnos encontrados" className="absolute z-20 mt-1 max-h-[190px] w-full overflow-y-auto rounded-[16px] border border-outline-variant bg-surface p-1 shadow-[0_12px_28px_-10px_rgba(0,0,0,0.3)]">
          {sugerencias.map(alumno => (
            <li key={alumno.id} role="none">
              <button
                type="button"
                role="option"
                aria-selected={false}
                onClick={() => onElegir(alumno)}
                className="flex w-full items-center gap-2.5 rounded-[12px] px-2.5 py-2 text-left transition-colors hover:bg-surface-container"
              >
                <UserRound
                  size={15}
                  strokeWidth={1.75}
                  className="shrink-0 text-on-surface-variant"
                />
                <span className="min-w-0">
                  <span className="block truncate text-xs font-medium text-on-surface">
                    {alumno.nombre}
                  </span>
                  <span className="block truncate text-[11px] font-medium text-on-surface-variant">
                    {alumno.aula} ·{' '}
                    {alumno.retirada && 'Retirado · '}
                    {alumno.estado === 'Al día' ? 'Al día' : `Debe ${soles(alumno.deuda)}`}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Campo del formulario: píldora con borde. */
function Campo({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-11 w-full min-w-0 items-center rounded-[7px] border border-outline-variant bg-surface px-4 transition-colors focus-within:border-primary">
      {children}
    </div>
  )
}
