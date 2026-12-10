import {
  CakeSlice,
  CalendarCheck,
  CreditCard,
  GraduationCap,
  IdCard,
  Mail,
  MapPin,
  Phone,
  ShieldUser,
  type LucideIcon,
} from 'lucide-react'
import AvatarPersona from '../ui/AvatarPersona'
import { soles, type AlumnoReporte } from '../../data/reportes'
import { useFichaAlumno } from '../../datos'

/* ────────────────────────────────────────────────────────────
   Columna izquierda del reporte: quién es el alumno y los datos
   de su cuenta. Es solo lectura —la edición vive en Cuentas—,
   así que los campos van como filas y no como formulario.
   ──────────────────────────────────────────────────────────── */

export default function FichaAlumno({ alumno }: { alumno: AlumnoReporte }) {
  const { ficha } = useFichaAlumno(alumno.id)

  const cuenta: { icono: LucideIcon; label: string; valor: string }[] = [
    {
      icono: GraduationCap,
      label: 'Aula',
      valor: `${alumno.aula} · ${alumno.nivel}`,
    },
    { icono: IdCard, label: 'Código de matrícula', valor: ficha.codigo },
    {
      icono: CreditCard,
      label: ficha.tipoDocumento ?? 'DNI',
      valor: ficha.dni,
    },
    { icono: Mail, label: 'Correo', valor: ficha.correo },
    { icono: Phone, label: 'Teléfono', valor: ficha.telefonoAlumno },
    { icono: CakeSlice, label: 'Nacimiento', valor: ficha.nacimiento },
    {
      icono: MapPin,
      label: 'Dirección',
      valor: ficha.direccion,
    },
    {
      icono: CalendarCheck,
      label: 'Matriculado desde',
      valor: ficha.matricula,
    },
  ]

  const apoderado: { icono: LucideIcon; label: string; valor: string }[] = ficha.apoderado
    ? [
        { icono: ShieldUser, label: ficha.parentesco ?? 'Apoderado', valor: ficha.apoderado },
        { icono: Phone, label: 'Teléfono', valor: ficha.telefonoApoderado },
        { icono: Mail, label: 'Correo', valor: ficha.correoApoderado },
      ]
    : []

  return (
    <aside className="flex flex-col rounded-[14px] bg-surface p-[18px]">
      {/* Identidad */}
      <div className="flex flex-col items-center px-2 pb-1 pt-2 text-center">
        <AvatarPersona nombre={alumno.nombre} avatarUrl={alumno.avatarUrl} tam={88} />

        <h2 className="mt-3 text-sm font-semibold leading-5 text-on-surface">{alumno.nombre}</h2>
        <p className="mt-0.5 break-all text-[11px] font-medium text-on-surface-variant">
          {alumno.email}
        </p>

        <span
          className={`mt-3 inline-flex h-[24px] items-center rounded-full px-3 text-[11px] font-medium ${
            alumno.estado === 'Al día'
              ? 'bg-tertiary-container text-on-tertiary-container'
              : 'bg-error-container text-on-error-container'
          }`}
        >
          {alumno.estado === 'Al día' ? 'Al día' : `Debe ${soles(alumno.deuda)}`}
        </span>

        {alumno.beca && (
          <span className="mt-1.5 text-[11px] font-medium text-on-surface-variant">
            Con beca vigente
          </span>
        )}
      </div>

      <Separador />

      <Grupo titulo="Datos de la cuenta" filas={cuenta} />

      {apoderado.length > 0 && (
        <>
          <Separador />
          <Grupo titulo="Apoderado" filas={apoderado} />
        </>
      )}
    </aside>
  )
}

function Separador() {
  return <div className="my-4 h-px bg-outline-variant" />
}

/** Bloque de la ficha: rótulo de sección y sus filas de dato. */
function Grupo({
  titulo,
  filas,
}: {
  titulo: string
  filas: { icono: LucideIcon; label: string; valor: string }[]
}) {
  return (
    <section>
      <h3 className="mb-2 text-[11px] font-semibold text-on-surface-variant">{titulo}</h3>

      <ul className="space-y-2.5">
        {filas.map(({ icono: Icono, label, valor }) => (
          <li key={label} className="flex items-start gap-2.5">
            <Icono
              size={15}
              strokeWidth={1.75}
              className="mt-0.5 shrink-0 text-on-surface-variant"
            />
            <div className="min-w-0">
              <p className="text-[10px] font-medium text-on-surface-variant">{label}</p>
              <p className="break-words text-[11px] font-medium text-on-surface">{valor}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
