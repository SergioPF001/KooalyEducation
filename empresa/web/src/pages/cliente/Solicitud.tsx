import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, MessageCircle, Plus, Send, Trash2 } from 'lucide-react'
import { api, mensajeAmable } from '../../lib/api'
import { useSesion } from '../../lib/sesion'
import { useDatos } from '../../lib/usarDatos'
import { ESTADO_SOLICITUD, NOMBRE_TIPO, hace, etapaDe } from '../../lib/formato'
import type { DatosSolicitud, Plan, Solicitud, TipoInstitucion } from '../../lib/tipos'
import { AreaTexto, Aviso, Boton, Campo, Cargando, Encabezado, Insignia, Selector, Tarjeta, unir } from '../../components/ui'
import { Linea, Progreso } from '../../components/Seguimiento'
import ResumenSolicitud from '../../components/ResumenSolicitud'

const DEPARTAMENTOS = ['Amazonas', 'Áncash', 'Apurímac', 'Arequipa', 'Ayacucho', 'Cajamarca', 'Callao', 'Cusco', 'Huancavelica', 'Huánuco', 'Ica', 'Junín', 'La Libertad', 'Lambayeque', 'Lima', 'Loreto', 'Madre de Dios', 'Moquegua', 'Pasco', 'Piura', 'Puno', 'San Martín', 'Tacna', 'Tumbes', 'Ucayali']

const PLANES: { clave: Plan; nombre: string; precio: string; nota: string }[] = [
  { clave: 'mensual', nombre: 'Mensual', precio: 'S/ 400 / mes', nota: 'Todo Kooaly, pagando mes a mes' },
  { clave: 'anual', nombre: 'Anual', precio: 'S/ 4,000 / año', nota: 'Un año completo al mejor precio' },
  { clave: 'personalizado', nombre: 'Personalizado', precio: 'A medida', nota: 'Para redes de colegios o necesidades especiales' },
]

const PASOS = ['Institución', 'Encargados', 'Dominio y RUC', 'Plan', 'Contacto']

const CORREO = /^[^@\s]+@[^@\s]+\.[^@\s]+$/
const TELEFONO = /^\+?[0-9 ()-]{7,20}$/
const DOMINIO = /^(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))+$/i

/** RUC peruano: 11 dígitos, prefijo válido y dígito verificador módulo 11. */
function rucValido(ruc: string) {
  if (!/^(10|15|17|20)\d{9}$/.test(ruc)) return false
  const suma = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2].reduce((t, p, i) => t + p * Number(ruc[i]), 0)
  return (11 - (suma % 11)) % 10 === Number(ruc[10])
}

type Errores = Record<string, string>

function validar(paso: number, d: DatosSolicitud): Errores {
  const e: Errores = {}
  const i = d.institucion ?? {}
  const vacio = (v: unknown) => typeof v !== 'string' || v.trim().length === 0
  if (paso === 0) {
    if (!d.tipoInstitucion) e.tipo = 'Elige el tipo de institución'
    if (vacio(i.nombre) || i.nombre!.trim().length < 3) e.nombre = 'Escribe el nombre de la institución'
    if (!(Number(i.estudiantes) >= 1)) e.estudiantes = 'Indica cuántos estudiantes tiene, aunque sea aproximado'
    if (vacio(i.direccion) || i.direccion!.trim().length < 5) e.direccion = 'Escribe la dirección'
    if (vacio(i.distrito)) e.distrito = 'Falta el distrito'
    if (vacio(i.provincia)) e.provincia = 'Falta la provincia'
    if (vacio(i.departamento)) e.departamento = 'Elige el departamento'
  }
  if (paso === 1) {
    ;(d.encargados ?? []).forEach((x, n) => {
      if (vacio(x.nombre) || x.nombre.trim().length < 3) e[`enc${n}nombre`] = 'Falta el nombre'
      if (vacio(x.cargo) || x.cargo.trim().length < 2) e[`enc${n}cargo`] = 'Falta el cargo'
      if (!CORREO.test(x.correo?.trim() ?? '')) e[`enc${n}correo`] = 'Correo inválido'
      if (!TELEFONO.test(x.telefono?.trim() ?? '')) e[`enc${n}telefono`] = 'Teléfono inválido'
    })
    if (!d.encargados?.length) e.encargados = 'Agrega al menos un encargado'
  }
  if (paso === 2) {
    if (d.dominio?.tiene === undefined) e.dominioTiene = 'Responde si ya tiene dominio'
    if (d.dominio?.tiene && !DOMINIO.test(d.dominio.nombre?.trim() ?? '')) e.dominio = 'Escríbelo sin https:// (por ejemplo: micolegio.edu.pe)'
    if (d.ruc?.tiene === undefined) e.rucTiene = 'Responde si la institución tiene RUC'
    if (d.ruc?.tiene && !rucValido(d.ruc.numero?.trim() ?? '')) e.ruc = 'El RUC no es válido (11 dígitos)'
    if (d.ruc?.tiene && (d.ruc.razonSocial?.trim().length ?? 0) < 3) e.razonSocial = 'Escribe la razón social'
  }
  if (paso === 3) {
    if (d.proveedorAnterior?.tiene === undefined) e.proveedorTiene = 'Responde si trabajan con otro proveedor'
    if (d.proveedorAnterior?.tiene && (d.proveedorAnterior.nombre?.trim().length ?? 0) < 2) e.proveedor = 'Escribe el nombre del proveedor'
    if (!d.plan) e.plan = 'Elige el plan que te interesa'
  }
  if (paso === 4) {
    if (!CORREO.test(d.contacto?.correo?.trim() ?? '')) e.correo = 'Correo inválido'
    if (!TELEFONO.test(d.contacto?.telefono?.trim() ?? '')) e.telefono = 'Teléfono inválido'
    if (!d.contacto?.canal) e.canal = 'Elige cómo prefieres que te contactemos'
    if (!d.aceptaTerminos) e.terminos = 'Debes aceptar los términos y la política de privacidad'
  }
  return e
}

