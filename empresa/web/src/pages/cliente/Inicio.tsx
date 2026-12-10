import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Building2, Plus } from 'lucide-react'
import { api, mensajeAmable } from '../../lib/api'
import { useSesion } from '../../lib/sesion'
import { useDatos } from '../../lib/usarDatos'
import { ESTADO_SOLICITUD, ESTADO_SUSCRIPCION, NOMBRE_TIPO, diasHasta, fecha, soles, textoDias, etapaDe } from '../../lib/formato'
import type { ResumenSolicitud, ResumenSuscripcion } from '../../lib/tipos'
import { Aviso, Boton, Cargando, Encabezado, Insignia, Vacio } from '../../components/ui'
import { Progreso } from '../../components/Seguimiento'

/** Qué toca hacer ahora con cada institución, en una frase y un botón. */
function siguientePaso(s: ResumenSolicitud, sus?: ResumenSuscripcion) {
  if (sus) {
    if (sus.estado === 'pendiente_pago') return { texto: `Tu solicitud fue aprobada. Paga ${soles(sus.cobro_pendiente_monto)} para empezar la configuración.`, boton: 'Pagar suscripción', a: `/suscripciones/${sus.id}`, destacado: true }
    if (sus.estado === 'en_implementacion') return { texto: 'Pago recibido. Estamos configurando tus portales (1 a 3 días hábiles).', boton: 'Ver avance', a: `/suscripciones/${sus.id}` }
    if (sus.estado === 'vencida') return { texto: 'Tienes un pago vencido. Ponte al día para evitar la suspensión.', boton: 'Pagar ahora', a: `/suscripciones/${sus.id}`, destacado: true }
    if (sus.cobro_pendiente_id && sus.cobro_pendiente_vence) {
      return { texto: `Próximo pago de ${soles(sus.cobro_pendiente_monto)} ${textoDias(diasHasta(sus.cobro_pendiente_vence))} (${fecha(sus.cobro_pendiente_vence)}).`, boton: 'Pagar', a: `/suscripciones/${sus.id}`, destacado: true }
    }
    return { texto: sus.vence_en ? `Servicio al día hasta el ${fecha(sus.vence_en)}.` : ESTADO_SUSCRIPCION[sus.estado].texto, boton: 'Ver suscripción', a: `/suscripciones/${sus.id}` }
  }
  switch (s.estado) {
    case 'borrador':
      return { texto: 'Completa el formulario y envíalo a revisión.', boton: 'Continuar solicitud', a: `/solicitudes/${s.id}`, destacado: true }
    case 'observada':
      return { texto: 'Tu asesor pidió corregir o completar algunos datos.', boton: 'Corregir solicitud', a: `/solicitudes/${s.id}`, destacado: true }
    case 'en_revision':
      return { texto: 'Un asesor revisará tu solicitud y te contactará para acordar los detalles.', boton: 'Ver estado', a: `/solicitudes/${s.id}` }
    case 'rechazada':
      return { texto: 'No pudimos aprobar esta solicitud.', boton: 'Ver detalle', a: `/solicitudes/${s.id}` }
    default:
      return { texto: 'Solicitud aprobada.', boton: 'Ver solicitud', a: `/solicitudes/${s.id}` }
  }
}

export default function Inicio() {
  const { usuario } = useSesion()
  const navegar = useNavigate()
  const solicitudes = useDatos<ResumenSolicitud[]>('/solicitudes')
  const suscripciones = useDatos<ResumenSuscripcion[]>('/suscripciones')
  const [creando, setCreando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function nueva() {
    setCreando(true)
    try {
      const { id } = await api<{ id: string }>('/solicitudes', 'POST')
      navegar(`/solicitudes/${id}`)
    } catch (e) {
      setError(mensajeAmable(e))
      setCreando(false)
    }
  }

  const cargando = solicitudes.cargando || suscripciones.cargando
  const lista = solicitudes.datos ?? []
  const subs = suscripciones.datos ?? []

  return (
    <>
      <Encabezado
        titulo={`Hola, ${usuario?.nombre.split(' ')[0]}`}
        descripcion="Aquí sigues la contratación y el servicio de cada institución."
        accion={lista.length > 0 && <Boton icono={<Plus size={16} />} onClick={() => void nueva()} cargando={creando}>Nueva solicitud</Boton>}
      />
      {(error || solicitudes.error) && (
        <div className="mb-5">
          <Aviso tono="error">{error ?? solicitudes.error}</Aviso>
        </div>
      )}
      {cargando ? (
        <Cargando />
      ) : lista.length === 0 ? (
        <Vacio
          icono={<Building2 size={28} strokeWidth={1.75} />}
          titulo="Empecemos con tu institución"
          texto="Completa una solicitud con los datos de tu institución. Un asesor la revisará y te contactará por WhatsApp o correo para resolver tus dudas y acordar el servicio."
          accion={<Boton onClick={() => void nueva()} cargando={creando} icono={<ArrowRight size={16} />}>Completar solicitud</Boton>}
        />
      ) : (
        <ul className="flex flex-col gap-4">
          {lista.map((s) => {
            const sus = subs.find((x) => x.id === s.suscripcion_id)
            const paso = siguientePaso(s, sus)
            const estado = sus ? ESTADO_SUSCRIPCION[sus.estado] : ESTADO_SOLICITUD[s.estado]
            return (
              <li key={s.id} className="aparecer rounded-[20px] border border-outline-variant bg-surface p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="truncate text-lg font-semibold">{s.nombre_institucion ?? 'Solicitud sin completar'}</h2>
                    <p className="mt-0.5 text-sm text-on-surface-variant">
                      {s.tipo_institucion ? NOMBRE_TIPO[s.tipo_institucion] : 'Institución'}
                      {sus && ` · Plan ${sus.plan === 'anual' ? 'Anual' : sus.plan === 'mensual' ? 'Mensual' : 'Personalizado'}`}
                    </p>
                  </div>
                  <Insignia tono={estado.tono}>{estado.texto}</Insignia>
                </div>
                <div className="mt-5">
                  <Progreso etapa={etapaDe(s.estado, sus?.estado)} detenido={s.estado === 'rechazada' || sus?.estado === 'vencida' || sus?.estado === 'suspendida'} />
                </div>
                <div className="mt-5 flex flex-col gap-3 border-t border-outline-variant pt-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-sm text-text-secondary">{paso.texto}</p>
                  <Link
                    to={paso.a}
                    className={
                      paso.destacado
                        ? 'inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full bg-action px-4 text-sm font-semibold text-on-action hover:bg-action-hover'
                        : 'inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full border border-outline-variant px-4 text-sm font-semibold hover:bg-surface-hover'
                    }
                  >
                    {paso.boton}
                    <ArrowRight size={16} />
                  </Link>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
