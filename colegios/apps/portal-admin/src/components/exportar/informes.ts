import type { Columna, Seccion } from '../../data/pensiones'
import {
  aNumero,
  soles,
  type ColumnaInforme,
  type Informe,
  type TablaInforme,
  type TipoDato,
  type Valor,
} from './modelo'

/* ────────────────────────────────────────────────────────────
   Los informes del panel, armados con los datos que cada
   pantalla ya tiene cargados. Solo traducen: no piden nada al
   servidor ni calculan distinto que la pantalla, así el archivo
   dice exactamente lo mismo que se está viendo.
   ──────────────────────────────────────────────────────────── */

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Setiembre', 'Octubre', 'Noviembre', 'Diciembre']

/** «2026-03» → «Marzo 2026». */
export function mesLargo(mes: string): string {
  const [anio, numero] = mes.split('-')
  return `${MESES[Number(numero) - 1] ?? mes} ${anio}`
}

const hoy = () => new Date().toISOString().slice(0, 10)

// ── Tesorería ──────────────────────────────────────────────

/** Cómo se lee cada tipo de celda del panel en un archivo. */
const TIPO_DE_CELDA: Record<Columna['tipo'], TipoDato> = {
  indice: 'numero',
  principal: 'texto',
  enlace: 'texto',
  texto: 'texto',
  numero: 'numero',
  monto: 'moneda',
  estado: 'estado',
  barra: 'porcentaje',
  quitar: 'texto',
  acciones: 'texto',
}

/** Una sección del panel de tesorería, con sus mismas columnas y un total de los montos. */
export function tablaDeSeccion(seccion: Seccion): TablaInforme {
  /* Los botones de la tabla no son datos: no van al archivo. */
  seccion = {
    ...seccion,
    columnas: seccion.columnas.filter(c => c.tipo !== 'quitar' && c.tipo !== 'acciones'),
  }
  const columnas: ColumnaInforme[] = seccion.columnas.map(c => ({
    titulo: c.label,
    tipo: TIPO_DE_CELDA[c.tipo],
    ancho: Number.parseFloat(c.ancho) || 1,
  }))
  const filas: Valor[][] = seccion.filas.map(fila =>
    seccion.columnas.map(c => {
      const valor = fila[c.key]
      return valor === undefined ? null : valor
    })
  )
  const montos = seccion.columnas.map(c => c.tipo === 'monto')
  const total =
    montos.some(Boolean) && filas.length > 0
      ? seccion.columnas.map((_, i) =>
          montos[i]
            ? filas.reduce((suma, f) => suma + (aNumero(f[i] ?? null) ?? 0), 0)
            : i === 0
              ? 'Total'
              : null
        )
      : undefined
  return { titulo: seccion.titulo, descripcion: seccion.descripcion, columnas, filas, total }
}

export function informeSeccion(seccion: Seccion): Informe {
  return {
    titulo: seccion.titulo,
    subtitulo: `Tesorería · ${seccion.filas.length} registros`,
    archivo: `Tesoreria_${seccion.titulo}_${hoy()}`,
    tablas: [tablaDeSeccion(seccion)],
  }
}

export type PuntoMensual = { mes: string; recaudado: number; pendiente: number; vencido: number }

export function tablaRecaudacion(puntos: PuntoMensual[]): TablaInforme {
  return {
    titulo: 'Recaudación mensual',
    descripcion: 'Lo cobrado, lo que falta cobrar y lo vencido en cada mes del año.',
    columnas: [
      { titulo: 'Mes', ancho: 2 },
      { titulo: 'Recaudado', tipo: 'moneda', ancho: 1.5 },
      { titulo: 'Por cobrar', tipo: 'moneda', ancho: 1.5 },
      { titulo: 'Vencido', tipo: 'moneda', ancho: 1.5 },
    ],
    filas: puntos.map(p => [mesLargo(p.mes), p.recaudado, p.pendiente, p.vencido]),
    total: [
      'Total del año',
      puntos.reduce((s, p) => s + p.recaudado, 0),
      null,
      null,
    ],
  }
}

