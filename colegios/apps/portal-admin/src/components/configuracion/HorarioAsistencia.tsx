import { useState, type FormEvent } from 'react'
import { api, mensajeAmable } from '@kooaly/api'
import { useInstitucion } from '../../institucion/contexto'
import { Campo, Entrada, Seccion, type SeccionForm } from '../ui/formulario'
import { BOTON_PRIMARIO } from '../ui/boton'

export default function HorarioAsistencia({ seccion }: { seccion: SeccionForm }) {
  const { datos, cargando, aplicar } = useInstitucion()
  const [horario, setHorario] = useState<{ entrada: string; salida: string } | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [guardado, setGuardado] = useState(false)
  const horas = horario ?? { entrada: datos?.horaEntrada?.slice(0, 5) ?? '', salida: datos?.horaSalida?.slice(0, 5) ?? '' }

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setGuardado(false)
    if (!horas.entrada || !horas.salida || horas.salida <= horas.entrada) {
      setError('Define ambas horas. La salida debe ser posterior a la entrada.')
      return
    }
    setGuardando(true)
    try {
      aplicar(await api.editarInstitucion({ horaEntrada: horas.entrada, horaSalida: horas.salida }))
      setHorario(null)
      setGuardado(true)
    } catch (fallo) {
      setError(mensajeAmable(fallo))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Seccion {...seccion}>
      <form onSubmit={guardar} className="flex flex-col gap-5">
        <p className="text-sm text-on-surface-variant">
          Después de la hora de entrada, el escaneo registra tardanza. La salida guarda la hora real,
          incluso si el alumno se retira antes del horario previsto. Zona horaria: {datos?.zonaHoraria ?? 'America/Lima'}.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Hora de entrada">
            <Entrada type="time" aria-label="Hora de entrada" required value={horas.entrada} disabled={cargando || guardando}
              onChange={e => { setHorario({ ...horas, entrada: e.target.value }); setGuardado(false) }} />
          </Campo>
          <Campo etiqueta="Hora de salida">
            <Entrada type="time" aria-label="Hora de salida" required value={horas.salida} disabled={cargando || guardando}
              onChange={e => { setHorario({ ...horas, salida: e.target.value }); setGuardado(false) }} />
          </Campo>
        </div>
        {!datos?.horaEntrada && <p className="text-sm text-on-surface-variant">Configura este horario para habilitar el registro con QR.</p>}
        {error && <p role="alert" className="text-sm text-error">{error}</p>}
        {guardado && <p role="status" className="text-sm text-on-surface">Horario guardado.</p>}
        <button type="submit" className={`${BOTON_PRIMARIO} self-start`} disabled={cargando || guardando}>
          {guardando ? 'Guardando…' : 'Guardar horario'}
        </button>
      </form>
    </Seccion>
  )
}
