import { useMemo } from 'react'
import { useCatalogoTesoreria, usePanelTesoreria } from '../../datos'
import { cantidad, soles, type EstadoPago, type Seccion } from '../../data/pensiones'

/* ────────────────────────────────────────────────────────────
   Las ocho listas del panel de tesorería, armadas con lo que
   sirve el backend. Vive aparte del panel porque la usan dos:
   el panel, que las pinta, y la exportación de la página, que
   las vuelca en Excel o en PDF con las mismas columnas.
   ──────────────────────────────────────────────────────────── */

const MES3 = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Set', 'Oct', 'Nov', 'Dic']

/** «2026-09-06» o su instante → «6 set». */
function fechaCorta(iso: string) {
  const f = new Date(iso)
  return `${f.getDate()} ${MES3[f.getMonth()]?.toLowerCase() ?? ''}`
}

/** «2026-03» → «Mar 2026»; es como se rotula el periodo del historial. */
function periodo(mes: string) {
  const [anio, numero] = mes.split('-')
  return `${MES3[Number(numero) - 1] ?? mes} ${anio}`
}

/** Vigencia de una beca, en los términos de la tabla. */
function vigencia(desde: string, hasta: string | null) {
  const corta = (f: string) => {
    const [anio, mes] = f.split('-')
    return `${MES3[Number(mes) - 1]?.toLowerCase() ?? ''} ${anio}`
  }
  return hasta ? `${corta(desde)} – ${corta(hasta)}` : `desde ${corta(desde)}`
}

/** El estado del cargo, con el nombre que usa la píldora. */
const ESTADO_CARGO: Record<string, EstadoPago> = {
  pendiente: 'Pendiente',
  parcial: 'Parcial',
  vencido: 'Vencido',
  pagado: 'Pagado',
  anulado: 'Anulado',
}

function rotuloPeriodicidad(periodicidad: string): string {
  return periodicidad === 'mensual'
    ? 'Mensual'
    : periodicidad === 'anual'
      ? 'Anual'
      : 'Único'
}