/** Lo que dicen las cuatro tarjetas de la página de Pagos. */
function datosDeTesoreria(puntos: PuntoMensual[]) {
  const ultimo = puntos.at(-1)
  return [
    { etiqueta: 'Recaudado este mes', valor: soles(ultimo?.recaudado ?? 0) },
    { etiqueta: 'Recaudado en el año', valor: soles(puntos.reduce((s, p) => s + p.recaudado, 0)) },
    { etiqueta: 'Por cobrar', valor: soles(ultimo?.pendiente ?? 0) },
    { etiqueta: 'Vencido', valor: soles(ultimo?.vencido ?? 0) },
  ]
}

export function informeRecaudacion(puntos: PuntoMensual[], imagen?: string): Informe {
  return {
    titulo: 'Recaudación del año',
    subtitulo: 'Tesorería · mes a mes',
    archivo: `Recaudacion_${hoy()}`,
    datos: datosDeTesoreria(puntos),
    imagen: imagen ? { src: imagen, titulo: 'Recaudación mensual' } : undefined,
    tablas: [tablaRecaudacion(puntos)],
  }
}

/** El informe completo de tesorería: tarjetas, gráfico, el mes a mes y las ocho listas. */
export function informeTesoreria(puntos: PuntoMensual[], secciones: Seccion[], imagen?: string): Informe {
  return {
    titulo: 'Reporte de tesorería',
    subtitulo: 'Recaudación, cobranza, becas y medios de pago',
    archivo: `Reporte_tesoreria_${hoy()}`,
    datos: datosDeTesoreria(puntos),
    imagen: imagen ? { src: imagen, titulo: 'Recaudación mensual' } : undefined,
    tablas: [tablaRecaudacion(puntos), ...secciones.map(tablaDeSeccion)],
  }
}

export function informeSecciones(secciones: Seccion[]): Informe {
  return {
    titulo: 'Detalle de pagos',
    subtitulo: 'Las listas del panel de tesorería',
    archivo: `Detalle_pagos_${hoy()}`,
    tablas: secciones.map(tablaDeSeccion),
  }
}

// ── Reportes: la lista de alumnos ──────────────────────────

export type FilaListaReporte = {
  nombre: string
  email: string
  aula: string
  nivel: string
  pagos: number
  impagas: number
  deuda: number
  beca: boolean
  estado: string
}

export function informeListaReportes(alumnos: FilaListaReporte[], filtro: string): Informe {
  const deuda = alumnos.reduce((s, a) => s + a.deuda, 0)
  return {
    titulo: 'Reporte de pagos por alumno',
    subtitulo: `${filtro} · ${alumnos.length} ${alumnos.length === 1 ? 'alumno' : 'alumnos'}`,
    archivo: `Reporte_alumnos_${filtro}_${hoy()}`,
    datos: [
      { etiqueta: 'Alumnos', valor: String(alumnos.length) },
      { etiqueta: 'Al día', valor: String(alumnos.filter(a => a.deuda <= 0).length) },
      { etiqueta: 'Con deuda', valor: String(alumnos.filter(a => a.deuda > 0).length) },
      { etiqueta: 'Deuda total', valor: soles(deuda) },
    ],
    tablas: [
      {
        titulo: 'Alumnos',
        columnas: [
          { titulo: 'Alumno', ancho: 2.4 },
          { titulo: 'Correo', ancho: 2.4 },
          { titulo: 'Aula', ancho: 1.6 },
          { titulo: 'Nivel', ancho: 1.1 },
          { titulo: 'Cuotas pagadas', tipo: 'numero', ancho: 1 },
          { titulo: 'Cuotas impagas', tipo: 'numero', ancho: 1 },
          { titulo: 'Deuda', tipo: 'moneda', ancho: 1.2 },
          { titulo: 'Beca', ancho: 0.7 },
          { titulo: 'Estado', tipo: 'estado', ancho: 1 },
        ],
        filas: alumnos.map(a => [a.nombre, a.email, a.aula, a.nivel, a.pagos, a.impagas, a.deuda, a.beca ? 'Sí' : 'No', a.estado]),
        total: ['Total', null, null, null, null, null, deuda, null, null],
      },
    ],
  }
}

// ── Inicio ─────────────────────────────────────────────────

