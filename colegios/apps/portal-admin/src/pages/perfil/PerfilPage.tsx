import { useMemo, useState } from 'react'
import { BadgeCheck, Lock, Mail, User, type LucideIcon } from 'lucide-react'
import AppShell from '../../components/layout/AppShell'
import { useCuenta } from '../../datos'
import {
  AvatarPerfil,
  Esqueleto,
  FormularioCambioContrasena,
  PerfilGeneral,
  SeguridadDeCuenta,
  recurso,
  useCamposActualizados,
} from '@kooaly/api'

const tabs = ['General', 'Cuenta'] as const
type Tab = (typeof tabs)[number]

/**
 * Mi perfil en el panel: la misma composición que en los demás portales
 * —portada, identidad centrada, pestañas y tarjetas—.
 *
 * Administración no tiene ficha escolar: sin fecha de nacimiento, dirección
 * ni código. Lo que cuenta es la cuenta —el correo, la contraseña, el segundo
 * factor y las sesiones— y el tipo de cuenta, que dice qué administra.
 */
export default function PerfilPage() {
  /* La cuenta en sesión, no una escrita en el portal: quien abre su perfil
     tiene que verse a sí mismo. */
  const cuenta = useCuenta()
  const [tab, setTab] = useState<Tab>('General')

  /* Nombre y correo salen de la sesión, que se renueva sola cuando se cambian
     desde Cuentas: el que cambió pasa un instante por el esqueleto y aparece
     con el valor nuevo, sin recargar la página. */
  const encabezado = useMemo(
    () => ({ nombre: cuenta.nombreCompleto, email: cuenta.email }),
    [cuenta.nombreCompleto, cuenta.email]
  )
  const cambiado = useCamposActualizados(encabezado)

  return (
    <AppShell title="Mi perfil" bare>
      <div className="mx-auto w-full max-w-[1280px] px-6 py-6">
        {/* Portada */}
        <div className="h-52 w-full overflow-hidden rounded-2xl bg-surface-container sm:h-64">
          <img src={recurso('/perfil-fondo.png')} alt="" className="h-full w-full object-cover" />
        </div>

        {/* Cabecera de perfil */}
        <div className="-mt-16 flex flex-col items-center">
          <AvatarPerfil
            avatarUrl={cuenta.avatar}
            nombre={encabezado.nombre}
            fallback={<User size={56} strokeWidth={1.5} className="text-on-surface-variant" />}
          />

          {cambiado.has('nombre') ? (
            <Esqueleto className="mt-4 h-9 w-72" />
          ) : (
            <h1 className="mt-4 text-[30px] font-bold leading-9 text-on-surface">
              {encabezado.nombre}
            </h1>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            <MetaPill icon={Mail}>
              {cambiado.has('email') ? <Esqueleto className="h-3 w-40" /> : cuenta.email}
            </MetaPill>
            <MetaPill icon={BadgeCheck}>{cuenta.tipoCuenta}</MetaPill>
          </div>
        </div>

        {/* Pestañas */}
        <div className="mt-6 flex gap-8 border-b border-outline-variant">
          {tabs.map(t => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`-mb-px border-b-2 pb-2.5 text-sm transition-colors ${
                tab === t
                  ? 'border-primary font-semibold text-primary'
                  : 'border-transparent font-medium text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {/* General trae su propio perfil —biografía, datos y redes—, con su
            esqueleto y su «Guardar cambios». */}
        {tab === 'General' ? (
          <PerfilGeneral papel="admin" tipoCuenta={cuenta.tipoCuenta} />
        ) : (
          <CuentaTab cuenta={cuenta} />
        )}
      </div>
    </AppShell>
  )
}

/* ── Pestaña Cuenta ── */

function CuentaTab({ cuenta }: { cuenta: ReturnType<typeof useCuenta> }) {
  return (
    <>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card title="Acceso" subtitle="Con este correo se entra al panel. Se cambia desde Cuentas.">
          <Field icon={Mail} label="Correo">
            <Readonly>{cuenta.email}</Readonly>
          </Field>
          <Field icon={BadgeCheck} label="Tipo de cuenta">
            <Readonly>{cuenta.tipoCuenta}</Readonly>
          </Field>
        </Card>

        <Card title="Contraseña">
          <FormularioCambioContrasena />
        </Card>
      </div>

      {/* Verificación en dos pasos, avisos de inicio de sesión y sesiones
          abiertas: lo de la cuenta, guardado en el servidor al pulsar. */}
      <SeguridadDeCuenta />
    </>
  )
}

/* ── Componentes ── */

/**
 * Contenedor de un apartado del perfil: filete gris delgado y sin sombra, el
 * mismo canto que `PerfilGeneral` y `SeguridadDeCuenta`.
 */
function Card({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle?: string
  children: React.ReactNode
}) {
  return (
    <div className="rounded-2xl border border-outline-variant bg-surface p-6">
      <div className="mb-5 border-b border-outline-variant pb-4">
        <h2 className="text-base font-semibold text-on-surface">{title}</h2>
        {subtitle && <p className="mt-1 text-sm font-normal text-on-surface-variant">{subtitle}</p>}
      </div>
      <div className="space-y-4">{children}</div>
    </div>
  )
}

function Field({
  icon: Icon,
  label,
  children,
}: {
  icon: LucideIcon
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="space-y-2">
      <p className="flex items-center gap-2 text-sm font-medium text-on-surface">
        <Icon size={16} strokeWidth={1.75} className="text-on-surface-variant" />
        {label}
      </p>
      {children}
    </div>
  )
}

/** Valor de solo lectura, con candado para señalar que no se puede editar. */
function Readonly({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex w-full items-center justify-between gap-2 rounded-[10px] border border-outline-variant bg-surface-container-low/50 px-3 py-2 text-sm text-on-surface">
      <span className="truncate">{children}</span>
      <Lock size={13} strokeWidth={1.75} className="shrink-0 text-on-surface-variant" />
    </div>
  )
}

function MetaPill({ icon: Icon, children }: { icon: LucideIcon; children: React.ReactNode }) {
  return (
    <span className="flex items-center gap-2 rounded-full border border-outline-variant bg-surface-container/60 px-3 py-1.5 text-sm text-on-surface-variant">
      <Icon size={14} strokeWidth={1.75} />
      {children}
    </span>
  )
}