/** Lo que viaja al enviar: solo los campos que la API conoce, con sus tipos. */
function normalizar(d: DatosSolicitud) {
  const t = (v?: string) => (v?.trim() ? v.trim() : undefined)
  const i = d.institucion ?? {}
  return {
    tipoInstitucion: d.tipoInstitucion,
    institucion: {
      nombre: t(i.nombre),
      niveles: d.tipoInstitucion === 'colegio' && i.niveles?.length ? i.niveles : undefined,
      estudiantes: Number(i.estudiantes),
      docentes: i.docentes === '' || i.docentes === undefined ? undefined : Number(i.docentes),
      direccion: t(i.direccion),
      distrito: t(i.distrito),
      provincia: t(i.provincia),
      departamento: t(i.departamento),
      sitioWeb: t(i.sitioWeb),
    },
    encargados: (d.encargados ?? []).map((x) => ({ nombre: x.nombre.trim(), cargo: x.cargo.trim(), correo: x.correo.trim(), telefono: x.telefono.trim() })),
    dominio: d.dominio?.tiene ? { tiene: true, nombre: t(d.dominio.nombre) } : { tiene: false },
    ruc: d.ruc?.tiene ? { tiene: true, numero: t(d.ruc.numero), razonSocial: t(d.ruc.razonSocial) } : { tiene: false },
    proveedorAnterior: d.proveedorAnterior?.tiene
      ? { tiene: true, nombre: t(d.proveedorAnterior.nombre), motivo: t(d.proveedorAnterior.motivo) }
      : { tiene: false },
    plan: d.plan,
    contacto: { correo: t(d.contacto?.correo), telefono: t(d.contacto?.telefono), canal: d.contacto?.canal, horario: t(d.contacto?.horario) },
    comentarios: t(d.comentarios),
    aceptaTerminos: d.aceptaTerminos === true,
  }
}

function Opcion({ elegida, onElegir, titulo, detalle, extra }: { elegida: boolean; onElegir: () => void; titulo: string; detalle?: string; extra?: ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={elegida}
      onClick={onElegir}
      className={unir(
        'flex w-full items-start gap-3 rounded-[8px] border p-4 text-left transition-colors',
        elegida ? 'border-action bg-primary-container ring-1 ring-action' : 'border-outline-variant bg-surface hover:border-border-hover',
      )}
    >
      <span className={unir('mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border-2', elegida ? 'border-action bg-action' : 'border-outline')}>
        {elegida && <Check size={11} strokeWidth={3.5} className="text-white" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-on-surface">{titulo}</span>
        {detalle && <span className="mt-0.5 block text-xs text-on-surface-variant">{detalle}</span>}
        {extra}
      </span>
    </button>
  )
}

function SiNo({ pregunta, valor, onCambio, error, ayudaSi, ayudaNo }: { pregunta: string; valor?: boolean; onCambio: (v: boolean) => void; error?: string; ayudaSi?: string; ayudaNo?: string }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium">{pregunta}</legend>
      <div role="radiogroup" className="grid gap-2 sm:grid-cols-2">
        <Opcion elegida={valor === true} onElegir={() => onCambio(true)} titulo="Sí" detalle={ayudaSi} />
        <Opcion elegida={valor === false} onElegir={() => onCambio(false)} titulo="No" detalle={ayudaNo} />
      </div>
      {error && <p className="text-xs font-medium text-error">{error}</p>}
    </fieldset>
  )
}