export type CuentaDirectorioInforme = {
  nombre: string
  email: string
  meta: string
  telefono: string | null
  creadoEn: string
  activa: boolean
}

export function informeDirectorio(rol: string, cuentas: CuentaDirectorioInforme[]): Informe {
  const detalle = rol === 'Alumnos' ? 'Código' : rol === 'Docentes' ? 'Especialidad' : 'Pupilos'
  return {
    titulo: `Directorio de ${rol.toLowerCase()}`,
    subtitulo: `${cuentas.length} ${cuentas.length === 1 ? 'cuenta' : 'cuentas'}`,
    archivo: `Directorio_${rol}_${hoy()}`,
    tablas: [
      {
        titulo: rol,
        columnas: [
          { titulo: 'N.º', tipo: 'numero', ancho: 0.5 },
          { titulo: 'Nombre', ancho: 2.4 },
          { titulo: 'Correo', ancho: 2.6 },
          { titulo: detalle, ancho: 1.6 },
          { titulo: 'Teléfono', ancho: 1.2 },
          { titulo: 'Alta', ancho: 1.1 },
          { titulo: 'Estado', tipo: 'estado', ancho: 1 },
        ],
        filas: cuentas.map((c, i) => [
          i + 1,
          c.nombre,
          c.email,
          c.meta,
          c.telefono,
          new Date(c.creadoEn).toLocaleDateString('es-PE'),
          c.activa ? 'Activa' : 'Suspendida',
        ]),
      },
    ],
  }
}

export type AulaInforme = {
  nombre: string
  nivel: string
  turno: string
  tutor: string
  cupo: number
  matriculados: number
}

export function informeAulas(aulas: AulaInforme[]): Informe {
  const cupo = aulas.reduce((s, a) => s + a.cupo, 0)
  const ocupadas = aulas.reduce((s, a) => s + a.matriculados, 0)
  return {
    titulo: 'Ocupación de aulas',
    subtitulo: `${aulas.length} ${aulas.length === 1 ? 'aula' : 'aulas'} del año en curso`,
    archivo: `Ocupacion_aulas_${hoy()}`,
    datos: [
      { etiqueta: 'Aulas', valor: String(aulas.length) },
      { etiqueta: 'Plazas', valor: String(cupo) },
      { etiqueta: 'Matriculados', valor: String(ocupadas) },
      { etiqueta: 'Ocupación', valor: `${cupo ? Math.round((ocupadas / cupo) * 100) : 0}%` },
    ],
    tablas: [
      {
        titulo: 'Aulas',
        columnas: [
          { titulo: 'Aula', ancho: 2 },
          { titulo: 'Nivel', ancho: 1.2 },
          { titulo: 'Turno', ancho: 1 },
          { titulo: 'Tutor', ancho: 2 },
          { titulo: 'Cupo', tipo: 'numero', ancho: 0.8 },
          { titulo: 'Matriculados', tipo: 'numero', ancho: 1 },
          { titulo: 'Ocupación', tipo: 'porcentaje', ancho: 1 },
        ],
        filas: aulas.map(a => [
          a.nombre,
          a.nivel,
          a.turno,
          a.tutor,
          a.cupo,
          a.matriculados,
          a.cupo ? Math.round((a.matriculados / a.cupo) * 100) : 0,
        ]),
        total: ['Total', null, null, null, cupo, ocupadas, cupo ? Math.round((ocupadas / cupo) * 100) : 0],
      },
    ],
  }
}

// ── Reseñas ────────────────────────────────────────────────

type ResumenResena = {
  docente: string
  cursos: string[]
  resenas: number
  alumnos: number
  satisfaccion: number | null
  promedios: Record<string, number | null>
}

type ResenaInforme = {
  curso: string
  aula: string
  fecha: string
  promedio: number
  fortalezas: string | null
  mejoras: string | null
  comentario: string | null
}

const ASPECTOS: [string, string][] = [
  ['dominio', 'Dominio'],
  ['claridad', 'Claridad'],
  ['metodologia', 'Metodología'],
  ['trato', 'Trato'],
  ['organizacion', 'Organización'],
  ['evaluacion', 'Evaluación'],
  ['general', 'General'],
]

