import { Document, Font, Image, Page, StyleSheet, Text, View } from '@react-pdf/renderer'
import type { ReactNode } from 'react'
import {
  ANCHO_NOTAS,
  MEDIDA,
  abreviaturaDe,
  anchoCeldaPie,
  anchoPeriodo,
  ANCHO_PERIODOS,
  letraRomanos,
  romanosDe,
  ANCHO_HOJA,
  celdaConteo,
  letraQueEntra,
  nombreCompleto,
  renglones,
  type AreaBoleta,
  type DatosBoleta,
  type Holgura,
  type Logro,
} from './modelo'

/* ────────────────────────────────────────────────────────────
   La boleta en PDF: lo que se descarga.

   Se genera en el navegador con @react-pdf/renderer, así que el
   servidor no hace nada: ni renderiza, ni guarda archivos, ni
   gasta CPU por cada boleta que alguien baja. Este módulo solo
   se carga cuando se pulsa «Descargar» —ver `descargar.ts`—, y
   por eso no engorda la carga del panel.

   La estructura es la de `BoletaHtml`, caja por caja, con las
   mismas medidas de `MEDIDA`. Lo que esta versión agrega es lo
   que HTML no sabe hacer: cortar la hoja donde se acaba el A4 y
   repetir arriba el nombre del alumno y el número de página.
   ──────────────────────────────────────────────────────────── */

/* Sin esto react-pdf parte las palabras largas con guion —«COMPETEN-CIAS»—,
   y el modelo del colegio nunca corta una palabra. */
Font.registerHyphenationCallback(palabra => [palabra])

const { columna: COL, letra: LETRA, trazo: TRAZO } = MEDIDA

/*
 * Las tres familias estándar de PDF: vienen en cualquier lector y no hay que
 * incrustar ningún archivo de fuente. Son las mismas del modelo —Helvetica y
 * Times— y cubren las tildes, la eñe y el «°».
 */
const SANS = 'Helvetica'
const SANS_NEGRITA = 'Helvetica-Bold'
const SERIF_NEGRITA = 'Times-Bold'
const SERIF = 'Times-Roman'

/**
 * La primera hoja arranca la cabecera cerca del borde; las siguientes
 * necesitan aire arriba para el encabezado corrido. El margen de la página es
 * el de las siguientes, y la cabecera de la primera se sube a su altura con
 * un margen negativo.
 */
const MARGEN_ARRIBA = 50

const e = StyleSheet.create({
  pagina: {
    paddingTop: MARGEN_ARRIBA,
    paddingBottom: MEDIDA.margen.abajo,
    paddingHorizontal: MEDIDA.margen.x,
    fontFamily: SANS,
    fontSize: LETRA.texto,
    color: '#000',
  },
  fila: { flexDirection: 'row' },
  columna: { flexDirection: 'column' },
  marco: {
    borderLeftWidth: TRAZO,
    borderTopWidth: TRAZO,
    borderColor: '#000',
  },
})

/** Una celda: borde derecho e inferior, como en la versión HTML. */
function Celda({
  ancho,
  alto,
  gris,
  negrita,
  izquierda,
  letra = LETRA.texto,
  flex,
  holgura,
  children,
}: {
  ancho?: number
  alto?: number
  gris?: boolean
  negrita?: boolean
  izquierda?: boolean
  letra?: number
  flex?: boolean
  /** Margen interno a cada lado; decide dónde se parte el texto. */
  holgura?: Holgura
  children?: ReactNode
}) {
  const h = holgura ?? (izquierda ? MEDIDA.holgura.texto : MEDIDA.holgura.centrado)
  return (
    <View
      style={{
          width: ancho,
          flexGrow: flex ? 1 : 0,
          flexShrink: 0,
          minHeight: alto,
          justifyContent: 'center',
          alignItems: izquierda ? 'flex-start' : 'center',
          paddingLeft: h.izq,
          paddingRight: h.der,
          borderRightWidth: TRAZO,
          borderBottomWidth: TRAZO,
          borderColor: '#000',
          backgroundColor: gris ? MEDIDA.gris : undefined,
      }}
    >
      <Text
        style={{
          fontFamily: negrita ? SANS_NEGRITA : SANS,
          fontSize: letra,
          /* react-pdf lee un número como múltiplo del cuerpo de letra. */
          lineHeight: MEDIDA.interlinea / letra,
          /* Como en la versión HTML: el renglón absorbe el borde de abajo. */
          marginBottom: -TRAZO,
          textAlign: izquierda ? 'left' : 'center',
        }}
      >
        {children}
      </Text>
    </View>
  )
}

