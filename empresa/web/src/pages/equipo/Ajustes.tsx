import { useEffect, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Building2, CircleCheck, ClipboardList, Mail, Play, Plus, Send, UserPlus, UsersRound } from 'lucide-react'
import { api, mensajeAmable } from '../../lib/api'
import { useSesion } from '../../lib/sesion'
import { useDatos } from '../../lib/usarDatos'
import { fecha, fechaHora, hace, soles } from '../../lib/formato'
import type { Miembro } from '../../lib/tipos'
import { Aviso, Boton, Campo, Cargando, Dialogo, Encabezado, Insignia, Metrica, Selector, Tarjeta, Vacio, unir } from '../../components/ui'

interface Cliente {
  id: string
  nombre: string
  email: string
  telefono: string | null
  activo: boolean
  creado_en: string
  ultimo_acceso: string | null
  solicitudes: number
  servicios: number
  instituciones: string | null
}

export function Clientes() {
  const { datos, cargando, error } = useDatos<Cliente[]>('/equipo/clientes')
  // La búsqueda de la barra superior llega aquí con ?q=correo.
  const [parametros] = useSearchParams()
  const [buscar, setBuscar] = useState(parametros.get('q') ?? '')
  const q = buscar.trim().toLowerCase()
  const lista = (datos ?? []).filter((c) => !q || `${c.nombre} ${c.email} ${c.instituciones ?? ''}`.toLowerCase().includes(q))
  return (
    <>
      <Encabezado titulo="Clientes" descripcion="Cuentas registradas desde la web." />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metrica titulo="Clientes registrados" valor={datos?.length ?? 0} detalle="Cuentas creadas" icono={<UsersRound size={20} />} tono="violeta" />
        <Metrica titulo="Cuentas activas" valor={datos?.filter(c => c.activo).length ?? 0} detalle="Con acceso habilitado" icono={<CircleCheck size={20} />} tono="azul" />
        <Metrica titulo="Servicios contratados" valor={datos?.reduce((n, c) => n + c.servicios, 0) ?? 0} detalle="Suscripciones de clientes" icono={<Building2 size={20} />} tono="naranja" />
        <Metrica titulo="Solicitudes recibidas" valor={datos?.reduce((n, c) => n + c.solicitudes, 0) ?? 0} detalle="En todos los estados" icono={<ClipboardList size={20} />} tono="rosa" />
      </div>
      <div className="mb-5 max-w-sm">
        <Campo aria-label="Buscar" placeholder="Buscar por nombre, correo o institución" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
      </div>
      {error && <Aviso tono="error">{error}</Aviso>}
      {cargando && !datos ? (
        <Cargando />
      ) : !lista.length ? (
        <Vacio icono={<Building2 size={28} strokeWidth={1.75} />} titulo={q ? 'Sin resultados' : 'Aún no hay clientes registrados'} />
      ) : (
        <div className="overflow-x-auto rounded-[9px] border border-outline-variant bg-surface">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-outline-variant bg-surface-container-low text-left text-xs text-on-surface-variant">
                <th className="px-5 py-3 font-medium">Cliente</th>
                <th className="px-3 py-3 font-medium">Instituciones</th>
                <th className="px-3 py-3 text-center font-medium">Solicitudes</th>
                <th className="px-3 py-3 text-center font-medium">En servicio</th>
                <th className="px-5 py-3 font-medium">Último acceso</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {lista.map((c) => (
                <tr key={c.id}>
                  <td className="px-5 py-3">
                    <p className="font-semibold">{c.nombre}</p>
                    <p className="text-xs text-on-surface-variant">{c.email}{c.telefono && ` · ${c.telefono}`}</p>
                  </td>
                  <td className="px-3 py-3 text-text-secondary">{c.instituciones ?? '—'}</td>
                  <td className="px-3 py-3 text-center">{c.solicitudes}</td>
                  <td className="px-3 py-3 text-center">{c.servicios}</td>
                  <td className="px-5 py-3 text-on-surface-variant">{c.ultimo_acceso ? hace(c.ultimo_acceso) : `Registro: ${fecha(c.creado_en)}`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

interface Ajustes {
  activo: boolean
  diasAntes: number[]
  diasDespues: number[]
  diasGeneracion: number
}

const lista = (t: string) =>
  t
    .split(/[\s,;]+/)
    .filter(Boolean)
    .map(Number)
    .filter((n) => Number.isInteger(n))

/** `antes_3` → «3 días antes»; `despues_1` → «1 día después». */
// eslint-disable-next-line react-refresh/only-export-components
export function describirAviso(tipo: string): string {
  if (tipo === 'manual') return 'Manual'
  if (tipo === 'antes_0') return 'Día del vencimiento'
  const n = Number(tipo.slice(tipo.indexOf('_') + 1))
  return `${n} ${n === 1 ? 'día' : 'días'} ${tipo.startsWith('antes_') ? 'antes' : 'después'}`
}

export function Recordatorios() {
  const { usuario } = useSesion()
  const admin = usuario?.rol === 'admin'
  const ajustes = useDatos<Ajustes>('/recordatorios/ajustes')
  const historial = useDatos<{ id: string; tipo: string; destinatario: string; manual: boolean; enviado_en: string; concepto: string; monto: number; nombre_institucion: string }[]>('/recordatorios/historial')
  const correos = useDatos<{ id: string; destinatario: string; asunto: string; tipo: string; estado: 'enviado' | 'simulado' | 'fallido'; error: string | null; creado_en: string }[]>('/recordatorios/correos')
  const [form, setForm] = useState({ activo: true, antes: '', despues: '', generacion: '10' })
  const [estado, setEstado] = useState<{ ok?: string; error?: string }>({})
  const [ocupado, setOcupado] = useState<string | null>(null)
  const [pestana, setPestana] = useState<'recordatorios' | 'correos'>('recordatorios')

  useEffect(() => {
    if (ajustes.datos) {
      setForm({ activo: ajustes.datos.activo, antes: ajustes.datos.diasAntes.join(', '), despues: ajustes.datos.diasDespues.join(', '), generacion: String(ajustes.datos.diasGeneracion) })
    }
  }, [ajustes.datos])

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setOcupado('guardar')
    setEstado({})
    try {
      await api('/recordatorios/ajustes', 'PUT', { activo: form.activo, diasAntes: lista(form.antes), diasDespues: lista(form.despues), diasGeneracion: Number(form.generacion) })
      setEstado({ ok: 'Ajustes guardados.' })
      ajustes.recargar()
    } catch (problema) {
      setEstado({ error: mensajeAmable(problema) })
    } finally {
      setOcupado(null)
    }
  }

  async function ejecutar() {
    setOcupado('ejecutar')
    setEstado({})
    try {
      const r = await api<{ renovaciones: number; vencidas: number; avisos: number; omitida?: boolean }>('/recordatorios/ejecutar', 'POST')
      setEstado({ ok: r.omitida ? 'Ya hay una ronda en curso; inténtalo en un momento.' : `Ronda completa: ${r.renovaciones} cobros de renovación, ${r.vencidas} suscripciones vencidas, ${r.avisos} recordatorios enviados.` })
      historial.recargar()
      correos.recargar()
    } catch (problema) {
      setEstado({ error: mensajeAmable(problema) })
    } finally {
      setOcupado(null)
    }
  }

  const describir = describirAviso

  return (
    <>
      <Encabezado
        titulo="Recordatorios de pago"
        descripcion="Correos automáticos antes y después de cada vencimiento. El sistema revisa cada hora."
        accion={admin && <Boton variante="secundario" icono={<Play size={16} />} cargando={ocupado === 'ejecutar'} onClick={() => void ejecutar()}>Revisar ahora</Boton>}
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metrica titulo="Automatización" valor={ajustes.datos?.activo ? 'Activa' : 'Pausada'} detalle="Estado del calendario" icono={<Play size={20} />} tono="violeta" />
        <Metrica titulo="Recordatorios enviados" valor={historial.datos?.length ?? 0} detalle="En el historial disponible" icono={<Send size={20} />} tono="azul" />
        <Metrica titulo="Correos registrados" valor={correos.datos?.length ?? 0} detalle="Todos los tipos" icono={<Mail size={20} />} tono="naranja" />
        <Metrica titulo="Envíos fallidos" valor={correos.datos?.filter(c => c.estado === 'fallido').length ?? 0} detalle="Para revisar" icono={<ClipboardList size={20} />} tono="rosa" />
      </div>
      <div className="mb-5 flex flex-col gap-3">
        {estado.ok && <Aviso tono="exito">{estado.ok}</Aviso>}
        {estado.error && <Aviso tono="error">{estado.error}</Aviso>}
      </div>
      <div className="grid gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
        <Tarjeta titulo="Calendario de avisos">
          {ajustes.cargando && !ajustes.datos ? (
            <Cargando />
          ) : (
            <form onSubmit={guardar} className="flex flex-col gap-4">
              <label className="flex items-center gap-2.5 text-sm font-medium">
                <input type="checkbox" disabled={!admin} checked={form.activo} onChange={(e) => setForm({ ...form, activo: e.target.checked })} className="h-4 w-4 accent-[#111]" />
                Enviar recordatorios automáticos
              </label>
              <Campo etiqueta="Días antes del vencimiento" disabled={!admin} value={form.antes} onChange={(e) => setForm({ ...form, antes: e.target.value })} ayuda="Separados por comas. 0 = el mismo día." />
              <Campo etiqueta="Días después, si sigue sin pagar" disabled={!admin} value={form.despues} onChange={(e) => setForm({ ...form, despues: e.target.value })} />
              <Campo etiqueta="Generar la renovación con anticipación de (días)" type="number" min={1} max={60} disabled={!admin} value={form.generacion} onChange={(e) => setForm({ ...form, generacion: e.target.value })} ayuda="Debe ser igual o mayor que el primer aviso." />
              {admin ? <Boton type="submit" cargando={ocupado === 'guardar'} className="self-start">Guardar</Boton> : <p className="text-xs text-on-surface-variant">Solo un administrador puede cambiar el calendario.</p>}
            </form>
          )}
        </Tarjeta>
        <Tarjeta
          titulo={
            <span className="flex gap-1">
              {(['recordatorios', 'correos'] as const).map((p) => (
                <button key={p} type="button" onClick={() => setPestana(p)} className={unir('rounded-[8px] px-3 py-1 text-sm', pestana === p ? 'bg-surface-container font-semibold' : 'font-medium text-on-surface-variant hover:text-on-surface')}>
                  {p === 'recordatorios' ? 'Recordatorios enviados' : 'Todos los correos'}
                </button>
              ))}
            </span>
          }
        >
          {pestana === 'recordatorios' ? (
            !historial.datos?.length ? (
              <p className="text-sm text-on-surface-variant">Todavía no se envió ningún recordatorio.</p>
            ) : (
              <ul className="divide-y divide-outline-variant">
                {historial.datos.map((r) => (
                  <li key={r.id} className="flex flex-col gap-0.5 py-2.5 text-sm sm:flex-row sm:justify-between sm:gap-4">
                    <span className="min-w-0">
                      <span className="font-semibold">{r.nombre_institucion}</span>
                      <span className="text-text-secondary"> · {describir(r.tipo)} · {soles(r.monto)}</span>
                    </span>
                    <span className="shrink-0 text-xs text-on-surface-variant">{r.destinatario} · {fechaHora(r.enviado_en)}</span>
                  </li>
                ))}
              </ul>
            )
          ) : !correos.datos?.length ? (
            <p className="text-sm text-on-surface-variant">Sin correos todavía.</p>
          ) : (
            <ul className="divide-y divide-outline-variant">
              {correos.datos.map((c) => (
                <li key={c.id} className="flex items-start justify-between gap-4 py-2.5 text-sm">
                  <span className="min-w-0">
                    <span className="flex items-center gap-2 font-medium"><Mail size={14} className="shrink-0 text-on-surface-variant" /><span className="truncate">{c.asunto}</span></span>
                    <span className="block text-xs text-on-surface-variant">{c.destinatario} · {fechaHora(c.creado_en)}{c.error && ` · ${c.error}`}</span>
                  </span>
                  <Insignia tono={c.estado === 'enviado' ? 'exito' : c.estado === 'fallido' ? 'error' : 'neutro'}>{c.estado === 'simulado' ? 'Solo en log' : c.estado === 'enviado' ? 'Enviado' : 'Falló'}</Insignia>
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>
      </div>
    </>
  )
}

export function Miembros() {
  const { usuario } = useSesion()
  const { datos, cargando, error, recargar } = useDatos<Miembro[]>('/equipo/miembros')
  const [abierto, setAbierto] = useState(false)
  const [nuevo, setNuevo] = useState({ nombre: '', email: '', rol: 'asesor', contrasena: '' })
  const [fallo, setFallo] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)

  async function crear(e: FormEvent) {
    e.preventDefault()
    setOcupado(true)
    setFallo(null)
    try {
      await api('/equipo/miembros', 'POST', nuevo)
      setAbierto(false)
      setNuevo({ nombre: '', email: '', rol: 'asesor', contrasena: '' })
      recargar()
    } catch (problema) {
      setFallo(mensajeAmable(problema))
    } finally {
      setOcupado(false)
    }
  }

  async function cambiar(id: string, cambios: Record<string, unknown>) {
    setFallo(null)
    try {
      await api(`/equipo/miembros/${id}`, 'PATCH', cambios)
      recargar()
    } catch (problema) {
      setFallo(mensajeAmable(problema))
    }
  }

  return (
    <>
      <Encabezado titulo="Equipo" descripcion="Asesores y administradores con acceso al panel interno." accion={<Boton icono={<UserPlus size={16} />} onClick={() => setAbierto(true)}>Agregar miembro</Boton>} />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metrica titulo="Miembros" valor={datos?.length ?? 0} detalle="Cuentas del equipo" icono={<UsersRound size={20} />} tono="violeta" />
        <Metrica titulo="Activos" valor={datos?.filter(m => m.activo).length ?? 0} detalle="Con acceso al panel" icono={<CircleCheck size={20} />} tono="azul" />
        <Metrica titulo="Administradores" valor={datos?.filter(m => m.rol === 'admin').length ?? 0} detalle="Gestión completa" icono={<UserPlus size={20} />} tono="naranja" />
        <Metrica titulo="Asesores" valor={datos?.filter(m => m.rol === 'asesor').length ?? 0} detalle="Operación y soporte" icono={<Building2 size={20} />} tono="rosa" />
      </div>
      {(error || (fallo && !abierto)) && <div className="mb-5"><Aviso tono="error">{error ?? fallo}</Aviso></div>}
      {cargando && !datos ? (
        <Cargando />
      ) : (
        <ul className="divide-y divide-outline-variant overflow-hidden rounded-[9px] border border-outline-variant bg-surface">
          {datos?.map((m) => (
            <li key={m.id} className={unir('flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between', !m.activo && 'opacity-60')}>
              <div className="min-w-0">
                <p className="text-sm font-semibold">{m.nombre}{m.id === usuario?.id && <span className="font-normal text-on-surface-variant"> (tú)</span>}</p>
                <p className="text-xs text-on-surface-variant">{m.email} · {m.ultimo_acceso ? `último acceso ${hace(m.ultimo_acceso)}` : 'nunca ingresó'}</p>
              </div>
              <div className="flex items-center gap-2">
                {m.id === usuario?.id ? (
                  <Insignia tono="info">{m.rol === 'admin' ? 'Administrador' : 'Asesor'}</Insignia>
                ) : (
                  <>
                    <select aria-label="Rol" value={m.rol} onChange={(e) => void cambiar(m.id, { rol: e.target.value })} className="rounded-[8px] border border-outline-variant bg-surface px-3 py-1.5 text-sm">
                      <option value="asesor">Asesor</option>
                      <option value="admin">Administrador</option>
                    </select>
                    <Boton variante="secundario" className="h-8 px-3" onClick={() => void cambiar(m.id, { activo: !m.activo })}>{m.activo ? 'Desactivar' : 'Activar'}</Boton>
                  </>
                )}
              </div>
            </li>
          ))}
          {!datos?.length && <Vacio titulo="Sin miembros" />}
        </ul>
      )}
      <Dialogo abierto={abierto} titulo="Agregar miembro del equipo" onCerrar={() => setAbierto(false)}>
        <form onSubmit={crear} className="flex flex-col gap-4">
          {fallo && <Aviso tono="error">{fallo}</Aviso>}
          <Campo etiqueta="Nombre y apellidos" value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} required minLength={3} />
          <Campo etiqueta="Correo" type="email" value={nuevo.email} onChange={(e) => setNuevo({ ...nuevo, email: e.target.value })} required />
          <Selector etiqueta="Rol" value={nuevo.rol} onChange={(e) => setNuevo({ ...nuevo, rol: e.target.value })}>
            <option value="asesor">Asesor: revisa solicitudes, gestiona suscripciones y soporte</option>
            <option value="admin">Administrador: además, equipo y calendario de recordatorios</option>
          </Selector>
          <Campo etiqueta="Contraseña inicial" type="text" value={nuevo.contrasena} onChange={(e) => setNuevo({ ...nuevo, contrasena: e.target.value })} required ayuda="Al menos 10 caracteres con letras y números. Pídele que la cambie al ingresar." />
          <Boton type="submit" cargando={ocupado} icono={<Plus size={16} />} className="mt-1 h-11">Crear cuenta</Boton>
        </form>
      </Dialogo>
    </>
  )
}