/** Satisfacción por docente y, en otra tabla por docente, sus comentarios anónimos. */
export function informeResenas(
  docentes: ResumenResena[],
  detalle: { docente: string; resenas: ResenaInforme[] }[]
): Informe {
  const total = docentes.reduce((s, d) => s + d.resenas, 0)
  const posibles = docentes.reduce((s, d) => s + d.alumnos, 0)
  const general =
    total > 0
      ? Math.round((docentes.reduce((s, d) => s + (d.satisfaccion ?? 0) * d.resenas, 0) / total) * 10) / 10
      : null
  return {
    titulo: 'Reseñas a los docentes',
    subtitulo: 'Encuesta de fin de año · respuestas anónimas',
    archivo: `Resenas_docentes_${hoy()}`,
    datos: [
      { etiqueta: 'Satisfacción general', valor: general === null ? '—' : `${general}%` },
      { etiqueta: 'Reseñas', valor: String(total) },
      { etiqueta: 'Participación', valor: posibles > 0 ? `${Math.round((total / posibles) * 100)}%` : '—' },
      { etiqueta: 'Docentes', valor: String(docentes.length) },
    ],
    tablas: [
      {
        titulo: 'Satisfacción por docente',
        descripcion: 'Promedios del 1 al 10 por aspecto; la satisfacción es el promedio de todo, en porcentaje.',
        columnas: [
          { titulo: 'Docente', ancho: 2.2 },
          { titulo: 'Cursos', ancho: 2.4 },
          { titulo: 'Reseñas', tipo: 'numero', ancho: 0.9 },
          { titulo: 'Satisfacción', tipo: 'porcentaje', ancho: 1 },
          ...ASPECTOS.map(([, titulo]) => ({ titulo, tipo: 'numero' as const, ancho: 0.9 })),
        ],
        filas: docentes.map(d => [
          d.docente,
          d.cursos.join(', '),
          d.resenas,
          d.satisfaccion,
          ...ASPECTOS.map(([clave]) => d.promedios[clave] ?? null),
        ]),
      },
      ...detalle.map(d => ({
        titulo: `Comentarios · ${d.docente}`,
        columnas: [
          { titulo: 'Curso', ancho: 1.4 },
          { titulo: 'Aula', ancho: 1.3 },
          { titulo: 'Fecha', ancho: 0.9 },
          { titulo: 'Promedio', tipo: 'numero' as const, ancho: 0.8 },
          { titulo: 'Lo que más valora', ancho: 2.4 },
          { titulo: 'Lo que podría mejorar', ancho: 2.4 },
          { titulo: 'Comentario', ancho: 2.4 },
        ],
        filas: d.resenas.map(r => [
          r.curso,
          r.aula,
          new Date(r.fecha).toLocaleDateString('es-PE'),
          r.promedio,
          r.fortalezas,
          r.mejoras,
          r.comentario,
        ]),
      })),
    ],
  }
}

// ── Un alumno: su reporte de pagos y su estado de cuenta ───

type AlumnoInforme = { nombre: string; email: string; aula: string; nivel?: string; matriculaId: string }

type CargoInforme = {
  concepto: string
  periodoMes: string | null
  montoNeto: number
  pagado: number
  saldo: number
  venceEn: string
  estado: string
}

type PagoInforme = { monto: number; pagadoEn: string; referencia: string | null; medio: string; concepto: string }

const ESTADO_CARGO: Record<string, string> = {
  pendiente: 'Pendiente',
  parcial: 'Parcial',
  pagado: 'Pagado',
  vencido: 'Vencido',
  anulado: 'Anulado',
}

const diaCorto = (iso: string) =>
  new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).toLocaleDateString('es-PE', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })

function tablaCargos(cargos: CargoInforme[], titulo: string, descripcion: string): TablaInforme {
  return {
    titulo,
    descripcion,
    columnas: [
      { titulo: 'Concepto', ancho: 2.2 },
      { titulo: 'Periodo', ancho: 1.2 },
      { titulo: 'Vence', ancho: 1.2 },
      { titulo: 'Monto', tipo: 'moneda', ancho: 1.1 },
      { titulo: 'Pagado', tipo: 'moneda', ancho: 1.1 },
      { titulo: 'Saldo', tipo: 'moneda', ancho: 1.1 },
      { titulo: 'Estado', tipo: 'estado', ancho: 1 },
    ],
    filas: cargos.map(c => [
      c.concepto,
      c.periodoMes ? mesLargo(c.periodoMes.slice(0, 7)) : '—',
      diaCorto(c.venceEn),
      c.montoNeto,
      c.pagado,
      c.saldo,
      ESTADO_CARGO[c.estado] ?? c.estado,
    ]),
    total: [
      'Total',
      null,
      null,
      cargos.reduce((s, c) => s + c.montoNeto, 0),
      cargos.reduce((s, c) => s + c.pagado, 0),
      cargos.reduce((s, c) => s + c.saldo, 0),
      null,
    ],
  }
}

/** Todo lo que el alumno pagó y lo que tiene cargado este año. */
export function informeReporteAlumno(
  alumno: AlumnoInforme,
  cuenta: { deudaTotal: number; cargos: CargoInforme[] },
  pagos: PagoInforme[]
): Informe {
  const vigentes = cuenta.cargos.filter(c => c.estado !== 'anulado')
  const pagado = pagos.reduce((s, p) => s + p.monto, 0)
  return {
    titulo: 'Reporte de pagos',
    subtitulo: `${alumno.nombre} · ${alumno.aula}`,
    archivo: `Reporte_pagos_${alumno.nombre}_${hoy()}`,
    datos: [
      { etiqueta: 'Alumno', valor: alumno.nombre },
      { etiqueta: 'Aula', valor: alumno.aula },
      { etiqueta: 'Total pagado', valor: soles(pagado) },
      { etiqueta: 'Deuda', valor: soles(cuenta.deudaTotal) },
      {
        etiqueta: 'Cuotas pagadas',
        valor: `${vigentes.filter(c => c.estado === 'pagado').length} de ${vigentes.length}`,
      },
    ],
    tablas: [
      {
        titulo: 'Pagos recibidos',
        descripcion: 'Cada pago registrado, del más reciente al más antiguo.',
        columnas: [
          { titulo: 'Fecha', ancho: 1.1 },
          { titulo: 'Concepto', ancho: 2.4 },
          { titulo: 'Medio', ancho: 1.2 },
          { titulo: 'Comprobante', ancho: 1.3 },
          { titulo: 'Monto', tipo: 'moneda', ancho: 1.1 },
        ],
        filas: [...pagos]
          .sort((a, b) => b.pagadoEn.localeCompare(a.pagadoEn))
          .map(p => [diaCorto(p.pagadoEn), p.concepto, p.medio, p.referencia, p.monto]),
        total: ['Total', null, null, null, pagado],
      },
      tablaCargos(vigentes, 'Cuotas y cargos del año', 'El cronograma del alumno con lo pagado y lo que falta.'),
    ],
  }
}

/** Lo que el alumno debe hoy, cargo por cargo. */
export function informeEstadoCuenta(alumno: AlumnoInforme, cuenta: { deudaTotal: number; cargos: CargoInforme[] }): Informe {
  const conSaldo = cuenta.cargos.filter(c => c.estado !== 'anulado' && c.saldo > 0)
  const vencido = conSaldo.filter(c => c.estado === 'vencido').reduce((s, c) => s + c.saldo, 0)
  return {
    titulo: 'Estado de cuenta',
    subtitulo: `${alumno.nombre} · ${alumno.aula}`,
    archivo: `Estado_de_cuenta_${alumno.nombre}_${hoy()}`,
    datos: [
      { etiqueta: 'Alumno', valor: alumno.nombre },
      { etiqueta: 'Aula', valor: alumno.aula },
      { etiqueta: 'Deuda total', valor: soles(cuenta.deudaTotal) },
      { etiqueta: 'Vencido', valor: soles(vencido) },
    ],
    tablas: [
      tablaCargos(
        conSaldo,
        'Cargos pendientes',
        conSaldo.length > 0 ? 'Lo que falta pagar, con su vencimiento.' : 'El alumno está al día: no tiene cargos pendientes.'
      ),
    ],
  }
}
