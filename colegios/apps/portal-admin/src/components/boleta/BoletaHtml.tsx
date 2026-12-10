import type { CSSProperties, ReactNode } from 'react'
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
   La boleta en HTML: la vista previa del panel.

   Es una hoja de papel, no una pantalla del panel, y por eso no
   usa los tokens del tema: el blanco y el negro van fijos. En
   modo oscuro la hoja sigue siendo blanca, igual que un PDF
   abierto en cualquier visor —si se oscureciera, dejaría de
   parecerse a lo que se va a imprimir—.

   Las medidas salen de `MEDIDA`, en puntos, las mismas que usa
   la versión PDF. Las tablas se arman con cajas anidadas y no
   con `<table rowSpan>` a propósito: react-pdf no tiene tablas,
   así que así las dos versiones se construyen igual y cortan
   las celdas en el mismo sitio.
   ──────────────────────────────────────────────────────────── */

/* En pantalla el borde es un píxel entero: ver `MEDIDA.trazoPantalla`. */
const { columna: COL, letra: LETRA, trazoPantalla: TRAZO } = MEDIDA

const LINEA = `${TRAZO}pt solid #000`

/** Pasa un número de puntos a la unidad de CSS. */
const pt = (valor: number) => `${valor}pt`

/*
 * Arial primero y no Helvetica: tiene las mismas métricas que la Helvetica del
 * PDF —se diseñó para eso— y está en Windows y en macOS; Liberation Sans la
 * cubre en Linux. Pedir «Helvetica» primero no sirve: donde no está instalada,
 * cada sistema la sustituye por lo que le parece, y con otra fuente los
 * renglones se cortan en otro sitio que en el PDF.
 */
const SANS = 'Arial, "Liberation Sans", Helvetica, sans-serif'
const SERIF = '"Times New Roman", "Liberation Serif", Times, serif'

/**
 * Una celda de tabla: borde derecho e inferior.
 *
 * Toda tabla dibuja solo el borde izquierdo y el superior, y cada celda el
 * derecho y el inferior; así ninguna línea sale doble donde dos se tocan.
 */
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
  estilo,
}: {
  ancho?: number
  alto?: number
  gris?: boolean
  negrita?: boolean
  /** Texto alineado a la izquierda; por omisión va centrado. */
  izquierda?: boolean
  letra?: number
  /** Ocupa el resto del ancho disponible. */
  flex?: boolean
  /** Margen interno a cada lado; decide dónde se parte el texto. */
  holgura?: Holgura
  children?: ReactNode
  estilo?: CSSProperties
}) {
  const h = holgura ?? (izquierda ? MEDIDA.holgura.texto : MEDIDA.holgura.centrado)
  return (
    <div
      style={{
        width: ancho !== undefined ? pt(ancho) : undefined,
        flex: flex ? 1 : undefined,
        minHeight: alto !== undefined ? pt(alto) : undefined,
        flexShrink: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: izquierda ? 'flex-start' : 'center',
        textAlign: izquierda ? 'left' : 'center',
        paddingLeft: pt(h.izq),
        paddingRight: pt(h.der),
        borderRight: LINEA,
        borderBottom: LINEA,
        background: gris ? MEDIDA.gris : undefined,
        fontWeight: negrita ? 700 : 400,
        fontSize: pt(letra),
        lineHeight: pt(MEDIDA.interlinea),
        /* Los renglones ya vienen partidos por `renglones()`; `pre` impide
           que el navegador los vuelva a cortar a su manera. */
        whiteSpace: 'pre',
        boxSizing: 'border-box',
        ...estilo,
      }}
    >
      {/* El margen negativo le devuelve al renglón el borde de abajo: así la
          fila mide 9,07 pt por renglón con el borde incluido, como el modelo,
          y no 9,07 más el borde. */}
      <span style={{ marginBottom: pt(-TRAZO) }}>{children}</span>
    </div>
  )
}

/** El marco de una tabla: solo la línea de arriba y la de la izquierda. */
const MARCO: CSSProperties = { borderLeft: LINEA, borderTop: LINEA }

/* ── Página 1 ──────────────────────────────────────────────── */