function notaVisible(nota: Logro, indice: number, bimestre: number): string {
  return indice < bimestre ? (nota ?? '') : ''
}

/* ── Página 1 ──────────────────────────────────────────────── */

function Cabecera({ datos }: { datos: DatosBoleta }) {
  return (
    <View
      style={{
        position: 'relative',
        height: 78,
        marginTop: MEDIDA.margen.arriba - MARGEN_ARRIBA,
        alignItems: 'center',
      }}
    >
      {datos.institucion.escudo && (
        <Image
          src={datos.institucion.escudo}
          style={{
            position: 'absolute',
            left: 5.7,
            top: 6.4,
            width: MEDIDA.escudo.ancho,
            height: MEDIDA.escudo.alto,
            objectFit: 'contain',
          }}
        />
      )}
      <Text style={{ fontSize: LETRA.texto, marginTop: 4 }}>{datos.institucion.tipo}</Text>
      <Text style={{ fontFamily: SERIF_NEGRITA, fontSize: LETRA.titulo, marginTop: 1 }}>
        {datos.institucion.nombre}
      </Text>
      <Text style={{ fontFamily: SANS_NEGRITA, fontSize: LETRA.subtitulo, marginTop: 4 }}>
        INFORME DE PROGRESO DEL ESTUDIANTE - {datos.anio}
      </Text>
      <Text style={{ fontFamily: SANS_NEGRITA, fontSize: LETRA.rotulo, marginTop: 2 }}>
        NIVEL {datos.nivel.toLocaleUpperCase('es-PE')}
      </Text>
      <Text style={{ fontFamily: SANS_NEGRITA, fontSize: LETRA.rotulo, marginTop: 1 }}>
        {datos.bimestre}° {datos.periodos.singular.toLocaleUpperCase('es-PE')}
      </Text>
    </View>
  )
}

function DatosAlumno({ datos }: { datos: DatosBoleta }) {
  const { capsula } = MEDIDA
  const campos = [
    { rotulo: 'Código', valor: datos.alumno.codigo, ...capsula.codigo },
    { rotulo: 'Apellidos y Nombres', valor: nombreCompleto(datos.alumno), ...capsula.nombre },
    { rotulo: 'Salón', valor: datos.alumno.salon, ...capsula.salon },
    { rotulo: 'N°Ord', valor: datos.alumno.orden?.toString() ?? '', ...capsula.orden },
  ]

  return (
    <View style={{ position: 'relative', height: 33 }}>
      {campos.map(c => (
        <View
          key={c.rotulo}
          style={{ position: 'absolute', left: c.x - MEDIDA.margen.x, width: c.ancho, top: 0 }}
        >
          <Text style={{ fontSize: LETRA.texto, textAlign: 'center', marginBottom: 3 }}>
            {c.rotulo}
          </Text>
          <View
            style={{
              height: capsula.alto,
              borderWidth: TRAZO,
              borderColor: '#000',
              borderRadius: capsula.alto / 2,
              justifyContent: 'center',
              paddingHorizontal: MEDIDA.holgura.capsula,
            }}
          >
            <Text
              style={{
                fontFamily: SANS_NEGRITA,
                fontSize: letraQueEntra(c.valor, c.ancho, LETRA.texto),
                textAlign: 'center',
              }}
              /* Un nombre largo se corta en vez de romper la cápsula. */
              wrap={false}
            >
              {c.valor}
            </Text>
          </View>
        </View>
      ))}
    </View>
  )
}

function Encabezado({ datos }: { datos: DatosBoleta }) {
  const h = MEDIDA.filaCabecera
  const n = datos.periodos.cantidad
  return (
    <View style={e.fila}>
      <Celda ancho={COL.area} alto={h * 2} gris negrita>
        ÁREAS
      </Celda>
      <Celda ancho={COL.asignatura} alto={h * 2} gris negrita>
        ASIGNATURAS
      </Celda>
      <Celda ancho={COL.competencia} alto={h * 2} gris negrita>
        COMPETENCIAS
      </Celda>
      <View style={{ width: ANCHO_PERIODOS }}>
        <Celda ancho={ANCHO_PERIODOS} alto={h} gris negrita>
          {datos.periodos.plural.toLocaleUpperCase('es-PE')}
        </Celda>
        <View style={e.fila}>
          {romanosDe(n).map(r => (
            <Celda key={r} ancho={anchoPeriodo(n)} alto={h} gris negrita letra={letraRomanos(n)}>
              {r}
            </Celda>
          ))}
        </View>
      </View>
      {/* «Situación / Final» en una sola celda: dos textos, sin línea entre ellos. */}
      <View
        style={{
          width: COL.final,
          minHeight: h * 2,
          justifyContent: 'center',
          alignItems: 'center',
          borderRightWidth: TRAZO,
          borderBottomWidth: TRAZO,
          borderColor: '#000',
          backgroundColor: MEDIDA.gris,
        }}
      >
        <Text style={{ fontFamily: SANS_NEGRITA, fontSize: LETRA.situacion }}>Situación</Text>
        <Text style={{ fontFamily: SANS_NEGRITA, fontSize: LETRA.texto }}>Final</Text>
      </View>
    </View>
  )
}

