import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight, BookOpen, Compass, GraduationCap, Lightbulb, Play, Users } from 'lucide-react'
import { api, mensajeAmable, OrbeNexa, useConsulta, useSesion, type EstadoBienvenidaAlumno, type PreguntaBienvenida, type RespuestasBienvenida } from '@kooaly/api'
import './bienvenida-alumno.css'

const marca = new URL('../../../../../packages/api/assets/kooaly-sidebar-horizontal-blanco.png', import.meta.url).href
const iconos = [Play, BookOpen, Lightbulb, Users, Compass]

/** La base de datos, compartida con móvil, decide si esta cuenta ya terminó. */
export default function BienvenidaAlumno({ children }: { children: ReactNode }) {
  const { usuario } = useSesion()
  return <PuertaBienvenida key={usuario?.id} nombre={usuario?.nombres ?? ''}>{children}</PuertaBienvenida>
}

function PuertaBienvenida({ nombre, children }: { nombre: string; children: ReactNode }) {
  const consulta = useConsulta(senal => api.miBienvenida(senal), [], { temas: [] })
  const [terminada, setTerminada] = useState(false)
  const completada = terminada || consulta.datos?.completada
  const { recargar } = consulta
  useEffect(() => {
    if (completada) return
    const revisar = () => { if (document.visibilityState === 'visible') recargar() }
    window.addEventListener('focus', revisar)
    document.addEventListener('visibilitychange', revisar)
    return () => {
      window.removeEventListener('focus', revisar)
      document.removeEventListener('visibilitychange', revisar)
    }
  }, [completada, recargar])
  if (completada) return children
  if (!consulta.datos) return (
    <div className="bienvenida-alumno bienvenida-espera">
      <OrbeNexa className="bienvenida-orbe" />
      <p role={consulta.error ? 'alert' : 'status'}>{consulta.error ? mensajeAmable(consulta.error) : 'Preparando tu bienvenida…'}</p>
      {consulta.error && <button className="bienvenida-principal" onClick={recargar}>Reintentar</button>}
    </div>
  )
  return <Encuesta inicial={consulta.datos} nombre={nombre} alTerminar={() => setTerminada(true)} />
}

export function Encuesta({ inicial, nombre, alTerminar }: { inicial: EstadoBienvenidaAlumno; nombre: string; alTerminar: () => void }) {
  const [paso, setPaso] = useState(inicial.paso)
  const [respuestas, setRespuestas] = useState<Partial<RespuestasBienvenida>>({ horasSemanales: 8, ...inicial.respuestas })
  const [fase, setFase] = useState<'entrada' | 'salida' | 'quieta'>('entrada')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const siguiente = useRef(paso)
  const titulo = useRef<HTMLHeadingElement>(null)
  const pregunta = inicial.preguntas[paso - 1]
  const final = paso === 7
  const bloqueado = guardando || fase !== 'quieta'
  const seleccion = pregunta ? respuestas[pregunta.clave] : undefined
  const puedeContinuar = paso === 0 || seleccion !== undefined

  useEffect(() => { titulo.current?.focus({ preventScroll: true }) }, [paso])

  const elegir = (valor: string | number | null) => {
    if (!pregunta || bloqueado) return
    setRespuestas(actual => ({ ...actual, [pregunta.clave]: valor }))
    setError(null)
  }

  const mover = (destino: number) => {
    siguiente.current = destino
    setFase('salida')
  }

  const continuar = async () => {
    if (bloqueado || !puedeContinuar) return
    if (paso === 6) { mover(7); return }
    setGuardando(true)
    setError(null)
    try {
      const guardado = await api.guardarMiBienvenida({
        respuestas: pregunta ? { [pregunta.clave]: seleccion } : {}, paso: paso + 1,
      })
      if (guardado.completada) { alTerminar(); return }
      mover(paso + 1)
    } catch (problema) {
      setError(mensajeAmable(problema))
    } finally { setGuardando(false) }
  }

  return (
    <div className="bienvenida-alumno">
      <header className="bienvenida-cabecera">
        <img src={marca} alt="Kooaly Educación" className="bienvenida-marca" />
        <div className="bienvenida-indicador">
          <span>Bienvenido</span>
          <div role="progressbar" aria-label="Progreso de la bienvenida" aria-valuemin={0} aria-valuemax={6} aria-valuenow={Math.min(paso, 6)}>
            <span style={{ width: `${Math.max(8, Math.min(paso / 6, 1) * 100)}%` }} />
          </div>
        </div>
      </header>
      <main className="bienvenida-escenario">
        <section
          className={`bienvenida-pregunta bienvenida-${fase}`}
          aria-busy={guardando}
          onAnimationEnd={e => {
            if (e.target !== e.currentTarget) return
            if (fase === 'salida') { setPaso(siguiente.current); setFase('entrada') }
            else if (fase === 'entrada') setFase('quieta')
          }}
        >
          <OrbeNexa className="bienvenida-orbe" />
          {final ? <FinalBienvenida respuestas={respuestas} alTerminar={alTerminar} volver={() => mover(6)} /> : (
            <>
              <h1 ref={titulo} tabIndex={-1}>{paso === 0 ? `¡Hola${nombre ? `, ${nombre}` : ''}!` : pregunta?.titulo}</h1>
              <p className="bienvenida-descripcion">{paso === 0 ? 'Soy Nexa, tu asistente de IA. Me gustaría conocerte un poco antes de empezar.' : pregunta?.descripcion}</p>
              {paso === 0 ? (
                <div className="bienvenida-presentacion">
                  <button className="bienvenida-principal" disabled={bloqueado} onClick={() => void continuar()}>Empecemos <ArrowRight size={16} /></button>
                  <p>Son 6 preguntas cortas sobre cómo te gusta estudiar.<br />Tus respuestas se guardan para tu institución.</p>
                </div>
              ) : pregunta && (
                <Opciones pregunta={pregunta} valor={seleccion} elegir={elegir} bloqueado={bloqueado} />
              )}
              {error && <p className="bienvenida-error" role="alert">{error}</p>}
            </>
          )}
        </section>
      </main>
      <footer className="bienvenida-pie">
        {paso === 0 ? <p><strong>Tu aprendizaje, a tu manera.</strong><span>Descubre todo lo que puedes hacer con Kooaly.</span></p> : !final && (
          <div className="bienvenida-navegacion">
            <button className="bienvenida-atras" disabled={bloqueado} onClick={() => mover(paso - 1)}><ArrowLeft size={16} /> Atrás</button>
            <span className="bienvenida-contador">{paso} de 6</span>
            <button className="bienvenida-principal" disabled={bloqueado || !puedeContinuar} onClick={() => void continuar()}>{guardando ? 'Guardando…' : 'Continuar'}</button>
          </div>
        )}
      </footer>
    </div>
  )
}

