import { Document, Font, Image, Page, StyleSheet, Text, View } from '@react-pdf/renderer'
import {
  colorEstado,
  fechaEmision,
  type ColumnaInforme,
  type Contexto,
  type Informe,
  type TablaInforme,
  type Valor,
} from './modelo'

/* ────────────────────────────────────────────────────────────
   Informe → PDF.

   La misma cabecera en todos los informes del panel: el logo de
   Kooaly, el título y de quién es, el colegio y la fecha, sobre
   la franja con el degradado de la marca. Debajo, los datos
   sueltos en tarjetas, el gráfico si lo hay y cada tabla con su
   fila de títulos en el azul del panel.

   Helvetica, como la boleta: viene en cualquier lector, no hay
   que incrustar fuentes y cubre tildes, eñes y «S/».

   Lo carga `pdf.tsx`, que a su vez se pide con `import()`:
   react-pdf solo se descarga cuando alguien exporta un informe.
   ──────────────────────────────────────────────────────────── */

Font.registerHyphenationCallback(palabra => [palabra])

const AZUL = '#185ADC'
const TINTA = '#0B335C'
const TEXTO = '#1F2937'
const GRIS = '#5B6675'
const BORDE = '#D9DEE7'
const CEBRA = '#F4F7FC'
const DEGRADADO = ['#025084', '#0079B5', '#00B8B0', '#31C978', '#6BD83D']

const e = StyleSheet.create({
  pagina: {
    paddingTop: 32,
    paddingBottom: 46,
    paddingHorizontal: 34,
    fontFamily: 'Helvetica',
    fontSize: 9,
    color: TEXTO,
  },
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  logo: { width: 38, height: 38 },
  marca: { fontFamily: 'Helvetica-Bold', fontSize: 8, color: GRIS, letterSpacing: 1 },
  titulo: { fontFamily: 'Helvetica-Bold', fontSize: 17, color: TINTA, marginTop: 2 },
  subtitulo: { fontSize: 10, color: GRIS, marginTop: 3 },
  emision: { fontSize: 8, color: GRIS, textAlign: 'right' },
  franja: { flexDirection: 'row', height: 3, marginTop: 12, marginBottom: 16, borderRadius: 2 },
  datos: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  dato: {
    flexGrow: 1,
    flexBasis: 110,
    borderWidth: 1,
    borderColor: BORDE,
    borderRadius: 6,
    paddingVertical: 7,
    paddingHorizontal: 9,
  },
  datoRotulo: { fontSize: 7.5, color: GRIS, textTransform: 'uppercase', letterSpacing: 0.4 },
  datoValor: { fontFamily: 'Helvetica-Bold', fontSize: 11, color: TINTA, marginTop: 3 },
  seccion: { marginBottom: 16 },
  seccionTitulo: { fontFamily: 'Helvetica-Bold', fontSize: 11, color: TINTA, marginBottom: 3 },
  seccionDescripcion: { fontSize: 8, color: GRIS, marginBottom: 6 },
  /* Con alto fijo: a lo ancho de una hoja apaisada el gráfico no entraba bajo
     las tarjetas y dejaba media página en blanco. */
  imagen: { width: '100%', height: 250, objectFit: 'contain', marginBottom: 16 },
  filaTitulos: { flexDirection: 'row', backgroundColor: AZUL, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  titulo_: { fontFamily: 'Helvetica-Bold', fontSize: 8, color: '#FFFFFF', paddingVertical: 5, paddingHorizontal: 5 },
  fila: { flexDirection: 'row', borderBottomWidth: 0.6, borderBottomColor: BORDE },
  celda: { fontSize: 8, paddingVertical: 4.5, paddingHorizontal: 5 },
  filaTotal: { flexDirection: 'row', borderTopWidth: 1.2, borderTopColor: AZUL },
  vacio: { fontSize: 8, color: GRIS, paddingVertical: 8, textAlign: 'center' },
  pie: {
    position: 'absolute',
    bottom: 20,
    left: 34,
    right: 34,
    flexDirection: 'row',
    justifyContent: 'space-between',
    fontSize: 7.5,
    color: GRIS,
    borderTopWidth: 0.6,
    borderTopColor: BORDE,
    paddingTop: 6,
  },
})

const aDerecha = (columna: ColumnaInforme) => ['moneda', 'numero', 'porcentaje'].includes(columna.tipo ?? '')

function texto(valor: Valor, columna: ColumnaInforme): string {
  if (valor === null || valor === undefined || valor === '') return '—'
  if (typeof valor === 'number') {
    if (columna.tipo === 'moneda') {
      return `S/ ${valor.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    }
    if (columna.tipo === 'porcentaje') return `${Math.round(valor)}%`
    return valor.toLocaleString('es-PE')
  }
  return valor
}

function Tabla({ tabla }: { tabla: TablaInforme }) {
  const pesos = tabla.columnas.map(c => c.ancho ?? 1)
  const suma = pesos.reduce((s, p) => s + p, 0) || 1
  const ancho = (i: number) => `${((pesos[i] ?? 1) / suma) * 100}%`

  return (
    <View style={e.seccion}>
      {/* El título y la fila de títulos van juntos y con al menos un par de
          filas debajo: nunca quedan solos al pie de una hoja. */}
      <View wrap={false} minPresenceAhead={48}>
        <Text style={e.seccionTitulo}>{tabla.titulo}</Text>
        {tabla.descripcion && <Text style={e.seccionDescripcion}>{tabla.descripcion}</Text>}

        <View style={e.filaTitulos}>
          {tabla.columnas.map((columna, i) => (
            <Text
              key={i}
              style={[e.titulo_, { width: ancho(i), textAlign: aDerecha(columna) ? 'right' : 'left' }]}
            >
              {columna.titulo}
            </Text>
          ))}
        </View>
      </View>

      {tabla.filas.map((fila, f) => (
        <View key={f} style={[e.fila, f % 2 === 1 ? { backgroundColor: CEBRA } : {}]} wrap={false}>
          {tabla.columnas.map((columna, i) => {
            const color = columna.tipo === 'estado' ? colorEstado(fila[i] ?? null) : null
            return (
              <Text
                key={i}
                style={[
                  e.celda,
                  { width: ancho(i), textAlign: aDerecha(columna) ? 'right' : 'left' },
                  color ? { color: `#${color}`, fontFamily: 'Helvetica-Bold' } : {},
                ]}
              >
                {texto(fila[i] ?? null, columna)}
              </Text>
            )
          })}
        </View>
      ))}

      {tabla.filas.length === 0 && <Text style={e.vacio}>Sin registros</Text>}

      {tabla.total && (
        <View style={e.filaTotal} wrap={false}>
          {tabla.columnas.map((columna, i) => (
            <Text
              key={i}
              style={[
                e.celda,
                {
                  width: ancho(i),
                  textAlign: aDerecha(columna) ? 'right' : 'left',
                  fontFamily: 'Helvetica-Bold',
                  color: TINTA,
                },
              ]}
            >
              {tabla.total?.[i] === null || tabla.total?.[i] === undefined ? '' : texto(tabla.total[i] ?? null, columna)}
            </Text>
          ))}
        </View>
      )}
    </View>
  )
}

