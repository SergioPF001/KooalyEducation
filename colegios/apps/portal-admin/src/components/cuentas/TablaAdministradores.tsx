import { PencilLine, ShieldCheck } from 'lucide-react'
import { MODULOS_ADMIN, type AccesoAdministrativo } from '@kooaly/api'
import { degradados, iniciales } from '../ui/explorador-utils'

/* ────────────────────────────────────────────────────────────
   Las cuentas con acceso al panel: la dirección, los admin
   completos y las que recibieron módulos sueltos.

   Solo las delegadas se editan desde acá. La dirección no se
   asigna módulos a sí misma, y un admin completo ya los tiene
   todos por su rol: no hay casillas que marcarle.
   ──────────────────────────────────────────────────────────── */

/** Chips visibles antes de resumir el resto en «+N». */
const CHIPS = 3

const PAPEL: Record<string, string> = {
  docente: 'Docente',
  apoderado: 'Padre o apoderado',
  tesoreria: 'Tesorería',
  alumno: 'Alumno',
  admin: 'Administración',
}

const NOMBRE_MODULO = Object.fromEntries(MODULOS_ADMIN.map(m => [m.clave, m.nombre]))

const fecha = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('es-PE', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })

export default function TablaAdministradores({
  accesos,
  onEditar,
  editando,
}: {
  accesos: AccesoAdministrativo[]
  onEditar: (acceso: AccesoAdministrativo) => void
  /** La cuenta abierta en la sección de arriba; su fila queda marcada. */
  editando?: string
}) {
  return (
    <div className="overflow-x-auto rounded-[14px] bg-surface">
      <table className="w-full min-w-[900px] border-collapse text-left">
        <thead>
          <tr className="border-b border-outline-variant">
            {['Cuenta', 'Correo', 'Módulos que administra', 'Desde', 'Estado'].map(titulo => (
              <th
                key={titulo}
                scope="col"
                className="px-4 py-2.5 text-[11px] font-semibold text-on-surface-variant"
              >
                {titulo}
              </th>
            ))}
            <th
              scope="col"
              className="w-[110px] px-4 py-2.5 text-right text-[11px] font-semibold text-on-surface-variant"
            >
              Controles
            </th>
          </tr>
        </thead>

        <tbody>
          {accesos.map(acceso => {
            const delegado = !acceso.completo
            const visibles = acceso.modulos.slice(0, CHIPS)
            const resto = acceso.modulos.length - visibles.length

            return (
              <tr
                key={acceso.usuarioId}
                aria-current={editando === acceso.usuarioId ? 'true' : undefined}
                className={`border-b border-outline-variant/60 transition-colors last:border-b-0 ${
                  editando === acceso.usuarioId
                    ? 'bg-primary-container'
                    : 'hover:bg-surface-container-low'
                }`}
              >
                <td className="h-[52px] px-4">
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-[9px] font-bold text-white ${
                        degradados[acceso.nombre.length % degradados.length]
                      }`}
                    >
                      {iniciales(acceso.nombre)}
                    </span>
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate text-[11.5px] font-semibold text-on-surface">
                        {acceso.nombre}
                      </span>
                      <span className="truncate text-[11px] text-on-surface-variant">
                        {PAPEL[acceso.papel] ?? acceso.papel}
                      </span>
                    </span>
                  </span>
                </td>

                <td className="px-4 text-[11px] text-on-surface-variant">{acceso.email}</td>

                <td className="px-4">
                  {acceso.completo ? (
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-on-surface">
                      <ShieldCheck size={14} strokeWidth={2} className="text-on-surface-variant" />
                      {acceso.superAdmin ? 'Dirección · todo el panel' : 'Todo el panel'}
                    </span>
                  ) : (
                    <span className="flex flex-wrap items-center gap-1.5">
                      {visibles.map(clave => (
                        <span
                          key={clave}
                          className="inline-flex h-[22px] items-center rounded-full bg-surface-container px-2.5 text-[10px] font-semibold text-on-surface"
                        >
                          {NOMBRE_MODULO[clave]}
                        </span>
                      ))}
                      {resto > 0 && (
                        <span
                          title={acceso.modulos
                            .slice(CHIPS)
                            .map(clave => NOMBRE_MODULO[clave])
                            .join(', ')}
                          className="inline-flex h-[22px] items-center rounded-full px-1.5 text-[10px] font-semibold text-on-surface-variant"
                        >
                          +{resto}
                        </span>
                      )}
                    </span>
                  )}
                </td>

                <td className="px-4 text-[11px] tabular-nums text-on-surface-variant">
                  {acceso.desde ? fecha(acceso.desde) : '—'}
                </td>

                <td className="px-4">
                  <span
                    className={`inline-flex h-[22px] w-[74px] items-center justify-center rounded-full text-[10px] font-semibold ${
                      acceso.activa
                        ? 'bg-success-container text-on-success-container'
                        : 'border border-outline-variant text-on-surface-variant'
                    }`}
                  >
                    {acceso.activa ? 'Activa' : 'Inactiva'}
                  </span>
                </td>

                <td className="px-4 text-right">
                  {delegado ? (
                    <button
                      type="button"
                      onClick={() => onEditar(acceso)}
                      className="inline-flex h-7 items-center gap-1.5 rounded-[7px] px-2.5 text-[11px] font-semibold text-primary transition-colors hover:bg-surface-container"
                    >
                      <PencilLine size={13} strokeWidth={2} />
                      Permisos
                    </button>
                  ) : (
                    <span className="text-[11px] text-on-surface-variant/70">—</span>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
