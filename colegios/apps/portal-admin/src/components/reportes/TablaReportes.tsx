import { Download, Eye, FileText, Mail, Receipt } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { MenuOpciones } from '../ui/explorador'
import { useExportar } from '../exportar/useExportar'
import { estadoDeCuenta, reporteDeAlumno } from '../exportar/alumno'
import AvatarPersona from '../ui/AvatarPersona'
import { soles, type AlumnoReporte } from '../../data/reportes'

/* ────────────────────────────────────────────────────────────
   Lista de alumnos de Reportes. Cada fila es una tarjeta con su
   propio borde —no una fila de tabla corrida—, así la lista se
   lee de un vistazo y el hover señala al alumno completo.

   La fila entera abre el alumno: los botones de la derecha son
   atajos y cortan la propagación para no abrirlo dos veces.
   ──────────────────────────────────────────────────────────── */

const COLUMNAS = [
  { key: 'alumno', label: 'Alumno', ancho: '28%' },
  { key: 'aula', label: 'Aula', ancho: '10%' },
  { key: 'email', label: 'Correo', ancho: '22%' },
  { key: 'ultimoPago', label: 'Último pago', ancho: '12%' },
  { key: 'pagos', label: 'Pagos', ancho: '8%' },
  { key: 'estado', label: 'Estado', ancho: '12%' },
  { key: 'controles', label: 'Controles', ancho: '8%' },
] as const

/** Bordes y medidas de la celda: juntas dibujan la tarjeta de la fila. */
const celda = 'h-[58px] border-y border-outline-variant px-3 align-middle transition-colors'

/** Fondo de la fila. El borde no se mueve, para que la lista no vibre. */
const fondo = 'bg-surface group-hover:bg-surface-container-low'

