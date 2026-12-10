import { ChevronDown, CircleCheck, CircleSlash, Copy, Trash2 } from 'lucide-react'
import type { Cuenta } from '../../data/cuentas'
import { MenuOpciones } from '../ui/explorador'
import AvatarPersona from '../ui/AvatarPersona'

/** Columnas por las que se puede ordenar la tabla. */
export type Campo = 'nombre' | 'vinculo' | 'email' | 'telefono' | 'alta' | 'activa'
export type Orden = { campo: Campo; asc: boolean }

type Props = {
  /** Filas ya filtradas, ordenadas y recortadas por la paginación. */
  cuentas: Cuenta[]
  /** Rótulo de la columna que cambia con el rol: Aula, Área o Representa a. */
  columna: string
  orden: Orden
  onOrdenar: (campo: Campo) => void
  seleccion: Set<string>
  onElegir: (id: string) => void
  onAlternarEstado: (id: string) => void
  onEliminar: (id: string) => void
  /** Fila que llega desde el carrusel; se resalta unos segundos. */
  resaltada?: string
  /** Abre la cuenta para editarla; lo dispara la fila entera. */
  onAbrir: (cuenta: Cuenta) => void
}

export default function TablaCuentas({
  cuentas,
  columna,
  orden,
  onOrdenar,
  seleccion,
  onElegir,
  onAlternarEstado,
  onEliminar,
  resaltada,
  onAbrir,
}: Props) {
  return (
    <div className="overflow-x-auto rounded-[14px] bg-surface">
      <table className="w-full min-w-[940px] border-collapse text-left">
        <thead>
          <tr className="border-b border-outline-variant">
            {/* La cabecera no lleva casilla: la selección se hace fila a fila. */}
            <th scope="col" className="w-10 px-3 py-0" />
            <Cabecera campo="nombre" orden={orden} onOrdenar={onOrdenar}>
              Cuenta
            </Cabecera>
            <Cabecera campo="vinculo" orden={orden} onOrdenar={onOrdenar}>
              {columna}
            </Cabecera>
            <Cabecera campo="email" orden={orden} onOrdenar={onOrdenar}>
              Correo
            </Cabecera>
            <Cabecera campo="telefono" orden={orden} onOrdenar={onOrdenar}>
              Teléfono
            </Cabecera>
            <Cabecera campo="alta" orden={orden} onOrdenar={onOrdenar}>
              Alta
            </Cabecera>
            <Cabecera campo="activa" orden={orden} onOrdenar={onOrdenar} ancho={110}>
              Estado
            </Cabecera>
            <th
              scope="col"
              className="w-[124px] px-3 py-2.5 text-right text-[11px] font-semibold text-on-surface-variant"
            >
              Controles
            </th>
          </tr>
        </thead>

        <tbody>
          {cuentas.map(cuenta => (
            <tr
              key={cuenta.id}
              role="button"
              tabIndex={0}
              aria-label={`Editar la cuenta de ${cuenta.nombre}`}
              onClick={() => onAbrir(cuenta)}
              onKeyDown={e => {
                if (e.key !== 'Enter' && e.key !== ' ') return
                e.preventDefault()
                onAbrir(cuenta)
              }}
              className={`group cursor-pointer border-b border-outline-variant/60 outline-none transition-colors last:border-b-0 ${
                resaltada === cuenta.id ? 'bg-primary-container' : 'hover:bg-surface-container-low'
              }`}
            >
              <td className="px-3">
                <input
                  type="checkbox"
                  checked={seleccion.has(cuenta.id)}
                  onClick={e => e.stopPropagation()}
                  onChange={() => onElegir(cuenta.id)}
                  aria-label={`Seleccionar ${cuenta.nombre}`}
                  className="h-4 w-4 cursor-pointer rounded-[5px] accent-primary"
                />
              </td>

              <td className="h-[46px] px-3">
                <span className="flex min-w-0 items-center gap-2.5">
                  <AvatarPersona nombre={cuenta.nombre} avatarUrl={cuenta.avatarUrl} tam={28} />
                  <span className="flex min-w-0 items-baseline gap-2">
                    <span className="truncate text-[11.5px] font-semibold text-on-surface">
                      {cuenta.nombre}
                    </span>
                    <span className="truncate text-[11px] text-on-surface-variant">
                      {cuenta.detalle}
                    </span>
                  </span>
                </span>
              </td>

              <td className="px-3 text-[11px] font-medium text-on-surface">{cuenta.vinculo}</td>
              <td className="px-3 text-[11px] text-on-surface-variant">{cuenta.email}</td>
              <td className="px-3 text-[11px] tabular-nums text-on-surface-variant">
                {cuenta.telefono}
              </td>
              <td className="px-3 text-[11px] tabular-nums text-on-surface-variant">
                {cuenta.alta}
              </td>

              <td className="px-3">
                {/* Ancho fijo: si la píldora creciera al pasar a «Inactiva»,
                    la columna se ensancharía y correría los controles de
                    todas las filas, no solo los de la que cambió. */}
                <span
                  className={`inline-flex h-[22px] w-[74px] items-center justify-center rounded-full text-[10px] font-semibold transition-colors ${
                    cuenta.activa
                      ? 'bg-success-container text-on-success-container'
                      : 'border border-outline-variant text-on-surface-variant'
                  }`}
                >
                  {cuenta.activa ? 'Activa' : 'Inactiva'}
                </span>
              </td>

              {/* Los controles no deben abrir la cuenta además de lo suyo */}
              <td className="px-3" onClick={e => e.stopPropagation()}>
                <span className="flex items-center justify-end gap-0.5">
                  <BotonFila
                    etiqueta={
                      cuenta.activa ? `Desactivar ${cuenta.nombre}` : `Activar ${cuenta.nombre}`
                    }
                    onClick={() => onAlternarEstado(cuenta.id)}
                  >
                    {cuenta.activa ? (
                      <CircleSlash size={14} strokeWidth={2} />
                    ) : (
                      <CircleCheck size={14} strokeWidth={2} />
                    )}
                  </BotonFila>

                  <BotonFila
                    etiqueta={`Eliminar ${cuenta.nombre}`}
                    peligro
                    onClick={() => onEliminar(cuenta.id)}
                  >
                    <Trash2 size={14} strokeWidth={2} />
                  </BotonFila>

                  <MenuOpciones
                    etiqueta={cuenta.nombre}
                    tamano={14}
                    flotante
                    opciones={[
                      {
                        icono: Copy,
                        label: 'Copiar correo',
                        onClick: () => navigator.clipboard?.writeText(cuenta.email),
                      },
                      {
                        icono: cuenta.activa ? CircleSlash : CircleCheck,
                        label: cuenta.activa ? 'Desactivar cuenta' : 'Activar cuenta',
                        onClick: () => onAlternarEstado(cuenta.id),
                      },
                      {
                        icono: Trash2,
                        label: 'Eliminar',
                        onClick: () => onEliminar(cuenta.id),
                        peligro: true,
                      },
                    ]}
                  />
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {cuentas.length === 0 && (
        <p className="px-4 py-10 text-center text-[11px] font-medium text-on-surface-variant">
          No hay cuentas que coincidan con la búsqueda.
        </p>
      )}
    </div>
  )
}

/** Cabecera ordenable: la flecha apunta al sentido activo y se atenúa en el resto. */
function Cabecera({
  campo,
  orden,
  onOrdenar,
  children,
  /** Ancho fijo, para las columnas cuyo contenido cambia de tamaño. */
  ancho,
}: {
  campo: Campo
  orden: Orden
  onOrdenar: (campo: Campo) => void
  children: React.ReactNode
  ancho?: number
}) {
  const activo = orden.campo === campo

  return (
    <th scope="col" style={ancho ? { width: ancho } : undefined} className="px-3 py-2.5">
      <button
        type="button"
        onClick={() => onOrdenar(campo)}
        aria-label={`Ordenar por ${children}`}
        className={`flex items-center gap-1.5 text-[11px] font-semibold transition-colors ${
          activo ? 'text-on-surface' : 'text-on-surface-variant hover:text-on-surface'
        }`}
      >
        {children}
        <ChevronDown
          size={13}
          strokeWidth={2}
          className={`shrink-0 transition-transform ${activo ? '' : 'opacity-40'} ${
            activo && !orden.asc ? 'rotate-180' : ''
          }`}
        />
      </button>
    </th>
  )
}

/** Control de fila: glifo suelto con su propia área de pulsación. */
function BotonFila({
  children,
  etiqueta,
  peligro = false,
  onClick,
}: {
  children: React.ReactNode
  etiqueta: string
  peligro?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={etiqueta}
      title={etiqueta}
      className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors ${
        peligro
          ? 'text-on-surface-variant hover:bg-error-container hover:text-error'
          : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
      }`}
    >
      {children}
    </button>
  )
}