function Opciones({ pregunta, valor, elegir, bloqueado }: { pregunta: PreguntaBienvenida; valor: unknown; elegir: (v: string | number | null) => void; bloqueado: boolean }) {
  if (pregunta.tipo === 'horas') {
    const horas = typeof valor === 'number' ? valor : 8
    return (
      <div className="bienvenida-horas">
        <output htmlFor="horas-estudio">{horas}</output>
        <span>horas por semana</span>
        <p>Encuentra un ritmo que funcione para ti</p>
        <input id="horas-estudio" aria-label="Horas de estudio por semana" type="range" min={2} max={20} step={1} value={horas} disabled={bloqueado} onChange={e => elegir(Number(e.target.value))} style={{ background: `linear-gradient(to right, var(--b-acento) ${(horas - 2) / 18 * 100}%, #292b2e ${(horas - 2) / 18 * 100}%)` }} />
        <div className="bienvenida-marcas">{[2, 8, 14, 20].map(n => <button key={n} disabled={bloqueado} onClick={() => elegir(n)}>{n} h</button>)}</div>
      </div>
    )
  }
  const nivel = pregunta.tipo === 'nivel'
  const chips = pregunta.tipo === 'cursos'
  return (
    <div className={`bienvenida-opciones ${nivel ? 'bienvenida-niveles' : chips ? 'bienvenida-cursos' : 'bienvenida-tarjetas'}`} role="group" aria-label={pregunta.titulo}>
      {pregunta.opciones.map((opcion, indice) => {
        const dato = opcion.valor === 'sin-cursos' ? null : opcion.valor
        const activa = valor === dato
        const Icono = iconos[indice % iconos.length] ?? GraduationCap
        return (
          <button key={opcion.valor} aria-pressed={activa} disabled={bloqueado} onClick={() => elegir(dato)} className={`bienvenida-opcion ${activa ? 'seleccionada' : ''}`}>
            <span className="bienvenida-relleno" aria-hidden="true" />
            {!nivel && !chips && <span className={`bienvenida-icono bienvenida-tinte-${indice}`}><Icono size={20} /></span>}
            <span className="bienvenida-etiqueta">{opcion.etiqueta}</span>
            {!nivel && !chips && opcion.detalle && <span className="bienvenida-detalle">{opcion.detalle}</span>}
          </button>
        )
      })}
    </div>
  )
}

function FinalBienvenida({ respuestas, alTerminar, volver }: { respuestas: Partial<RespuestasBienvenida>; alTerminar: () => void; volver: () => void }) {
  const [intento, setIntento] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [lista, setLista] = useState(false)
  const terminarRef = useRef(alTerminar)
  useEffect(() => { terminarRef.current = alTerminar }, [alTerminar])
  useEffect(() => {
    let vigente = true
    let salida: ReturnType<typeof setTimeout> | undefined
    const tiempo = new Promise<void>(resolver => { salida = setTimeout(resolver, 2200) })
    void Promise.all([api.guardarMiBienvenida({ respuestas, paso: 6, finalizar: true }), tiempo])
      .then(() => {
        if (!vigente) return
        setLista(true)
        salida = setTimeout(() => terminarRef.current(), 400)
      })
      .catch(problema => { if (vigente) setError(mensajeAmable(problema)) })
    return () => { vigente = false; clearTimeout(salida) }
  }, [intento, respuestas])
  return (
    <div className="bienvenida-final">
      <h1>Estamos personalizando tu experiencia…</h1>
      <p>Preparando tu espacio para aprender.</p>
      <div key={intento} className={`bienvenida-carga ${lista ? 'lista' : ''}`} role="progressbar" aria-label="Preparando tu experiencia" aria-valuemin={0} aria-valuemax={100} {...(lista ? { 'aria-valuenow': 100 } : {})}><span /></div>
      {error && <div role="alert"><p className="bienvenida-error">{error}</p><div className="bienvenida-reintento"><button className="bienvenida-atras" onClick={volver}>Revisar respuestas</button><button className="bienvenida-principal" onClick={() => { setError(null); setIntento(n => n + 1) }}>Reintentar</button></div></div>}
    </div>
  )
}