export function useSeccionesTesoreria() {
  const panel = usePanelTesoreria()
  const catalogo = useCatalogoTesoreria()

  const secciones: Seccion[] = useMemo(() => {
    const mejorMes = Math.max(1, ...panel.recaudacion.map(p => p.recaudado))

    return [
      {
        id: 'recientes',
        label: 'Pagos Recientes',
        titulo: 'Pagos Recientes',
        descripcion: 'Últimos pagos registrados en caja y por los canales digitales.',
        columnas: [
          { key: 'n', label: 'N', tipo: 'indice', ancho: '5%' },
          { key: 'alumno', label: 'Alumno', tipo: 'principal', ancho: '22%' },
          { key: 'aula', label: 'Aula', tipo: 'texto', ancho: '10%' },
          { key: 'concepto', label: 'Concepto', tipo: 'enlace', ancho: '16%' },
          { key: 'medio', label: 'Medio', tipo: 'texto', ancho: '11%' },
          { key: 'fecha', label: 'Fecha', tipo: 'texto', ancho: '10%' },
          { key: 'monto', label: 'Monto', tipo: 'monto', ancho: '10%' },
          { key: 'estado', label: 'Estado', tipo: 'estado', ancho: '11%' },
          /* Anular un cobro mal registrado; el resto de la fila abre el reporte. */
          { key: 'acciones', label: '', tipo: 'acciones', ancho: '5%' },
        ],
        filas: panel.recientes.map((p, i) => ({
          filaId: p.id,
          n: i + 1,
          alumnoId: p.alumnoId,
          alumno: p.alumno,
          aula: p.aula,
          concepto: p.concepto,
          medio: p.medio,
          fecha: fechaCorta(p.pagadoEn),
          monto: soles(p.monto),
          estado: p.estado,
          acciones: `pago de ${p.alumno}`,
          comprobante: p.comprobante ?? '',
        })),
      },
      {
        id: 'historial',
        label: 'Historial de Pagos',
        titulo: 'Historial de Pagos',
        descripcion: 'Recaudación mes a mes del ciclo, comparada contra el mejor mes.',
        columnas: [
          { key: 'n', label: 'N', tipo: 'indice', ancho: '5%' },
          { key: 'periodo', label: 'Periodo', tipo: 'principal', ancho: '20%' },
          { key: 'porCobrar', label: 'Por cobrar', tipo: 'texto', ancho: '18%' },
          { key: 'recaudado', label: 'Recaudado', tipo: 'monto', ancho: '20%' },
          { key: 'avance', label: 'Avance', tipo: 'barra', ancho: '35%' },
        ],
        /* Del más reciente al más antiguo: es el orden en que se lee un
           historial, y el servidor lo devuelve cronológico. */
        filas: [...panel.recaudacion].reverse().map((p, i) => ({
          filaId: p.mes,
          n: i + 1,
          periodo: periodo(p.mes),
          porCobrar: soles(p.pendiente),
          recaudado: soles(p.recaudado),
          avance: Math.round((p.recaudado / mejorMes) * 100),
        })),
      },
      {
        id: 'pendientes',
        label: 'Pensiones Pendientes',
        titulo: 'Pensiones Pendientes',
        descripcion: 'Cuotas emitidas que siguen sin cancelarse dentro del plazo.',
        columnas: [
          { key: 'n', label: 'N', tipo: 'indice', ancho: '5%' },
          { key: 'alumno', label: 'Alumno', tipo: 'principal', ancho: '27%' },
          { key: 'aula', label: 'Aula', tipo: 'texto', ancho: '13%' },
          { key: 'concepto', label: 'Concepto', tipo: 'enlace', ancho: '19%' },
          { key: 'vence', label: 'Vence', tipo: 'texto', ancho: '12%' },
          { key: 'saldo', label: 'Saldo', tipo: 'monto', ancho: '12%' },
          { key: 'estado', label: 'Estado', tipo: 'estado', ancho: '12%' },
        ],
        filas: panel.pendientes.map((c, i) => ({
          filaId: c.id,
          n: i + 1,
          alumnoId: c.alumnoId,
          alumno: c.alumno,
          aula: c.aula,
          concepto: c.concepto,
          vence: fechaCorta(c.venceEn),
          saldo: soles(c.saldo),
          estado: ESTADO_CARGO[c.estado] ?? 'Pendiente',
        })),
      },
      {
        id: 'vencidos',
        label: 'Pagos Vencidos',
        titulo: 'Pagos Vencidos',
        descripcion: 'Deuda con el plazo cumplido, ordenada por lo más atrasado.',
        columnas: [
          { key: 'n', label: 'N', tipo: 'indice', ancho: '5%' },
          { key: 'alumno', label: 'Alumno', tipo: 'principal', ancho: '26%' },
          { key: 'aula', label: 'Aula', tipo: 'texto', ancho: '13%' },
          { key: 'concepto', label: 'Concepto', tipo: 'enlace', ancho: '18%' },
          { key: 'vencio', label: 'Venció', tipo: 'texto', ancho: '11%' },
          { key: 'dias', label: 'Días', tipo: 'numero', ancho: '9%' },
          { key: 'saldo', label: 'Saldo', tipo: 'monto', ancho: '13%' },
          { key: 'estado', label: 'Estado', tipo: 'estado', ancho: '12%' },
        ],
        filas: panel.vencidos.map((c, i) => ({
          filaId: c.id,
          n: i + 1,
          alumnoId: c.alumnoId,
          alumno: c.alumno,
          aula: c.aula,
          concepto: c.concepto,
          vencio: fechaCorta(c.venceEn),
          dias: c.diasVencido,
          saldo: soles(c.saldo),
          estado: ESTADO_CARGO[c.estado] ?? 'Vencido',
        })),
      },
      {
        id: 'comprobantes',
        label: 'Comprobantes',
        titulo: 'Comprobantes Emitidos',
        descripcion: 'Boletas y facturas emitidas al cobrar, con su numeración.',
        columnas: [
          { key: 'n', label: 'N', tipo: 'indice', ancho: '5%' },
          { key: 'comprobante', label: 'Comprobante', tipo: 'enlace', ancho: '18%' },
          { key: 'tipo', label: 'Tipo', tipo: 'texto', ancho: '11%' },
          { key: 'alumno', label: 'Alumno', tipo: 'principal', ancho: '28%' },
          { key: 'fecha', label: 'Fecha', tipo: 'texto', ancho: '12%' },
          { key: 'monto', label: 'Monto', tipo: 'monto', ancho: '13%' },
          { key: 'estado', label: 'Estado', tipo: 'estado', ancho: '13%' },
        ],
        filas: panel.comprobantes.map((c, i) => ({
          filaId: c.id,
          n: i + 1,
          alumnoId: c.alumnoId,
          comprobante: c.codigo,
          tipo: c.tipo === 'factura' ? 'Factura' : 'Boleta',
          alumno: c.alumno,
          fecha: fechaCorta(c.emitidoEn),
          monto: soles(c.monto),
          /* El comprobante sigue emitido aunque el pago se anule: lo que se
             anula es el cobro, y el documento queda con su número. */
          estado: c.anulado ? 'Anulado' : 'Pagado',
        })),
      },
      {
        id: 'conceptos',
        label: 'Conceptos de Pago',
        titulo: 'Conceptos de Pago',
        descripcion: 'Monto vigente de cada concepto y lo recaudado durante el ciclo.',
        columnas: [
          { key: 'n', label: 'N', tipo: 'indice', ancho: '5%' },
          { key: 'concepto', label: 'Concepto', tipo: 'principal', ancho: '22%' },
          { key: 'periodicidad', label: 'Periodo', tipo: 'texto', ancho: '11%' },
          { key: 'montoVigente', label: 'Monto vigente', tipo: 'monto', ancho: '16%' },
          { key: 'alumnos', label: 'Alumnos', tipo: 'numero', ancho: '10%' },
          { key: 'recaudado', label: 'Recaudado', tipo: 'monto', ancho: '15%' },
          { key: 'editar', label: '', tipo: 'enlace', ancho: '9%' },
          { key: 'participacion', label: 'Participación', tipo: 'barra', ancho: '12%' },
        ],
        filas: (() => {
          const total = panel.conceptos.reduce((suma, c) => suma + c.recaudado, 0)
          const aportes = new Map(panel.conceptos.map(c => [c.id, c]))
          return catalogo.conceptos.map((concepto, i) => {
            const aporte = aportes.get(concepto.id)
            return {
            filaId: concepto.id,
            n: i + 1,
            conceptoId: concepto.id,
            concepto: concepto.nombre,
            periodicidad: rotuloPeriodicidad(concepto.periodicidad),
            montoVigente: soles(concepto.montoBase),
            alumnos: cantidad(aporte ? aporte.cuantos : 0),
            recaudado: soles(aporte?.recaudado ?? 0),
            editar: 'Editar',
            /* Sin recaudación todavía, la barra va a cero en vez de dividir
               por cero y escribir «NaN %». */
            participacion: total > 0 ? Math.round(((aporte?.recaudado ?? 0) / total) * 1000) / 10 : 0,
          }
          })
        })(),
        accion: { label: 'Nuevo concepto', formulario: 'concepto' },
      },
      {
        id: 'becas',
        label: 'Becas y Descuentos',
        titulo: 'Becas y Descuentos',
        descripcion: 'Alumnos con exoneración vigente y el monto que deja de cobrarse.',
        columnas: [
          { key: 'n', label: 'N', tipo: 'indice', ancho: '5%' },
          { key: 'alumno', label: 'Alumno', tipo: 'principal', ancho: '24%' },
          { key: 'aula', label: 'Aula', tipo: 'texto', ancho: '11%' },
          { key: 'tipo', label: 'Tipo', tipo: 'enlace', ancho: '18%' },
          { key: 'descuento', label: 'Descuento', tipo: 'numero', ancho: '10%' },
          { key: 'vigencia', label: 'Vigencia', tipo: 'texto', ancho: '15%' },
          { key: 'exonerado', label: 'Exonerado', tipo: 'monto', ancho: '12%' },
          /* Editar o quitar la beca: el resto de la fila abre el reporte. */
          { key: 'acciones', label: '', tipo: 'acciones', ancho: '5%' },
        ],
        filas: panel.becas.map((b, i) => ({
          filaId: b.id,
          n: i + 1,
          alumnoId: b.alumnoId,
          alumno: b.alumno,
          aula: b.aula,
          tipo: b.beca,
          descuento: `${b.descuentoPct}%`,
          vigencia: vigencia(b.desde, b.hasta),
          exonerado: soles(b.exonerado),
          acciones: `la beca de ${b.alumno}`,
        })),
        accion: { label: 'Asignar beca', formulario: 'beca' },
      },
      {
        id: 'medios',
        label: 'Medios de Pago',
        titulo: 'Medios de Pago',
        descripcion: 'Por dónde entra el dinero y qué peso tiene cada canal.',
        columnas: [
          { key: 'n', label: 'N', tipo: 'indice', ancho: '5%' },
          { key: 'medio', label: 'Medio', tipo: 'principal', ancho: '24%' },
          { key: 'operaciones', label: 'Operaciones', tipo: 'numero', ancho: '14%' },
          { key: 'monto', label: 'Monto', tipo: 'monto', ancho: '17%' },
          { key: 'participacion', label: 'Participación', tipo: 'barra', ancho: '33%' },
          { key: 'quitar', label: '', tipo: 'quitar', ancho: '7%' },
        ],
        filas: (() => {
          const total = panel.medios.reduce((suma, m) => suma + m.recaudado, 0)
          return panel.medios.map((m, i) => ({
            filaId: m.id,
            n: i + 1,
            medio: m.nombre,
            operaciones: cantidad(m.cuantos),
            monto: soles(m.recaudado),
            participacion: total > 0 ? Math.round((m.recaudado / total) * 1000) / 10 : 0,
            /* El de la pasarela no se retira desde aquí: se apaga en Configuración. */
            quitar: m.codigo === 'izipay' ? '' : m.nombre,
          }))
        })(),
        accion: { label: 'Nuevo medio', formulario: 'medio' },
      },
    ]
  }, [panel.recientes, panel.pendientes, panel.vencidos, panel.comprobantes, panel.conceptos, panel.medios, panel.becas, panel.recaudacion, catalogo.conceptos])

  return { secciones, panel, catalogo }
}
