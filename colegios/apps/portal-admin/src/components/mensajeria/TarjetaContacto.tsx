import {
  Mail,
  MessageSquare,
  MessagesSquare,
  Phone,
  UserRound,
  type LucideIcon,
} from 'lucide-react'
import { MenuOpciones } from '../ui/explorador'
import AvatarPersona from '../ui/AvatarPersona'
import type { Cuenta, RolCuenta } from '../../data/cuentas'

/* ────────────────────────────────────────────────────────────
   Tarjeta de contacto de Mensajería: quién es arriba y, debajo,
   una línea por cada dato de contacto. Sin divisiones internas
   —la tarjeta es una sola superficie— y el menú va suelto en la
   esquina, fuera del botón que la abre.
   ──────────────────────────────────────────────────────────── */

/** Icono de la fila del vínculo, según de quién sea la cuenta. */
const iconoVinculo: Record<RolCuenta, LucideIcon> = {
  alumnos: UserRound,
  docentes: MessagesSquare,
  padres: UserRound,
}

export default function TarjetaContacto({
  cuenta,
  rol,
  columna,
  ultimo,
  onAbrir,
}: {
  cuenta: Cuenta
  rol: RolCuenta
  /** Rótulo de la fila que cambia con el rol: Aula, Área o Representa a. */
  columna: string
  /** Cuándo fue el último mensaje con esta cuenta. */
  ultimo: string
  onAbrir: () => void
}) {
  const Vinculo = iconoVinculo[rol]

  return (
    <article className="tarjeta-realce relative rounded-[14px] bg-surface shadow-sm">
      {/* El menú vive fuera del botón: no se pueden anidar dos botones */}
      <div className="absolute right-2.5 top-2.5 z-10">
        <MenuOpciones
          etiqueta={cuenta.nombre}
          tamano={15}
          flotante
          opciones={[
            {
              icono: MessagesSquare,
              label: 'Ver conversaciones',
              onClick: onAbrir,
            },
            {
              icono: Mail,
              label: 'Copiar correo',
              onClick: () => navigator.clipboard?.writeText(cuenta.email),
            },
            {
              icono: Phone,
              label: 'Copiar teléfono',
              onClick: () => navigator.clipboard?.writeText(cuenta.telefono),
            },
          ]}
        />
      </div>

      <button
        type="button"
        onClick={onAbrir}
        aria-label={`Ver las conversaciones de ${cuenta.nombre}`}
        className="flex w-full flex-col gap-3.5 p-3.5 text-left outline-none"
      >
        {/* Quién es */}
        <span className="flex min-w-0 items-center gap-2.5 pr-7">
          <span className="relative shrink-0">
            <AvatarPersona nombre={cuenta.nombre} avatarUrl={cuenta.avatarUrl} tam={40} />

            {/* Punto verde: la cuenta está conectada al portal */}
            {cuenta.enLinea && (
              <span
                aria-label="En línea"
                className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-tertiary ring-2 ring-surface"
              />
            )}
          </span>

          <span className="min-w-0">
            <span className="block truncate text-[13px] font-semibold leading-4 text-on-surface">
              {cuenta.nombre}
            </span>
            <span className="mt-0.5 block truncate text-[11px] font-medium text-on-surface-variant">
              {cuenta.detalle}
            </span>
          </span>
        </span>

        {/* Cómo llegarle */}
        <span className="flex flex-col gap-2">
          <Dato icono={Vinculo} etiqueta={columna} valor={cuenta.vinculo} fuerte />
          <Dato icono={Mail} etiqueta="Correo" valor={cuenta.email} />
          <Dato icono={Phone} etiqueta="Teléfono" valor={cuenta.telefono} />
          <Dato icono={MessageSquare} etiqueta="Último mensaje" valor={ultimo} />
        </span>
      </button>
    </article>
  )
}

/** Línea de dato: glifo gris y el valor, sin caja ni separador. */
function Dato({
  icono: Icono,
  etiqueta,
  valor,
  fuerte = false,
}: {
  icono: LucideIcon
  etiqueta: string
  valor: string
  /** El vínculo pesa más que el resto: es lo que ubica a la cuenta. */
  fuerte?: boolean
}) {
  return (
    <span title={`${etiqueta}: ${valor}`} className="flex min-w-0 items-center gap-2">
      <Icono size={14} strokeWidth={1.75} className="shrink-0 text-on-surface-variant" />
      <span
        className={`min-w-0 truncate text-[11px] ${
          fuerte ? 'font-semibold text-on-surface' : 'font-medium text-on-surface-variant'
        }`}
      >
        {valor}
      </span>
    </span>
  )
}