function Formulario({ solicitud, onEnviada }: { solicitud: Solicitud; onEnviada: () => void }) {
  const { usuario } = useSesion()
  const navegar = useNavigate()
  const [d, setD] = useState<DatosSolicitud>(() => ({
    ...solicitud.datos,
    encargados: solicitud.datos.encargados?.length
      ? solicitud.datos.encargados
      : [{ nombre: usuario?.nombre ?? '', cargo: '', correo: usuario?.email ?? '', telefono: usuario?.telefono ?? '' }],
  }))
  const [paso, setPaso] = useState(0)
  const [errores, setErrores] = useState<Errores>({})
  const [guardadoEn, setGuardadoEn] = useState<string | null>(solicitud.actualizado_en)
  const [ocupado, setOcupado] = useState(false)
  const [fallo, setFallo] = useState<string | null>(null)

  const inst = d.institucion ?? {}
  const setInst = (cambio: Partial<NonNullable<DatosSolicitud['institucion']>>) => setD({ ...d, institucion: { ...inst, ...cambio } })
  const setContacto = (cambio: Partial<NonNullable<DatosSolicitud['contacto']>>) => setD({ ...d, contacto: { ...d.contacto, ...cambio } })

  async function guardar() {
    await api(`/solicitudes/${solicitud.id}/borrador`, 'PUT', { datos: d })
    setGuardadoEn(new Date().toISOString())
  }

  async function ir(destino: number) {
    if (destino > paso) {
      const e = validar(paso, d)
      setErrores(e)
      if (Object.keys(e).length) return
    }
    setOcupado(true)
    setFallo(null)
    try {
      await guardar()
      setPaso(destino)
      document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (e) {
      setFallo(mensajeAmable(e))
    } finally {
      setOcupado(false)
    }
  }

  async function enviar() {
    for (let p = 0; p < PASOS.length; p++) {
      const e = validar(p, d)
      if (Object.keys(e).length) {
        setErrores(e)
        setPaso(p)
        return
      }
    }
    setOcupado(true)
    setFallo(null)
    try {
      await api(`/solicitudes/${solicitud.id}/enviar`, 'POST', { datos: normalizar(d) })
      onEnviada()
    } catch (e) {
      setFallo(mensajeAmable(e))
    } finally {
      setOcupado(false)
    }
  }

  async function descartar() {
    if (!window.confirm('¿Eliminar este borrador? Se perderá lo que escribiste.')) return
    await api(`/solicitudes/${solicitud.id}`, 'DELETE').catch(() => undefined)
    navegar('/')
  }

  const enc = d.encargados ?? []
  const setEnc = (n: number, campo: string, valor: string) => setD({ ...d, encargados: enc.map((x, k) => (k === n ? { ...x, [campo]: valor } : x)) })

  return (
    <>
      <Encabezado
        volver={<Link to="/" className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-on-surface-variant hover:text-on-surface"><ArrowLeft size={16} /> Mis instituciones</Link>}
        titulo={solicitud.estado === 'observada' ? 'Corrige tu solicitud' : 'Solicitud de servicio'}
        descripcion={guardadoEn ? `Borrador guardado ${hace(guardadoEn)}` : 'Completa los datos de tu institución'}
        accion={solicitud.estado === 'borrador' && <Boton variante="fantasma" icono={<Trash2 size={16} />} onClick={() => void descartar()}>Descartar</Boton>}
      />

      {solicitud.estado === 'observada' && solicitud.mensaje_revision && (
        <div className="mb-5">
          <Aviso tono="aviso" titulo="Tu asesor pidió revisar esto">{solicitud.mensaje_revision}</Aviso>
        </div>
      )}

      <ol className="mb-6 grid grid-cols-5 gap-2">
        {PASOS.map((nombre, i) => (
          <li key={nombre}>
            <button
              type="button"
              onClick={() => i < paso && void ir(i)}
              disabled={i >= paso}
              aria-current={i === paso ? 'step' : undefined}
              className="flex w-full flex-col gap-2 text-left disabled:cursor-default"
            >
              <span className={unir('h-1.5 rounded-full', i < paso ? 'bg-action' : i === paso ? 'bg-brand-200' : 'bg-surface-container-high')} />
              <span className={unir('hidden text-xs font-medium sm:block', i <= paso ? 'text-on-surface' : 'text-text-muted')}>
                {i + 1}. {nombre}
              </span>
            </button>
          </li>
        ))}
      </ol>

      {fallo && (
        <div className="mb-5">
          <Aviso tono="error">{fallo}</Aviso>
        </div>
      )}

      <Tarjeta className="aparecer" key={paso}>
        {paso === 0 && (
          <div className="flex flex-col gap-6">
            <fieldset>
              <legend className="mb-3 text-sm font-medium">¿Qué tipo de institución es?</legend>
              <div role="radiogroup" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {(Object.keys(NOMBRE_TIPO) as TipoInstitucion[]).map((t) => (
                  <Opcion key={t} elegida={d.tipoInstitucion === t} onElegir={() => setD({ ...d, tipoInstitucion: t })} titulo={NOMBRE_TIPO[t]} />
                ))}
              </div>
              {errores.tipo && <p className="mt-2 text-xs font-medium text-error">{errores.tipo}</p>}
            </fieldset>
            <Campo etiqueta="Nombre de la institución" value={inst.nombre ?? ''} onChange={(e) => setInst({ nombre: e.target.value })} error={errores.nombre} placeholder="Colegio San Martín de Porres" maxLength={160} />
            {d.tipoInstitucion === 'colegio' && (
              <fieldset>
                <legend className="mb-2 text-sm font-medium">Niveles que ofrece <span className="font-normal text-text-muted">(opcional)</span></legend>
                <div className="flex flex-wrap gap-2">
                  {['inicial', 'primaria', 'secundaria'].map((n) => {
                    const activo = inst.niveles?.includes(n) ?? false
                    return (
                      <label key={n} className={unir('flex cursor-pointer items-center gap-2 rounded-[8px] border px-3.5 py-2 text-sm capitalize', activo ? 'border-action bg-primary-container text-primary' : 'border-outline-variant')}>
                        <input type="checkbox" className="sr-only" checked={activo} onChange={() => setInst({ niveles: activo ? inst.niveles!.filter((x) => x !== n) : [...(inst.niveles ?? []), n] })} />
                        {activo && <Check size={14} strokeWidth={3} />}
                        {n}
                      </label>
                    )
                  })}
                </div>
              </fieldset>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo etiqueta="Número de estudiantes" type="number" min={1} value={inst.estudiantes ?? ''} onChange={(e) => setInst({ estudiantes: e.target.value })} error={errores.estudiantes} ayuda="Un aproximado está bien." />
              <Campo etiqueta="Número de docentes" type="number" min={0} value={inst.docentes ?? ''} onChange={(e) => setInst({ docentes: e.target.value })} opcional />
            </div>
            <Campo etiqueta="Dirección" value={inst.direccion ?? ''} onChange={(e) => setInst({ direccion: e.target.value })} error={errores.direccion} placeholder="Av. Los Próceres 123" maxLength={200} />
            <div className="grid gap-4 sm:grid-cols-3">
              <Campo etiqueta="Distrito" value={inst.distrito ?? ''} onChange={(e) => setInst({ distrito: e.target.value })} error={errores.distrito} maxLength={80} />
              <Campo etiqueta="Provincia" value={inst.provincia ?? ''} onChange={(e) => setInst({ provincia: e.target.value })} error={errores.provincia} maxLength={80} />
              <Selector etiqueta="Departamento" value={inst.departamento ?? ''} onChange={(e) => setInst({ departamento: e.target.value })} error={errores.departamento}>
                <option value="">Elige…</option>
                {DEPARTAMENTOS.map((x) => <option key={x}>{x}</option>)}
              </Selector>
            </div>
            <Campo etiqueta="Sitio web o redes sociales" value={inst.sitioWeb ?? ''} onChange={(e) => setInst({ sitioWeb: e.target.value })} opcional placeholder="facebook.com/micolegio" maxLength={200} />
          </div>
        )}

        {paso === 1 && (
          <div className="flex flex-col gap-5">
            <p className="text-sm text-text-secondary">Las personas responsables de la institución con quienes coordinaremos: director, promotor, administrador…</p>
            {enc.map((x, n) => (
              <div key={n} className="rounded-[8px] border border-outline-variant bg-surface p-4">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-sm font-semibold">Encargado {n + 1}</p>
                  {enc.length > 1 && (
                    <button type="button" onClick={() => setD({ ...d, encargados: enc.filter((_, k) => k !== n) })} className="rounded-[8px] p-1.5 text-on-surface-variant hover:bg-surface-hover hover:text-error" aria-label={`Quitar encargado ${n + 1}`}>
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Campo etiqueta="Nombres y apellidos" value={x.nombre} onChange={(e) => setEnc(n, 'nombre', e.target.value)} error={errores[`enc${n}nombre`]} maxLength={120} />
                  <Campo etiqueta="Cargo" value={x.cargo} onChange={(e) => setEnc(n, 'cargo', e.target.value)} error={errores[`enc${n}cargo`]} placeholder="Director(a)" maxLength={80} />
                  <Campo etiqueta="Correo" type="email" value={x.correo} onChange={(e) => setEnc(n, 'correo', e.target.value)} error={errores[`enc${n}correo`]} maxLength={160} />
                  <Campo etiqueta="Teléfono" type="tel" value={x.telefono} onChange={(e) => setEnc(n, 'telefono', e.target.value)} error={errores[`enc${n}telefono`]} placeholder="+51 999 999 999" />
                </div>
              </div>
            ))}
            {errores.encargados && <p className="text-xs font-medium text-error">{errores.encargados}</p>}
            {enc.length < 5 && (
              <Boton variante="secundario" icono={<Plus size={16} />} className="self-start" onClick={() => setD({ ...d, encargados: [...enc, { nombre: '', cargo: '', correo: '', telefono: '' }] })}>
                Agregar encargado
              </Boton>
            )}
          </div>
        )}

        {paso === 2 && (
          <div className="flex flex-col gap-7">
            <div className="flex flex-col gap-3">
              <SiNo
                pregunta="¿La institución ya cuenta con un dominio institucional?"
                valor={d.dominio?.tiene}
                onCambio={(v) => setD({ ...d, dominio: { ...d.dominio, tiene: v } })}
                error={errores.dominioTiene}
                ayudaSi="Lo usaremos para tus portales"
                ayudaNo="Te ayudamos a conseguir uno"
              />
              {d.dominio?.tiene && (
                <Campo etiqueta="Dominio" value={d.dominio.nombre ?? ''} onChange={(e) => setD({ ...d, dominio: { ...d.dominio, nombre: e.target.value } })} error={errores.dominio} placeholder="micolegio.edu.pe" ayuda="Tus portales quedarán, por ejemplo, en alumnos.micolegio.edu.pe" />
              )}
            </div>
            <div className="flex flex-col gap-3">
              <SiNo
                pregunta="¿La institución tiene RUC?"
                valor={d.ruc?.tiene}
                onCambio={(v) => setD({ ...d, ruc: { ...d.ruc, tiene: v } })}
                error={errores.rucTiene}
                ayudaSi="Necesario para cobrar pensiones en línea"
                ayudaNo="El resto de Kooaly funciona igual"
              />
              {d.ruc?.tiene && (
                <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
                  <Campo etiqueta="Número de RUC" inputMode="numeric" maxLength={11} value={d.ruc.numero ?? ''} onChange={(e) => setD({ ...d, ruc: { ...d.ruc, numero: e.target.value.replace(/\D/g, '') } })} error={errores.ruc} placeholder="20123456789" />
                  <Campo etiqueta="Razón social" value={d.ruc.razonSocial ?? ''} onChange={(e) => setD({ ...d, ruc: { ...d.ruc, razonSocial: e.target.value } })} error={errores.razonSocial} maxLength={200} />
                </div>
              )}
              {d.ruc?.tiene === false && (
                <Aviso tono="info">Sin RUC no podremos integrar la pasarela de pago de pensiones en tu portal. Podrás activarla más adelante, cuando lo tengas.</Aviso>
              )}
            </div>
          </div>
        )}

        {paso === 3 && (
          <div className="flex flex-col gap-7">
            <div className="flex flex-col gap-3">
              <SiNo
                pregunta="¿Trabajan actualmente (o trabajaron) con otro proveedor de servicios digitales para instituciones?"
                valor={d.proveedorAnterior?.tiene}
                onCambio={(v) => setD({ ...d, proveedorAnterior: { ...d.proveedorAnterior, tiene: v } })}
                error={errores.proveedorTiene}
              />
              {d.proveedorAnterior?.tiene && (
                <div className="grid gap-4">
                  <Campo etiqueta="¿Cuál?" value={d.proveedorAnterior.nombre ?? ''} onChange={(e) => setD({ ...d, proveedorAnterior: { ...d.proveedorAnterior, nombre: e.target.value } })} error={errores.proveedor} maxLength={120} />
                  <AreaTexto etiqueta="¿Por qué buscan cambiar?" opcional rows={3} value={d.proveedorAnterior.motivo ?? ''} onChange={(e) => setD({ ...d, proveedorAnterior: { ...d.proveedorAnterior, motivo: e.target.value } })} maxLength={1000} ayuda="Nos ayuda a planificar la migración de sus datos." />
                </div>
              )}
            </div>
            <fieldset>
              <legend className="mb-3 text-sm font-medium">¿Qué plan te interesa?</legend>
              <div role="radiogroup" className="grid gap-2 lg:grid-cols-3">
                {PLANES.map((p) => (
                  <Opcion key={p.clave} elegida={d.plan === p.clave} onElegir={() => setD({ ...d, plan: p.clave })} titulo={p.nombre} detalle={p.nota} extra={<span className="mt-2 block text-base font-bold text-on-surface">{p.precio}</span>} />
                ))}
              </div>
              {errores.plan && <p className="mt-2 text-xs font-medium text-error">{errores.plan}</p>}
              <p className="mt-3 text-xs text-on-surface-variant">El monto final lo confirma tu asesor al aprobar la solicitud.</p>
            </fieldset>
          </div>
        )}

        {paso === 4 && (
          <div className="flex flex-col gap-5">
            <p className="text-sm text-text-secondary">¿Cómo te contactamos? Un asesor te escribirá para resolver dudas y acordar los términos del servicio.</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo etiqueta="Correo de contacto" type="email" value={d.contacto?.correo ?? ''} onChange={(e) => setContacto({ correo: e.target.value })} error={errores.correo} />
              <Campo etiqueta="Celular o WhatsApp" type="tel" value={d.contacto?.telefono ?? ''} onChange={(e) => setContacto({ telefono: e.target.value })} error={errores.telefono} placeholder="+51 999 999 999" />
            </div>
            <fieldset>
              <legend className="mb-2 text-sm font-medium">Prefiero que me contacten por</legend>
              <div role="radiogroup" className="grid gap-2 sm:grid-cols-3">
                <Opcion elegida={d.contacto?.canal === 'whatsapp'} onElegir={() => setContacto({ canal: 'whatsapp' })} titulo="WhatsApp" />
                <Opcion elegida={d.contacto?.canal === 'correo'} onElegir={() => setContacto({ canal: 'correo' })} titulo="Correo" />
                <Opcion elegida={d.contacto?.canal === 'llamada'} onElegir={() => setContacto({ canal: 'llamada' })} titulo="Llamada" />
              </div>
              {errores.canal && <p className="mt-2 text-xs font-medium text-error">{errores.canal}</p>}
            </fieldset>
            <Campo etiqueta="Horario de preferencia" opcional value={d.contacto?.horario ?? ''} onChange={(e) => setContacto({ horario: e.target.value })} placeholder="Lunes a viernes, de 9 a. m. a 1 p. m." maxLength={120} />
            <AreaTexto etiqueta="Comentarios o dudas" opcional value={d.comentarios ?? ''} onChange={(e) => setD({ ...d, comentarios: e.target.value })} maxLength={2000} />
            <label className="flex items-start gap-2.5 text-sm text-text-secondary">
              <input type="checkbox" checked={d.aceptaTerminos ?? false} onChange={(e) => setD({ ...d, aceptaTerminos: e.target.checked })} className="mt-0.5 h-4 w-4 accent-[#111]" />
              <span>Confirmo que los datos son correctos y acepto los términos y condiciones y la política de privacidad de Kooaly.</span>
            </label>
            {errores.terminos && <p className="-mt-3 text-xs font-medium text-error">{errores.terminos}</p>}
          </div>
        )}

        <footer className="mt-8 flex items-center justify-between gap-3 border-t border-outline-variant pt-5">
          {paso > 0 ? (
            <Boton variante="secundario" icono={<ArrowLeft size={16} />} onClick={() => void ir(paso - 1)} disabled={ocupado}>Atrás</Boton>
          ) : (
            <span />
          )}
          {paso < PASOS.length - 1 ? (
            <Boton onClick={() => void ir(paso + 1)} cargando={ocupado}>
              Siguiente <ArrowRight size={16} />
            </Boton>
          ) : (
            <Boton onClick={() => void enviar()} cargando={ocupado} icono={<Send size={16} />}>
              {solicitud.estado === 'observada' ? 'Reenviar a revisión' : 'Enviar a revisión'}
            </Boton>
          )}
        </footer>
      </Tarjeta>
    </>
  )
}

function Estado({ s }: { s: Solicitud }) {
  const e = ESTADO_SOLICITUD[s.estado]
  const canal = s.datos.contacto?.canal === 'correo' ? 'correo electrónico' : s.datos.contacto?.canal === 'llamada' ? 'teléfono' : 'WhatsApp'
  return (
    <>
      <Encabezado
        volver={<Link to="/" className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-on-surface-variant hover:text-on-surface"><ArrowLeft size={16} /> Mis instituciones</Link>}
        titulo={s.nombre_institucion ?? 'Solicitud'}
        descripcion={s.enviada_en ? `Enviada ${hace(s.enviada_en)}` : undefined}
        accion={<Insignia tono={e.tono}>{e.texto}</Insignia>}
      />
      <div className="mb-6">
        <Progreso etapa={etapaDe(s.estado, s.suscripcion?.estado)} detenido={s.estado === 'rechazada'} />
      </div>
      <div className="mb-6 flex flex-col gap-3">
        {s.estado === 'en_revision' && (
          <Aviso tono="info" titulo="Tu solicitud está en revisión">
            {s.asesor ? `${s.asesor.nombre} es tu asesor y` : 'Un asesor'} te contactará por {canal} para resolver tus dudas y acordar los términos del servicio.
          </Aviso>
        )}
        {s.estado === 'rechazada' && <Aviso tono="error" titulo="No pudimos aprobar esta solicitud">{s.mensaje_revision}</Aviso>}
        {s.estado === 'aprobada' && s.suscripcion && (
          <Aviso tono="exito" titulo="¡Solicitud aprobada!" accion={<Link to={`/suscripciones/${s.suscripcion.id}`} className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-action px-4 text-sm font-semibold text-white hover:bg-action-hover">Ir a mi suscripción <ArrowRight size={16} /></Link>}>
            {s.mensaje_revision ?? 'Ya puedes pagar tu suscripción para que empecemos con la configuración.'}
          </Aviso>
        )}
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <ResumenSolicitud datos={s.datos} />
        <div className="flex flex-col gap-5">
          <Tarjeta titulo="Historial">
            <Linea actividad={s.actividad} />
          </Tarjeta>
          <Tarjeta>
            <p className="text-sm font-semibold">¿Tienes alguna duda?</p>
            <p className="mt-1 text-sm text-on-surface-variant">Escríbenos y te respondemos lo antes posible.</p>
            <Link to="/soporte?nuevo=1" className="mt-4 inline-flex h-9 items-center gap-2 rounded-[8px] border border-outline-variant px-4 text-sm font-semibold hover:bg-surface-hover">
              <MessageCircle size={16} /> Contactar a soporte
            </Link>
          </Tarjeta>
        </div>
      </div>
    </>
  )
}

export default function SolicitudPagina() {
  const { id } = useParams()
  const { datos, cargando, error, recargar } = useDatos<Solicitud>(`/solicitudes/${id}`)
  if (cargando && !datos) return <Cargando />
  if (error || !datos) return <Aviso tono="error">{error ?? 'No encontramos la solicitud'}</Aviso>
  if (datos.estado === 'borrador' || datos.estado === 'observada') return <Formulario key={datos.id + datos.estado} solicitud={datos} onEnviada={recargar} />
  return <Estado s={datos} />
}
