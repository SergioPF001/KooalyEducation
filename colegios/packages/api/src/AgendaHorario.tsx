import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarDays, ChevronLeft, ChevronRight, Clock3, UtensilsCrossed } from 'lucide-react'
import { SelectorSemana } from './SelectorSemana'
import type { BloqueCalendarioHorario } from './CalendarioHorario'
import { DIAS_AGENDA, etiquetaSemanaAgenda, mismaFechaAgenda, semanaAgenda, sumarDiasAgenda } from './fechasHorario'
import './agenda-horario.css'

/** Una entrega tiene fecha propia: no se repite al cambiar de semana. */
export interface EntregaAgenda {
  id: string
  titulo: string
  curso: string
  vence: string
  docente?: string | null
  ruta?: string
  tipo?: string
}

type Evento<T> = { tipo: 'clase'; inicio: number; bloque: T } | { tipo: 'entrega'; inicio: number; entrega: EntregaAgenda }
const SIN_ENTREGAS: readonly EntregaAgenda[] = []
const hora = (minutos: number) => `${String(Math.floor(minutos / 60)).padStart(2, '0')}:${String(minutos % 60).padStart(2, '0')}`

function eventosDelDia<T extends BloqueCalendarioHorario>(bloques: readonly T[], entregas: readonly EntregaAgenda[], fecha: Date): Evento<T>[] {
  const dia = (fecha.getDay() + 6) % 7
  const clases: Evento<T>[] = bloques.filter(b => b.tipo === 'clase' && b.dia === dia)
    .map(bloque => ({ tipo: 'clase', inicio: bloque.inicio, bloque }))
  const tareas: Evento<T>[] = entregas.flatMap(entrega => {
    const vence = new Date(entrega.vence)
    if (!mismaFechaAgenda(vence, fecha)) return []
    return [{ tipo: 'entrega', inicio: vence.getHours() * 60 + vence.getMinutes(), entrega }]
  })
  return [...clases, ...tareas].sort((a, b) => a.inicio - b.inicio)
}

/** Agrupa una pausa repetida en varias filas del horario institucional. */
function pausasDelHorario(bloques: readonly BloqueCalendarioHorario[]) {
  const pausas = new Map<string, { titulo: string; inicio: number; fin: number; dias: Set<number> }>()
  for (const bloque of bloques) {
    if (bloque.tipo === 'clase') continue
    const clave = `${bloque.tipo}:${bloque.inicio}:${bloque.fin}`
    const pausa = pausas.get(clave) ?? { titulo: bloque.tipo === 'almuerzo' ? 'Almuerzo' : 'Receso', inicio: bloque.inicio, fin: bloque.fin, dias: new Set<number>() }
    for (const dia of bloque.dia === null ? [0, 1, 2, 3, 4] : [bloque.dia]) pausa.dias.add(dia)
    pausas.set(clave, pausa)
  }
  return [...pausas.entries()].sort(([, a], [, b]) => a.inicio - b.inicio)
}