function Cabecera({ datos }: { datos: DatosBoleta }) {
  return (
    <header style={{ position: 'relative', height: pt(78), textAlign: 'center' }}>
      {datos.institucion.escudo && (
        <img
          src={datos.institucion.escudo}
          alt=""
          style={{
            position: 'absolute',
            left: pt(5.7),
            top: pt(6.4),
            width: pt(MEDIDA.escudo.ancho),
            height: pt(MEDIDA.escudo.alto),
            objectFit: 'contain',
          }}
        />
      )}
      <p style={{ fontSize: pt(LETRA.texto), lineHeight: pt(9), paddingTop: pt(4) }}>
        {datos.institucion.tipo}
      </p>
      <p
        style={{
          fontFamily: SERIF,
          fontWeight: 700,
          fontSize: pt(LETRA.titulo),
          lineHeight: pt(19),
        }}
      >
        {datos.institucion.nombre}
      </p>
      <p
        style={{
          fontWeight: 700,
          fontSize: pt(LETRA.subtitulo),
          lineHeight: pt(18),
          marginTop: pt(3),
        }}
      >
        INFORME DE PROGRESO DEL ESTUDIANTE - {datos.anio}
      </p>
      <p style={{ fontWeight: 700, fontSize: pt(LETRA.rotulo), lineHeight: pt(11.3) }}>
        NIVEL {datos.nivel.toLocaleUpperCase('es-PE')}
      </p>
      <p style={{ fontWeight: 700, fontSize: pt(LETRA.rotulo), lineHeight: pt(11.3) }}>
        {datos.bimestre}° {datos.periodos.singular.toLocaleUpperCase('es-PE')}
      </p>
    </header>
  )
}

/** Los datos del alumno: un rótulo arriba y el valor en su cápsula. */
function DatosAlumno({ datos }: { datos: DatosBoleta }) {
  const { capsula } = MEDIDA
  const campos = [
    { rotulo: 'Código', valor: datos.alumno.codigo, ...capsula.codigo },
    { rotulo: 'Apellidos y Nombres', valor: nombreCompleto(datos.alumno), ...capsula.nombre },
    { rotulo: 'Salón', valor: datos.alumno.salon, ...capsula.salon },
    { rotulo: 'N°Ord', valor: datos.alumno.orden?.toString() ?? '', ...capsula.orden },
  ]

  return (
    <div style={{ position: 'relative', height: pt(33) }}>
      {campos.map(c => (
        <div
          key={c.rotulo}
          style={{
            position: 'absolute',
            /* Las x del modelo son de la hoja; acá se miden desde el margen. */
            left: pt(c.x - MEDIDA.margen.x),
            width: pt(c.ancho),
            top: 0,
          }}
        >
          <p style={{ fontSize: pt(LETRA.texto), lineHeight: pt(12), textAlign: 'center' }}>
            {c.rotulo}
          </p>
          <p
            style={{
              height: pt(capsula.alto),
              border: LINEA,
              borderRadius: pt(capsula.alto / 2),
              fontSize: pt(letraQueEntra(c.valor, c.ancho, LETRA.texto)),
              fontWeight: 700,
              lineHeight: pt(capsula.alto - TRAZO * 2),
              textAlign: 'center',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              padding: `0 ${pt(MEDIDA.holgura.capsula)}`,
              boxSizing: 'border-box',
            }}
          >
            {c.valor}
          </p>
        </div>
      ))}
    </div>
  )
}

/** Una nota de un bimestre: solo se pinta si el informe ya llegó a él. */
function notaVisible(nota: Logro, indice: number, bimestre: number): string {
  return indice < bimestre ? (nota ?? '') : ''
}