function FilaArea({ area, bimestre }: { area: AreaBoleta; bimestre: number }) {
  return (
    /* `wrap={false}`: un área no se parte entre dos hojas; si no entra, pasa
       entera a la siguiente, que es como lo haría quien arma la boleta a mano. */
    <View style={e.fila} wrap={false}>
      <Celda ancho={COL.area} negrita holgura={MEDIDA.holgura.area}>
        {renglones(area.nombre, COL.area, MEDIDA.holgura.area, LETRA.texto, true)}
      </Celda>

      <View style={e.columna}>
        {area.asignaturas.map(asig => (
          <View key={asig.nombre} style={e.fila}>
            <Celda ancho={COL.asignatura} holgura={MEDIDA.holgura.asignatura}>
              {renglones(asig.nombre, COL.asignatura, MEDIDA.holgura.asignatura, LETRA.texto)}
            </Celda>
            <View style={e.columna}>
              {asig.competencias.map((comp, i) => (
                <View key={`${comp.descripcion}-${i}`} style={e.fila}>
                  <Celda
                    ancho={COL.competencia}
                    izquierda
                    letra={LETRA.competencia}
                    alto={MEDIDA.interlinea}
                    holgura={MEDIDA.holgura.competencia}
                  >
                    {renglones(
                      comp.descripcion,
                      COL.competencia,
                      MEDIDA.holgura.competencia,
                      LETRA.competencia
                    )}
                  </Celda>
                  {comp.notas.map((nota, b) => (
                    <Celda key={b} ancho={anchoPeriodo(comp.notas.length)} letra={LETRA.competencia}>
                      {notaVisible(nota, b, bimestre)}
                    </Celda>
                  ))}
                </View>
              ))}
            </View>
          </View>
        ))}
      </View>

      <Celda ancho={COL.final} negrita>
        {area.situacionFinal ?? ''}
      </Celda>
    </View>
  )
}

function TablaPie({
  titulo,
  letraTitulo = LETRA.texto,
  ultima,
  filas,
}: {
  titulo: string
  letraTitulo?: number
  ultima: string
  filas: { concepto: string; valores: string[]; cierre: string }[]
}) {
  const { pie } = MEDIDA
  /* Una columna por periodo: las filas traen un valor por cada uno. */
  const n = filas[0]?.valores.length ?? 4
  return (
    <View style={[e.marco, { width: pie.concepto + pie.celda * 5 }]} wrap={false}>
      <View style={e.fila}>
        <Celda ancho={pie.concepto} alto={pie.cabecera} gris negrita letra={letraTitulo}>
          {titulo}
        </Celda>
        {[...romanosDe(n), ultima].map((r, i) => (
          <Celda
            key={r}
            ancho={i < n ? anchoCeldaPie(n) : pie.celda}
            alto={pie.cabecera}
            gris
            negrita
            letra={i < n ? letraRomanos(n) : undefined}
          >
            {r}
          </Celda>
        ))}
      </View>
      {filas.map(f => (
        <View key={f.concepto} style={e.fila}>
          <Celda ancho={pie.concepto} alto={pie.fila} izquierda letra={LETRA.competencia}>
            {f.concepto}
          </Celda>
          {[...f.valores, f.cierre].map((v, i) => (
            <Celda
              key={i}
              ancho={i < n ? anchoCeldaPie(n) : pie.celda}
              alto={pie.fila}
              letra={LETRA.competencia}
            >
              {v}
            </Celda>
          ))}
        </View>
      ))}
    </View>
  )
}

/* ── Página 2 ──────────────────────────────────────────────── */

function Comentarios({ datos }: { datos: DatosBoleta }) {
  const { comentarios: m } = MEDIDA
  return (
    <View style={[e.marco, { marginTop: 3.9 }]}>
      <View style={e.fila}>
        <Celda ancho={m.bim} alto={m.cabecera} gris negrita>
          {abreviaturaDe(datos.periodos.singular)}
        </Celda>
        <Celda flex alto={m.cabecera} gris negrita>
          COMENTARIOS DE LA TUTORA
        </Celda>
      </View>
      {romanosDe(datos.periodos.cantidad).map((r, i) => (
        <View key={r} style={e.fila}>
          <Celda ancho={m.bim} alto={m.fila} gris negrita>
            {r}
          </Celda>
          <Celda flex alto={m.fila} izquierda letra={LETRA.competencia}>
            {i < datos.bimestre
              ? renglones(
                  datos.comentarios[i] ?? '',
                  ANCHO_HOJA - m.bim,
                  MEDIDA.holgura.texto,
                  LETRA.competencia
                )
              : ''}
          </Celda>
        </View>
      ))}
    </View>
  )
}

