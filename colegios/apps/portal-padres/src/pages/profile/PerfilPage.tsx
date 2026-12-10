import { useMemo, useState } from 'react'
import { IdCard, Lock, Mail, School, User, Users, type LucideIcon } from 'lucide-react'
import Sidebar from '../../components/layout/Sidebar'
import TopNavBar from '../../components/layout/TopNavBar'
import MobileNav from '../../components/layout/MobileNav'
import { useChild } from '../../context/child-context'
import { useCuenta, usePerfilApoderado } from '../../datos'
import {
  AvatarPerfil,
  Esqueleto,
  EstadoCarga,
  FormularioCambioContrasena,
  PerfilGeneral,
  SeguridadDeCuenta,
  recurso,
  useCamposActualizados,
} from '@kooaly/api'

const tabs = ['General', 'Cuenta'] as const
type Tab = (typeof tabs)[number]

/**
 * Misma composición del perfil de alumnos: portada, identidad centrada,
 * pestañas y tarjetas. Solo cambian los datos que el colegio registra para
 * un apoderado y nunca se introducen valores de ejemplo como si fueran reales.
 */
export default function PerfilPage() {
  const cuenta = useCuenta()
  const { hijos } = useChild()
  const { perfil, cargando, error, recargar } = usePerfilApoderado()
  const [tab, setTab] = useState<Tab>('General')

  const encabezado = useMemo(
    () => ({ nombre: cuenta.nombreCompleto, email: cuenta.email }),
    [cuenta.nombreCompleto, cuenta.email],
  )
  const cambiado = useCamposActualizados(encabezado)
  const primeraCarga = cargando && !perfil

  return (
    <div className="portal-shell flex h-screen overflow-hidden bg-background text-on-background">
      <Sidebar />

      <div className="portal-content flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
        <div className="h-16 w-full shrink-0"><TopNavBar /></div>

        <main className="flex-1 overflow-y-auto overscroll-contain bg-background pb-20 md:pb-0">
          <div className="mx-auto w-full max-w-[1280px] px-6 py-6">
            <div className="h-52 w-full overflow-hidden rounded-2xl bg-surface-container sm:h-64">
              <img src={recurso('/perfil-fondo.png')} alt="" className="h-full w-full object-cover" />
            </div>

            <div className="-mt-16 flex flex-col items-center">
              <AvatarPerfil
                avatarUrl={cuenta.avatar}
                nombre={encabezado.nombre}
                fallback={<User size={56} strokeWidth={1.5} className="text-on-surface-variant" />}
              />
              {cambiado.has('nombre') ? (
                <Esqueleto className="mt-4 h-9 w-72" />
              ) : (
                <h1 className="mt-4 text-[30px] font-bold leading-9 text-on-surface">{encabezado.nombre}</h1>
              )}
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                <MetaPill icon={Mail}>
                  {cambiado.has('email') ? <Esqueleto className="h-3 w-40" /> : cuenta.email}
                </MetaPill>
                <MetaPill icon={Users}>
                  {primeraCarga ? (
                    <Esqueleto className="h-3 w-28" />
                  ) : hijos.length === 1 ? '1 estudiante a cargo' : `${hijos.length} estudiantes a cargo`}
                </MetaPill>
              </div>
            </div>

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

            <EstadoCarga cargando={cargando && !primeraCarga} error={error} recargar={recargar} que="tu perfil" />
            {tab === 'General' ? (
              <PerfilGeneral papel="apoderado" />
            ) : primeraCarga ? (
              <CuentaEsqueleto />
            ) : (
              <CuentaTab perfil={perfil} />
            )}
          </div>
        </main>
      </div>

      <MobileNav />
    </div>
  )
}

function CuentaTab({ perfil }: { perfil: ReturnType<typeof usePerfilApoderado>['perfil'] }) {
  if (!perfil) return <CuentaEsqueleto />

  return (
    <>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card title="Cuenta">
          <Field icon={Mail} label="Correo institucional"><Readonly>{perfil.email}</Readonly></Field>
          <Field icon={IdCard} label="Código de apoderado"><Readonly>{perfil.codigo ?? '—'}</Readonly></Field>
          <Field icon={School} label="Ocupación"><Readonly>{perfil.ocupacion ?? 'Sin ocupación registrada'}</Readonly></Field>
        </Card>
        <Card title="Contraseña"><FormularioCambioContrasena /></Card>
      </div>
      {/* Verificación en dos pasos, avisos de inicio de sesión y sesiones
          abiertas: lo de la cuenta, guardado en el servidor al pulsar. */}
      <SeguridadDeCuenta />
    </>
  )
}

function CuentaEsqueleto() {
  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-2">
      {[0, 1].map(columna => (
        <div key={columna} className="space-y-4 rounded-2xl border border-outline-variant bg-surface p-6">
          <Esqueleto className="h-5 w-28" />
          <div className="h-px bg-outline-variant" />
          {Array.from({ length: columna === 0 ? 3 : 2 }, (_, i) => <Esqueleto key={i} className="h-10 w-full rounded-[10px]" />)}
        </div>
      ))}
    </div>
  )
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-outline-variant bg-surface p-6">
      <div className="mb-5 border-b border-outline-variant pb-4"><h2 className="text-base font-semibold text-on-surface">{title}</h2></div>
      <div className="space-y-4">{children}</div>
    </section>
  )
}

function Field({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <p className="flex items-center gap-2 text-sm font-medium text-on-surface"><Icon size={16} strokeWidth={1.75} className="text-on-surface-variant" />{label}</p>
      {children}
    </div>
  )
}

function Readonly({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex w-full items-center justify-between gap-2 rounded-[10px] border border-outline-variant bg-surface-container-low/50 px-3 py-2 text-sm text-on-surface">
      <span className="truncate">{children}</span><Lock size={13} strokeWidth={1.75} className="shrink-0 text-on-surface-variant" />
    </div>
  )
}

function MetaPill({ icon: Icon, children }: { icon: LucideIcon; children: React.ReactNode }) {
  return <span className="flex items-center gap-2 rounded-full border border-outline-variant bg-surface-container/60 px-3 py-1.5 text-sm text-on-surface-variant"><Icon size={14} strokeWidth={1.75} />{children}</span>
}