function TablaPrincipal({ datos }: { datos: DatosBoleta }) {
  const h = MEDIDA.filaCabecera
  const n = datos.periodos.cantidad
  return (
    <div style={{ ...MARCO, marginTop: pt(3) }}>
      {/* Cabecera: dos filas, con BIMESTRES (o TRIMESTRES…) encima de los romanos */}
      <div style={{ display: 'flex' }}>
        <Celda ancho={COL.area} alto={h * 2} gris negrita>
          ÁREAS
        </Celda>
        <Celda ancho={COL.asignatura} alto={h * 2} gris negrita>
          ASIGNATURAS
        </Celda>
        <Celda ancho={COL.competencia} alto={h * 2} gris negrita>
          COMPETENCIAS
        </Celda>
        <div style={{ width: pt(ANCHO_PERIODOS) }}>
          <Celda ancho={ANCHO_PERIODOS} alto={h} gris negrita>
            {datos.periodos.plural.toLocaleUpperCase('es-PE')}
          </Celda>
          <div style={{ display: 'flex' }}>
            {romanosDe(n).map(r => (
              <Celda key={r} ancho={anchoPeriodo(n)} alto={h} gris negrita letra={letraRomanos(n)}>
                {r}
              </Celda>
            ))}
          </div>
        </div>
        <Celda
          ancho={COL.final}
          alto={h * 2}
          gris
          negrita
          estilo={{ flexDirection: 'column', justifyContent: 'center', lineHeight: 1.15 }}
        >
          <span style={{ fontSize: pt(LETRA.situacion) }}>Situación</span>
          <span>Final</span>
        </Celda>
      </div>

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
    </div>
  )
}

/**
 * Un área con sus asignaturas y competencias.
 *
 * La celda del área y la de «Situación final» ocupan todo el alto del grupo:
 * es el `rowSpan` del modelo, hecho con cajas para que la versión PDF se arme
 * igual.
 */