export default function TablaReportes({
  alumnos,
  onElegir,
}: {
  alumnos: AlumnoReporte[]
  /** Abre el reporte del alumno; lo dispara la fila entera. */
  onElegir: (alumno: AlumnoReporte) => void
}) {
  const navigate = useNavigate()
  const { exportar, ocupado, error } = useExportar()

  return (
    <div className="overflow-x-auto rounded-[14px] bg-surface p-3">
      {(ocupado || error) && (
        <p
          role={error ? 'alert' : 'status'}
          className={`px-3 pb-1 text-[11px] font-medium ${error ? 'text-error' : 'text-on-surface-variant'}`}
        >
          {error ?? 'Generando el archivo…'}
        </p>
      )}
      <table className="w-full min-w-[980px] table-fixed border-separate border-spacing-y-2">
        <colgroup>
          {COLUMNAS.map(columna => (
            <col key={columna.key} style={{ width: columna.ancho }} />
          ))}
        </colgroup>

        <thead>
          <tr>
            {COLUMNAS.map(columna => (
              <th
                key={columna.key}
                scope="col"
                className={`px-3 pb-1 text-[11px] font-semibold text-on-surface-variant ${
                  columna.key === 'controles' ? 'text-right' : 'text-left'
                }`}
              >
                {columna.label}
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          {alumnos.map(alumno => {
            const tono = `${celda} ${fondo}`

            return (
              <tr
                key={alumno.id}
                role="button"
                tabIndex={0}
                aria-label={`Abrir el reporte de ${alumno.nombre}`}
                onClick={() => onElegir(alumno)}
                onKeyDown={e => {
                  if (e.key !== 'Enter' && e.key !== ' ') return
                  e.preventDefault()
                  onElegir(alumno)
                }}
                className="group cursor-pointer outline-none"
              >
                {/* Identidad: avatar, nombre y, debajo, su nivel */}
                <td className={`${tono} rounded-l-[12px] border-l pl-3.5`}>
                  <span className="flex items-center gap-2.5">
                    <AvatarPersona nombre={alumno.nombre} avatarUrl={alumno.avatarUrl} tam={36} />

                    <span className="min-w-0">
                      <span className="block truncate text-xs font-semibold text-on-surface">
                        {alumno.nombre}
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] font-medium text-on-surface-variant">
                        {alumno.nivel} · desde {alumno.desde}
                      </span>
                    </span>
                  </span>
                </td>

                <td className={tono}>
                  <span className="block truncate text-xs font-medium text-on-surface">
                    {alumno.aula}
                  </span>
                </td>

                <td className={tono}>
                  <span className="block truncate text-xs font-medium text-primary">
                    {alumno.email}
                  </span>
                </td>

                <td className={tono}>
                  <span className="block truncate text-xs font-medium text-on-surface-variant">
                    {alumno.ultimoPago}
                  </span>
                </td>

                <td className={tono}>
                  <span className="text-xs font-semibold tabular-nums text-on-surface">
                    {alumno.pagos}
                  </span>
                </td>

                {/* Estado: al día, o cuánto debe. La beca acompaña al rótulo. */}
                <td className={tono}>
                  <span className="flex flex-col items-start gap-0.5">
                    <span
                      className={`inline-flex h-[22px] items-center rounded-full px-2.5 text-[11px] font-medium ${
                        alumno.estado === 'Al día'
                          ? 'bg-tertiary-container text-on-tertiary-container'
                          : 'bg-error-container text-on-error-container'
                      }`}
                    >
                      {alumno.estado === 'Al día' ? 'Al día' : soles(alumno.deuda)}
                    </span>
                    {alumno.beca && (
                      <span className="text-[10px] font-medium text-on-surface-variant">
                        Becado
                      </span>
                    )}
                  </span>
                </td>

                <td className={`${tono} rounded-r-[12px] border-r pr-3.5`}>
                  {/* Los atajos no deben abrir el alumno por segunda vez */}
                  <span
                    className="flex items-center justify-end gap-1"
                    onClick={e => e.stopPropagation()}
                  >
                    <BotonFila
                      etiqueta={`Ver el reporte de ${alumno.nombre}`}
                      onClick={() => onElegir(alumno)}
                    >
                      <Eye size={15} strokeWidth={2} />
                    </BotonFila>

                    <BotonFila
                      etiqueta={`Descargar el reporte de ${alumno.nombre}`}
                      onClick={() => void exportar('pdf', () => reporteDeAlumno(alumno))}
                    >
                      <Download size={15} strokeWidth={2} />
                    </BotonFila>

                    <MenuOpciones
                      etiqueta={alumno.nombre}
                      tamano={15}
                      flotante
                      tono="text-primary hover:text-primary-hover"
                      opciones={[
                        {
                          icono: FileText,
                          label: 'Estado de cuenta',
                          onClick: () => void exportar('pdf', () => estadoDeCuenta(alumno)),
                        },
                        {
                          icono: Receipt,
                          label: 'Ver comprobantes',
                          onClick: () => navigate(`/reportes/${alumno.id}?vista=comprobantes`),
                        },
                        {
                          icono: Mail,
                          label: 'Copiar correo',
                          onClick: () => navigator.clipboard?.writeText(alumno.email),
                        },
                      ]}
                    />
                  </span>
                </td>
              </tr>
            )
          })}

          {alumnos.length === 0 && (
            <tr>
              <td
                colSpan={COLUMNAS.length}
                className="rounded-[12px] bg-surface px-4 py-10 text-center text-xs font-medium text-on-surface-variant"
              >
                No hay alumnos que coincidan con la búsqueda.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}

/** Botón de la fila: glifo azul suelto; al pasar el mouse solo cambia el tono. */
function BotonFila({
  children,
  etiqueta,
  onClick,
}: {
  children: React.ReactNode
  etiqueta: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={etiqueta}
      title={etiqueta}
      className="flex h-7 w-7 items-center justify-center text-primary transition-colors hover:text-primary-hover"
    >
      {children}
    </button>
  )
}
