import { SERIES, type SerieId } from '../../data/pensiones'
import { dibujarGrafico } from './grafico'
import { logoKooaly } from './useExportar'

/* Los colores de las series, los mismos del gráfico y las tarjetas de Pagos
   en tema claro: el archivo sale siempre sobre fondo blanco. */
const COLOR: Record<SerieId, string> = {
  recaudado: '#2D6EF0',
  pendiente: '#C98A0C',
  vencido: '#D6336C',
}

export type PuntoGrafico = {
  etiqueta: string
  recaudado: number
  pendiente: number
  vencido: number
}

/** El gráfico de recaudación de Pagos, como PNG, con las series pedidas. */
export async function graficoRecaudacion(
  puntos: PuntoGrafico[],
  institucion: string,
  activas: SerieId[] = SERIES.map(s => s.id)
) {
  return dibujarGrafico({
    titulo: 'Recaudación del año',
    subtitulo: `${institucion} · mes a mes`,
    etiquetas: puntos.map(p => p.etiqueta),
    series: SERIES.filter(s => activas.includes(s.id)).map(s => ({
      nombre: s.label,
      color: COLOR[s.id],
      valores: puntos.map(p => p[s.id]),
    })),
    logo: await logoKooaly(),
  })
}