export function AgendaHorario<T extends BloqueCalendarioHorario>({
  bloques,
  entregas = SIN_ENTREGAS,
  cargando = false,
  rutaBloque,
  hoy: fechaHoy,
}: {
  bloques: readonly T[]
  entregas?: readonly EntregaAgenda[]
  cargando?: boolean
  rutaBloque?: (bloque: T) => string | undefined
  hoy?: Date
}) {
  const [hoy] = useState(() => fechaHoy ?? new Date())
  const [fecha, setFecha] = useState(hoy)
  const semana = useMemo(() => semanaAgenda(fecha), [fecha])
  const eventos = useMemo(() => semana.map(dia => eventosDelDia(bloques, entregas, dia)), [bloques, entregas, semana])
  const pausas = useMemo(() => pausasDelHorario(bloques), [bloques])
  const clases = bloques.filter(b => b.tipo === 'clase')
  const cursos = new Set(clases.map(b => b.titulo)).size
  const horas = Math.round(clases.reduce((total, b) => total + b.fin - b.inicio, 0) / 60)

  return (
    <section className="agenda-horario" aria-label="Tu Horario">
      <div className="agenda-encabezado">
        <h1>Tu Horario</h1>
        <p>{cargando ? 'Cargando tu horario…' : `${cursos} ${cursos === 1 ? 'curso' : 'cursos'} · ${horas} horas semanales`}</p>
        <div className="agenda-leyenda" aria-label="Tipos de actividad">
          <span><i className="agenda-punto-clase" aria-hidden />Clase</span>
          <span><i className="agenda-punto-entrega" aria-hidden />Entrega</span>
        </div>
      </div>

      <div className="agenda-barra">
        <div className="agenda-navegacion">
          <button type="button" className="agenda-hoy" onClick={() => setFecha(hoy)}>Hoy</button>
          <button type="button" className="agenda-flecha" aria-label="Semana anterior" onClick={() => setFecha(actual => sumarDiasAgenda(actual, -7))}><ChevronLeft size={16} /></button>
          <button type="button" className="agenda-flecha" aria-label="Semana siguiente" onClick={() => setFecha(actual => sumarDiasAgenda(actual, 7))}><ChevronRight size={16} /></button>
          <SelectorSemana fechas={semana} hoy={hoy} compacto fechaVisible={fecha} texto={etiquetaSemanaAgenda(semana)} onSeleccionarFecha={setFecha} />
        </div>
        {!cargando && pausas.length > 0 && <aside className="agenda-pausas" aria-label="Pausas del horario">
          {pausas.map(([id, pausa]) => <span key={id}><UtensilsCrossed size={14} aria-hidden /><span>{pausa.titulo} <span className="agenda-pausa-hora">{hora(pausa.inicio)} – {hora(pausa.fin)}</span> · {[...pausa.dias].sort().map(dia => DIAS_AGENDA[dia]).join(', ')}</span></span>)}
        </aside>}
      </div>

      <div className="agenda-desplazamiento" aria-busy={cargando}>
        <div className="agenda-semana">
          {semana.map((dia, indice) => (
            <section key={dia.getTime()} className="agenda-dia" aria-label={dia.toLocaleDateString('es-PE', { dateStyle: 'full' })}>
              <h2 className={`agenda-dia-titulo${mismaFechaAgenda(dia, hoy) ? ' agenda-dia-titulo--hoy' : ''}`}>
                <span>{mismaFechaAgenda(dia, hoy) && <i aria-hidden />}{DIAS_AGENDA[indice]}</span>
                <time dateTime={fechaIso(dia)} aria-current={mismaFechaAgenda(dia, hoy) ? 'date' : undefined}>{dia.getDate()}</time>
              </h2>
              <div className="agenda-clases">
                {cargando ? <EsqueletoDia /> : eventos[indice].map(evento => evento.tipo === 'clase'
                  ? <TarjetaClase key={`clase-${evento.bloque.id}`} bloque={evento.bloque} ruta={rutaBloque?.(evento.bloque)} />
                  : <TarjetaEntrega key={`entrega-${evento.entrega.id}`} entrega={evento.entrega} inicio={evento.inicio} />)}
              </div>
            </section>
          ))}
        </div>
        {!cargando && eventos.every(lista => lista.length === 0) && (
          <div className="agenda-vacia"><CalendarDays size={24} strokeWidth={1.5} /><h2>No hay actividades esta semana</h2><p>Las clases y entregas programadas aparecerán aquí.</p></div>
        )}
      </div>
    </section>
  )
}

function fechaIso(fecha: Date) {
  return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`
}

function TarjetaClase({ bloque, ruta }: { bloque: BloqueCalendarioHorario; ruta?: string }) {
  const contenido = <>
    <h3 title={bloque.titulo}>{bloque.titulo}</h3>
    <p className="agenda-hora"><Clock3 size={13} aria-hidden />{hora(bloque.inicio)} – {hora(bloque.fin)}</p>
    <p className="agenda-docente" title={bloque.docente ?? undefined}>{bloque.docente || 'Docente por asignar'}</p>
    <span className="agenda-modalidad">{bloque.modalidad === 'virtual' ? 'Virtual' : 'Presencial'}</span>
    {bloque.enVivo && <span className="agenda-en-vivo">En vivo</span>}
  </>
  return ruta ? <Link to={ruta} className="agenda-tarjeta agenda-tarjeta--clase">{contenido}</Link> : <article className="agenda-tarjeta agenda-tarjeta--clase">{contenido}</article>
}

function TarjetaEntrega({ entrega, inicio }: { entrega: EntregaAgenda; inicio: number }) {
  const contenido = <>
    <h3 title={entrega.titulo}>{entrega.titulo}</h3>
    <p className="agenda-hora"><Clock3 size={13} aria-hidden />Entrega · {hora(inicio)}</p>
    <p className="agenda-curso">{entrega.curso}</p>
    {entrega.docente && <p className="agenda-docente">{entrega.docente}</p>}
    <span className="agenda-modalidad">{entrega.tipo ?? 'Tarea'}</span>
  </>
  return entrega.ruta ? <Link to={entrega.ruta} className="agenda-tarjeta agenda-tarjeta--entrega">{contenido}</Link> : <article className="agenda-tarjeta agenda-tarjeta--entrega">{contenido}</article>
}

function EsqueletoDia() {
  return <><span className="agenda-esqueleto" /><span className="agenda-esqueleto" /></>
}
