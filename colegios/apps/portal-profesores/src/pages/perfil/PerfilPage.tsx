import { useMemo, useState } from 'react'
import {
  User,
  Mail,
  Lock,
  BriefcaseBusiness,
  UserCheck,
  IdCard,
  Phone,
  type LucideIcon,
} from 'lucide-react'
import Sidebar from '../../components/layout/Sidebar'
import TopNavBar from '../../components/layout/TopNavBar'
import MobileNav from '../../components/layout/MobileNav'
import { LegajoDocenteEsqueleto } from '../../components/esqueletos/Perfil'
import { AvatarPerfil, Esqueleto, EstadoCarga, FormularioCambioContrasena, PerfilGeneral, SeguridadDeCuenta, useCamposActualizados, recurso } from '@kooaly/api'
import { contacto } from '../../data/cuenta'
import { useCuenta, useFichaDocente } from '../../datos'

const tabs = ['General', 'Cuenta'] as const
type Tab = (typeof tabs)[number]

export default function PerfilPage() {
  const cuenta = useCuenta()
  const { docencia, tutoria, datos, cargando, error, recargar } = useFichaDocente()
  const [tab, setTab] = useState<Tab>('General')

  /* Nombre y correo salen de la sesión, que se renueva sola cuando
     administración los cambia desde Cuentas: el que cambió pasa un instante
     por el esqueleto y aparece con el valor nuevo, sin recargar la página. */
  const encabezado = useMemo(
    () => ({ nombre: `${cuenta.nombre} ${cuenta.apellido}`, email: cuenta.email }),
    [cuenta.nombre, cuenta.apellido, cuenta.email]
  )
  const cambiado = useCamposActualizados(encabezado)

  /* La cabecera —portada, retrato, nombre y correo— sale de la sesión, que ya
     está en memoria: solo se espera por el legajo, y eso es lo único que se
     cubre. Se pregunta por `datos` y no por los campos de `docencia`, que
     traen guiones por omisión y nunca están vacíos. */
  const primeraCarga = cargando && datos === null

  return (
    <div className="portal-shell flex h-screen overflow-hidden bg-background text-on-background">
      <Sidebar />

      <div className="portal-content flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
        <div className="h-16 w-full shrink-0">
          <TopNavBar />
        </div>

        <main className="flex-1 overflow-y-auto overscroll-contain bg-background pb-20 md:pb-0">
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
                {/* El correo sale de la sesión y está desde el primer
                    render; el cargo y la tutoría vienen con el legajo. */}
                <MetaPill icon={Mail}>
                  {cambiado.has('email') ? <Esqueleto className="h-3 w-40" /> : cuenta.email}
                </MetaPill>
                <MetaPill icon={BriefcaseBusiness}>
                  {primeraCarga ? <Esqueleto className="h-3 w-20" /> : docencia.cargo}
                </MetaPill>
                {!primeraCarga && tutoria.esTutor && (
                  <MetaPill icon={UserCheck}>
                    Tutora {tutoria.grado} · {tutoria.seccion}
                  </MetaPill>
                )}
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

            {/* Una sola petición arriba: dos pestañas pidiendo el mismo
                legajo serían dos viajes idénticos. */}
            <EstadoCarga
              cargando={cargando && !primeraCarga}
              error={error}
              recargar={recargar}
              que="tu legajo"
            />
            {/* General trae su propio perfil —biografía, redes, datos
                personales— y su propio esqueleto; el legajo solo lo
                necesita la pestaña Cuenta. */}
            {tab === 'General' ? (
              <PerfilGeneral papel="docente" />
            ) : primeraCarga ? (
              <LegajoDocenteEsqueleto />
            ) : (
              <CuentaTab cuenta={cuenta} docencia={docencia} />
            )}
          </div>
        </main>
      </div>

      <MobileNav />
    </div>
  )
}

type DatosDocente = ReturnType<typeof useFichaDocente>

/* ── Pestaña Cuenta ── */

function CuentaTab({
  cuenta,
  docencia,
}: {
  cuenta: ReturnType<typeof useCuenta>
  docencia: DatosDocente['docencia']
}) {
  return (
    <>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card title="Acceso">
          <Field icon={Mail} label="Correo">
            <Editable key={cuenta.email} defaultValue={cuenta.email} type="email" />
          </Field>
          <Field icon={Phone} label="Teléfono">
            <Editable defaultValue={contacto.telefono} placeholder="Número de celular" type="tel" />
          </Field>
          <Field icon={IdCard} label="Usuario">
            <Readonly>{docencia.codigo}</Readonly>
          </Field>

          <div className="flex justify-end border-t border-outline-variant pt-4">
            <button
              type="button"
              className="rounded-[7px] bg-primary px-5 py-2 text-sm font-bold text-on-primary transition-opacity hover:opacity-90 active:scale-95"
            >
              Guardar
            </button>
          </div>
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
  className = '',
  children,
}: {
  title: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <div className={`rounded-2xl border border-outline-variant bg-surface p-6 ${className}`}>
      <div className="mb-5 border-b border-outline-variant pb-4">
        <h2 className="text-base font-semibold text-on-surface">{title}</h2>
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
      <label className="flex items-center gap-2 text-sm font-medium text-on-surface">
        <Icon size={16} strokeWidth={1.75} className="text-on-surface-variant" />
        {label}
      </label>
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

/** Campo editable; comparte alto y radio con `Readonly` para que la grilla no salte. */
function Editable({
  defaultValue,
  placeholder,
  type = 'text',
}: {
  defaultValue?: string
  placeholder?: string
  type?: 'text' | 'email' | 'tel' | 'password'
}) {
  return (
    <input
      type={type}
      defaultValue={defaultValue}
      placeholder={placeholder}
      className="w-full rounded-[10px] border border-outline-variant bg-surface-container-low px-3 py-2 text-sm text-on-surface outline-none transition-colors placeholder:text-on-surface-variant focus:border-primary"
    />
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