function FilaArea({ area, bimestre }: { area: AreaBoleta; bimestre: number }) {
  return (
    <div style={{ display: 'flex', breakInside: 'avoid' }}>
      <Celda ancho={COL.area} negrita holgura={MEDIDA.holgura.area}>
        {renglones(area.nombre, COL.area, MEDIDA.holgura.area, LETRA.texto, true)}
      </Celda>

      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {area.asignaturas.map(asig => (
          <div key={asig.nombre} style={{ display: 'flex' }}>
            <Celda ancho={COL.asignatura} holgura={MEDIDA.holgura.asignatura}>
              {renglones(asig.nombre, COL.asignatura, MEDIDA.holgura.asignatura, LETRA.texto)}
            </Celda>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {asig.competencias.map((comp, i) => (
                <div key={`${comp.descripcion}-${i}`} style={{ display: 'flex' }}>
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
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <Celda ancho={COL.final} negrita>
        {area.situacionFinal ?? ''}
      </Celda>
    </div>
  )
}

/** Conducta y asistencia: concepto a la izquierda y una columna por bimestre. */
function TablaPie({
  titulo,
  letraTitulo = LETRA.texto,
  ultima,
  filas,
}: {
  titulo: string
  letraTitulo?: number
  /** Rótulo de la última columna: «N.F.» en conducta, «Total» en asistencia. */
  ultima: string
  filas: { concepto: string; valores: string[]; cierre: string }[]
}) {
  const { pie } = MEDIDA
  /* Una columna por periodo: las filas traen un valor por cada uno. */
  const n = filas[0]?.valores.length ?? 4
  return (
    <div style={{ ...MARCO, width: pt(pie.concepto + pie.celda * 5) }}>
      <div style={{ display: 'flex' }}>
        <Celda
          ancho={pie.concepto}
          alto={pie.cabecera}
          gris
          negrita
          letra={letraTitulo}
          estilo={{ whiteSpace: 'nowrap' }}
        >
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
      </div>
      {filas.map(f => (
        <div key={f.concepto} style={{ display: 'flex' }}>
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
        </div>
      ))}
    </div>
  )
}

/* ── Página 2 ──────────────────────────────────────────────── */

function Comentarios({ datos }: { datos: DatosBoleta }) {
  const { comentarios: m } = MEDIDA
  return (
    <div style={MARCO}>
      <div style={{ display: 'flex' }}>
        <Celda ancho={m.bim} alto={m.cabecera} gris negrita>
          {abreviaturaDe(datos.periodos.singular)}
        </Celda>
        <Celda flex alto={m.cabecera} gris negrita>
          COMENTARIOS DE LA TUTORA
        </Celda>
      </div>
      {romanosDe(datos.periodos.cantidad).map((r, i) => (
        <div key={r} style={{ display: 'flex' }}>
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
        </div>
      ))}
    </div>
  )
}

function Firma({ nombre, cargo }: { nombre: string | null; cargo: string }) {
  return (
    <div style={{ width: pt(MEDIDA.firma.ancho), textAlign: 'center' }}>
      <div style={{ borderTop: LINEA }} />
      <p style={{ fontSize: pt(LETRA.competencia), lineHeight: pt(9), marginTop: pt(0.5) }}>
        {nombre ?? ' '}
      </p>
      <p style={{ fontSize: pt(LETRA.competencia), lineHeight: pt(9), fontWeight: 700 }}>
        {cargo}
      </p>
    </div>
  )
}

/* ── La hoja ───────────────────────────────────────────────── */

function Hoja({ children }: { children: ReactNode }) {
  return (
    <article
      className="boleta-hoja"
      style={{
        width: pt(MEDIDA.pagina.ancho),
        minHeight: pt(MEDIDA.pagina.alto),
        padding: `${pt(MEDIDA.margen.arriba)} ${pt(MEDIDA.margen.x)} ${pt(MEDIDA.margen.abajo)}`,
        boxSizing: 'border-box',
        background: '#fff',
        color: '#000',
        fontFamily: SANS,
        /* La sombra la pone el panel; acá solo lo que la hoja es. */
        boxShadow: '0 1px 3px rgb(0 0 0 / 0.12), 0 8px 24px -8px rgb(0 0 0 / 0.18)',
      }}
    >
      {children}
    </article>
  )
}

/**
 * Las dos hojas de la boleta, en su tamaño real (A4).
 *
 * El panel las encoge para que entren en su ancho: se dibujan a tamaño real y
 * se escalan de afuera, así las medidas en puntos siguen siendo las del papel.
 */
export default function BoletaHtml({ datos }: { datos: DatosBoleta }) {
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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: pt(18) }}>
      {/*
        El panel pone su fuente con `* { font-family: … }`: la regla cae sobre
        cada elemento por separado, así que la Helvetica de la hoja nunca se
        heredaba y las celdas salían en Plus Jakarta Sans —más ancha, y con los
        renglones cortados en otro sitio que en el PDF—. Esta regla le devuelve
        a la hoja la herencia normal, y gana a la del panel porque nombra una
        clase. React la sube al <head> una sola vez aunque haya varias hojas.
      */}
      <style href="kooaly-boleta-hoja" precedence="medium">
        {'.boleta-hoja * { font-family: inherit; }'}
      </style>
      <Hoja>
        <Cabecera datos={datos} />
        <DatosAlumno datos={datos} />
        <TablaPrincipal datos={datos} />

        <div style={{ marginTop: pt(MEDIDA.separacion.conducta) }}>
          <TablaPie titulo="CONDUCTA" ultima="N.F." filas={conducta} />
        </div>
        <div style={{ marginTop: pt(MEDIDA.separacion.asistencia) }}>
          <TablaPie
            titulo="ASISTENCIAS Y TARDANZAS"
            letraTitulo={LETRA.tituloAjustado}
            ultima="Total"
            filas={asistencia}
          />
        </div>
      </Hoja>

      <Hoja>
        {/* El encabezado corrido de las páginas siguientes */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontFamily: SERIF,
            fontSize: pt(LETRA.encabezadoHoja),
            padding: `${pt(9.6)} ${pt(2.8)} 0`,
            height: pt(32),
            boxSizing: 'border-box',
          }}
        >
          <span>{nombreCompleto(datos.alumno)}</span>
          <span>Página 2</span>
        </div>

        <Comentarios datos={datos} />

        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            gap: pt(MEDIDA.firma.separacion),
            marginTop: pt(MEDIDA.firma.arriba),
          }}
        >
          <Firma nombre={datos.firmas.tutora} cargo="TUTORA" />
          <Firma nombre={datos.firmas.director} cargo="DIRECTOR" />
        </div>
      </Hoja>
    </div>
  )
}