function Firma({ nombre, cargo }: { nombre: string | null; cargo: string }) {
  return (
    <View style={{ width: MEDIDA.firma.ancho, alignItems: 'center' }}>
      <View style={{ width: '100%', borderTopWidth: TRAZO, borderColor: '#000' }} />
      <Text style={{ fontSize: LETRA.competencia, marginTop: 1 }}>{nombre ?? ' '}</Text>
      <Text style={{ fontFamily: SANS_NEGRITA, fontSize: LETRA.competencia }}>{cargo}</Text>
    </View>
  )
}

/**
 * El documento entero.
 *
 * El escudo de `datos` llega como URL absoluta o `data:`: react-pdf descarga
 * la imagen por su cuenta, y una ruta relativa no siempre se resuelve contra
 * la página.
 */
export default function BoletaPdf({ datos }: { datos: DatosBoleta }) {
  const conducta = datos.conducta.map(f => ({
    concepto: f.concepto,
    valores: f.notas.map((n, i) => notaVisible(n, i, datos.bimestre)),
    cierre: f.final ?? '',
  }))
  const asistencia = datos.asistencia.map(f => ({
    concepto: f.concepto,
    valores: f.valores.map((v, i) => (i < datos.bimestre ? celdaConteo(v) : '')),
    cierre: celdaConteo(f.total),
  }))
  const nombre = nombreCompleto(datos.alumno)

  return (
    <Document
      title={`Informe de progreso ${datos.anio} · ${nombre}`}
      author={datos.institucion.nombre}
      subject={`${datos.bimestre}° ${datos.periodos.singular.toLowerCase()}`}
      creator="Kooaly"
      producer="Kooaly"
      language="es-PE"
    >
      <Page size="A4" style={e.pagina}>
        {/* Encabezado corrido: solo desde la segunda hoja, como en el modelo. */}
        <View
          fixed
          style={{
            position: 'absolute',
            top: 31.6 - 3,
            left: MEDIDA.margen.x + 2.8,
            right: MEDIDA.margen.x + 2.8,
            flexDirection: 'row',
            justifyContent: 'space-between',
          }}
        >
          <Text
            style={{ fontFamily: SERIF, fontSize: LETRA.encabezadoHoja }}
            render={({ pageNumber }) => (pageNumber > 1 ? nombre : '')}
          />
          <Text
            style={{ fontFamily: SERIF, fontSize: LETRA.encabezadoHoja }}
            render={({ pageNumber }) => (pageNumber > 1 ? `Página ${pageNumber}` : '')}
          />
        </View>

        <Cabecera datos={datos} />
        <DatosAlumno datos={datos} />

        <View style={[e.marco, { marginTop: 3 }]}>
          <Encabezado datos={datos} />
          {datos.areas.map(area => (
            <FilaArea key={area.nombre} area={area} bimestre={datos.bimestre} />
          ))}
          {datos.areas.length === 0 && (
            <Celda
              ancho={COL.area + COL.asignatura + COL.competencia + ANCHO_NOTAS}
              alto={24}
              letra={LETRA.competencia}
            >
              Todavía no hay competencias registradas para este alumno.
            </Celda>
          )}
        </View>

        <View style={{ marginTop: MEDIDA.separacion.conducta }}>
          <TablaPie titulo="CONDUCTA" ultima="N.F." filas={conducta} />
        </View>
        <View style={{ marginTop: MEDIDA.separacion.asistencia }}>
          <TablaPie
            titulo="ASISTENCIAS Y TARDANZAS"
            letraTitulo={LETRA.tituloAjustado}
            ultima="Total"
            filas={asistencia}
          />
        </View>

        {/* Los comentarios y las firmas van siempre en hoja aparte. */}
        <View break>
          <Comentarios datos={datos} />
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'center',
              gap: MEDIDA.firma.separacion,
              marginTop: MEDIDA.firma.arriba,
            }}
          >
            <Firma nombre={datos.firmas.tutora} cargo="TUTORA" />
            <Firma nombre={datos.firmas.director} cargo="DIRECTOR" />
          </View>
        </View>
      </Page>
    </Document>
  )
}