export default function DocumentoInforme({ informe, contexto }: { informe: Informe; contexto: Contexto }) {
  /* Una tabla ancha no entra de pie: con más de seis columnas va apaisado. */
  const horizontal = informe.tablas.some(t => t.columnas.length > 6)
  const emitido = fechaEmision(contexto.generado)

  return (
    <Document title={informe.titulo} author={contexto.institucion} creator="Kooaly" producer="Kooaly">
      <Page size="A4" orientation={horizontal ? 'landscape' : 'portrait'} style={e.pagina}>
        <View style={e.cabecera}>
          {contexto.logo && <Image src={contexto.logo} style={e.logo} />}
          <View style={{ flexGrow: 1, flexShrink: 1 }}>
            <Text style={e.marca}>{contexto.institucion.toUpperCase()}</Text>
            <Text style={e.titulo}>{informe.titulo}</Text>
            {informe.subtitulo && <Text style={e.subtitulo}>{informe.subtitulo}</Text>}
          </View>
          <View>
            <Text style={e.emision}>Emitido el</Text>
            <Text style={[e.emision, { color: TINTA, fontFamily: 'Helvetica-Bold' }]}>{emitido}</Text>
          </View>
        </View>

        <View style={e.franja}>
          {DEGRADADO.map(color => (
            <View key={color} style={{ flexGrow: 1, backgroundColor: color }} />
          ))}
        </View>

        {!!informe.datos?.length && (
          <View style={e.datos}>
            {informe.datos.map(dato => (
              <View key={dato.etiqueta} style={e.dato} wrap={false}>
                <Text style={e.datoRotulo}>{dato.etiqueta}</Text>
                <Text style={e.datoValor}>{dato.valor}</Text>
              </View>
            ))}
          </View>
        )}

        {informe.imagen && (
          <View wrap={false}>
            {informe.imagen.titulo && <Text style={e.seccionTitulo}>{informe.imagen.titulo}</Text>}
            <Image src={informe.imagen.src} style={e.imagen} />
          </View>
        )}

        {informe.tablas.map((tabla, i) => (
          <Tabla key={i} tabla={tabla} />
        ))}

        <View style={e.pie} fixed>
          <Text>
            {contexto.institucion} · {informe.titulo} · Generado con Kooaly
          </Text>
          <Text render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
        </View>
      </Page>
    </Document>
  )
}
