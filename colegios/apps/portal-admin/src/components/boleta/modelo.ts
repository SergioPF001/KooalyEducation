/**
 * La boleta de notas: sus datos y sus medidas.
 *
 * ── Dos dibujos, un solo modelo ─────────────────────────────
 *
 * La boleta se pinta dos veces: en HTML para la vista previa del panel y con
 * `@react-pdf/renderer` para el archivo que se descarga. Son dos motores
 * distintos —el navegador no sabe hacer un PDF y react-pdf no sabe pintar
 * HTML—, así que lo que no se puede compartir es el dibujo. Lo que sí se
 * comparte es todo lo demás, y vive acá:
 *
 *  · `DatosBoleta`, el JSON que llena la plantilla. Ninguno de los dos
 *    dibujos pide nada a la API ni calcula notas: reciben esto y lo pintan.
 *  · `MEDIDA`, la geometría en **puntos**, sacada del PDF modelo del colegio.
 *    CSS acepta `pt` igual que react-pdf, así que las dos versiones miden
 *    exactamente lo mismo y la vista previa es de verdad lo que se descarga.
 *  · Los textos fijos, las filas de conducta y asistencia, los números
 *    romanos.
 *
 * Cambiar el ancho de una columna o un rótulo es cambiarlo acá, y cambia en
 * los dos sitios a la vez.
 *
 * ── Los renglones también se deciden acá ────────────────────
 *
 * Dónde se parte un texto largo no se le deja a ninguno de los dos motores:
 * el navegador corta cuando la palabra no entra, y react-pdf usa el algoritmo
 * de Knuth-Plass, que comprime los espacios hasta un tercio para meter una
 * palabra más. Con el mismo texto y el mismo ancho, los dos cortaban en sitios
 * distintos. `partirEnRenglones` decide los cortes con las métricas de
 * Helvetica y las dos plantillas reciben el texto ya partido.
 */
import { recurso } from '@kooaly/api'
import { ANCHO_NEGRITA, ANCHO_NORMAL, CARACTERES } from './metricas'

/** AD, A, B o C; `null` es «todavía no hay nota», que se pinta vacío. */
export type Logro = string | null

/* El modelo también lo carga el Worker que arma el ZIP. Mantener esta
   conversión pura aquí evita que dicho Worker tenga que importar el barril de
   componentes web del paquete compartido. */
const ROMANOS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII']
const romano = (numero: number): string => ROMANOS[numero - 1] ?? String(numero)

/**
 * Un valor por periodo del año, en orden: cuatro con bimestres, tres con
 * trimestres, dos con semestres, o los que el colegio haya configurado.
 */
export type PorBimestre<T> = T[]

export interface CompetenciaBoleta {
  descripcion: string
  notas: PorBimestre<Logro>
}

/** Un curso del plan: en la boleta se le llama «asignatura». */
export interface AsignaturaBoleta {
  nombre: string
  competencias: CompetenciaBoleta[]
}

export interface AreaBoleta {
  nombre: string
  asignaturas: AsignaturaBoleta[]
  /** Se completa al cerrar el año; mientras tanto va vacía, como en el modelo. */
  situacionFinal: Logro
}

export interface FilaConducta {
  concepto: string
  notas: PorBimestre<Logro>
  /** La nota final del año (columna N.F.). */
  final: Logro
}

export interface FilaAsistencia {
  concepto: string
  /** `null` es «no corresponde todavía»; el guion es «se registra, pero cero». */
  valores: PorBimestre<number | '-' | null>
  total: number | '-' | null
}

/**
 * Todo lo que la plantilla necesita, ya resuelto.
 *
 * Es el contrato entre los datos y el dibujo: lo arma `useDatosBoleta` con
 * lo que devuelve la API, y cualquiera de las dos plantillas lo pinta tal
 * cual. Si algún día la boleta se genera en otro lado —un lote para imprimir
 * el aula entera—, alcanza con producir este objeto.
 */
export interface DatosBoleta {
  institucion: {
    tipo: string
    nombre: string
    /** Firma institucional configurada; nula si el colegio aún no la registró. */
    director: string | null
    /**
     * El logo: el que subió el colegio en Configuración (`data:` URL), o el
     * escudo por defecto. Nulo no pinta ninguno.
     */
    escudo: string | null
  }
  anio: number
  /** «Inicial», «Primaria» o «Secundaria». */
  nivel: string
  /** De qué periodo es el informe (1, 2…): sus columnas y las anteriores van llenas. */
  bimestre: number
  /** Cómo divide el colegio su año, y en cuántos periodos. */
  periodos: { cantidad: number; singular: string; plural: string }
  alumno: {
    codigo: string
    apellidos: string
    nombres: string
    salon: string
    /** Puesto en la nómina del aula por orden alfabético; nulo si no se sabe. */
    orden: number | null
  }
  areas: AreaBoleta[]
  conducta: FilaConducta[]
  asistencia: FilaAsistencia[]
  comentarios: PorBimestre<string>
  firmas: { tutora: string | null; director: string | null }
}

/* ── Textos fijos ──────────────────────────────────────────── */

/**
 * Lo que la libreta pone si el colegio todavía no cargó lo suyo. El nombre de
 * verdad sale de Configuración → Datos institucionales.
 */
export const INSTITUCION = {
  tipo: 'INSTITUCIÓN EDUCATIVA PRIVADA',
  nombre: 'IEP VIRGEN DE LA PUERTA',
} as const

/** Los números romanos de las columnas de periodo: I, II, III… */
export const romanosDe = (cantidad: number): string[] =>
  Array.from({ length: cantidad }, (_, i) => romano(i + 1))

/** «BIM.», «TRIM.», «SEM.»: la cabecera angosta de los comentarios. */
export const abreviaturaDe = (singular: string): string =>
  `${singular.toLocaleUpperCase('es-PE').replace(/ESTRE$/, '')}.`

/**
 * El logo por defecto —el de Kooaly—, servido desde `public/`: el que llevan
 * la libreta y el menú mientras el colegio no suba el suyo en Configuración.
 */
export const RUTA_ESCUDO = recurso('/boleta/logo-kooaly.png')

/** Los conceptos de conducta del modelo del colegio, en su orden. */
export const CONCEPTOS_CONDUCTA = [
  'Desarrollo conductual',
  'Presentación y aseo',
  'Asistencia',
  'CONDUCTA',
] as const

/* ── Geometría ─────────────────────────────────────────────────
   Todo en puntos tipográficos (1 pt = 1/72 in), medido sobre el PDF modelo
   con PyMuPDF. A4 son 595,28 × 841,89 pt. */

export const MEDIDA = {
  pagina: { ancho: 595.28, alto: 841.89 },
  /** Márgenes de la hoja: la tabla principal va de x=42,5 a x=552,8. */
  margen: { x: 42.5, arriba: 22, abajo: 36 },

  escudo: { ancho: 70.6, alto: 68 },

  trazo: 0.57,
  /**
   * La distancia entre renglones del cuerpo de la tabla. En el modelo una
   * fila mide exactamente 9,07 pt por renglón —18,14 la de dos, 27,22 la de
   * tres—, con el borde de abajo incluido en ese alto: el borde no suma.
   */
  interlinea: 9.07,
  /**
   * El borde en pantalla. Un navegador no dibuja 0,57 pt (0,76 px): cualquier
   * borde de menos de un píxel lo sube a uno entero, y cada fila crecía la
   * diferencia hasta desfasar la hoja varios puntos al final. La vista previa
   * usa un píxel exacto (0,75 pt) y descuenta eso mismo, así mide lo que el
   * PDF, que sí dibuja el trazo fino del modelo.
   */
  trazoPantalla: 0.75,
  /** El gris de las cabeceras de tabla: rgb(207, 209, 210). */
  gris: '#CFD1D2',

  /** Anchos de la tabla principal; suman 510,3 pt, el ancho útil de la hoja. */
  columna: {
    area: 99.2,
    asignatura: 99.2,
    competencia: 175.8,
    bimestre: 25.5,
    final: 34.1,
  },
  /** Alto de cada una de las dos filas de la cabecera de la tabla principal. */
  filaCabecera: 11.35,

  /** Las tablas de conducta y de asistencia. */
  pie: { concepto: 107.7, celda: 28.35, fila: 9.07, cabecera: 14.2 },
  /** Aire sobre cada tabla del pie, medido sobre el modelo. */
  separacion: { conducta: 5.1, asistencia: 4.9 },

  /**
   * Margen interno de cada columna, a izquierda y derecha.
   *
   * Es lo que decide dónde se parte un texto, y está calibrado con las
   * métricas de Helvetica —que Arial reproduce al milímetro— contra los cortes
   * del modelo. Cada columna tiene una ventana estrecha que la acota un texto
   * que tiene que partirse y otro que tiene que entrar (el margen total cuenta
   * también el borde de 0,57 pt):
   *
   *  · área, entre 4,5 y 22,3 pt: parte «EDUCACIÒN RELIGIOSA» y deja entero
   *    «PERSONAL SOCIAL».
   *  · asignatura, entre 4,5 y 5,85 pt: deja entero «EDUCACIÒN RELIGIOSA» y
   *    parte «CIENCIA Y TECNOLOGIA».
   *  · competencia, entre 5,4 y 7,3 pt: deja entero «Convive y participa
   *    democráticamente en la búsqueda» y parte «…en lengua materna».
   *
   * Fuera de esas ventanas la boleta deja de cortar donde corta el modelo.
   */
  holgura: {
    area: { izq: 6, der: 6 },
    asignatura: { izq: 2.3, der: 2.3 },
    competencia: { izq: 2.8, der: 3.3 },
    texto: { izq: 2.8, der: 2.8 },
    centrado: { izq: 1.5, der: 1.5 },
    capsula: 1.5,
  },

  /** Cápsulas de los datos del alumno: posición x y ancho de cada una. */
  capsula: {
    alto: 14.2,
    codigo: { x: 56.7, ancho: 48.2 },
    nombre: { x: 107.7, ancho: 255.1 },
    salon: { x: 365.7, ancho: 141.7 },
    orden: { x: 510.2, ancho: 28.4 },
  },

  /** Página 2: comentarios de la tutora. */
  comentarios: { bim: 28.4, cabecera: 14.1, fila: 18.15 },
  firma: { ancho: 170.1, separacion: 56.7, arriba: 71 },

  letra: {
    titulo: 16,
    subtitulo: 14,
    rotulo: 9,
    texto: 8,
    competencia: 7,
    situacion: 7.1,
    encabezadoHoja: 7,
    /* «ASISTENCIAS Y TARDANZAS» no entra a 8 pt en su columna. El modelo lo
       escribe a 7,59 pt comprimido a lo ancho —ocupa 102,1 pt—; a 7,2 pt sin
       comprimir ocupa lo mismo, y eso sí lo sabe hacer react-pdf. */
    tituloAjustado: 7.2,
  },
} as const

/**
 * Ancho de las columnas de periodo más la final.
 *
 * Es fijo: el modelo reparte ese ancho en cuatro bimestres, y con otra
 * cantidad de periodos se reparte el mismo ancho entre ellos. Así la tabla
 * mide siempre lo mismo y las columnas de texto —área, asignatura,
 * competencia— siguen partiendo donde parte el modelo.
 */
export const ANCHO_PERIODOS = MEDIDA.columna.bimestre * 4
export const ANCHO_NOTAS = ANCHO_PERIODOS + MEDIDA.columna.final

/** El ancho de una columna de periodo de la tabla principal. */
export const anchoPeriodo = (cantidad: number): number => ANCHO_PERIODOS / cantidad

/** El ancho de una columna de periodo en conducta y asistencia. */
export const anchoCeldaPie = (cantidad: number): number => (MEDIDA.pie.celda * 4) / cantidad

/** Con muchos periodos, «VIII» no entra a 8 pt en su columna. */
export const letraRomanos = (cantidad: number): number =>
  cantidad > 5 ? MEDIDA.letra.competencia : MEDIDA.letra.texto

/* ── Cuentas que comparten las dos plantillas ──────────────── */

/** «PARRA MENDOZA, Kim Stefanía»: apellidos en mayúsculas, como en el modelo. */
export function nombreCompleto(alumno: DatosBoleta['alumno']): string {
  return `${alumno.apellidos.toLocaleUpperCase('es-PE')}, ${alumno.nombres}`
}

/** Un valor de la tabla de asistencia, listo para pintar. */
export function celdaConteo(valor: number | '-' | null): string {
  return valor === null ? '' : String(valor)
}

/** Nombre del archivo descargado: sin tildes ni espacios, para cualquier sistema. */
export function nombreDeArchivo(datos: DatosBoleta): string {
  const limpio = (texto: string) =>
    texto
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^A-Za-z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
  const inicial = datos.periodos.singular.charAt(0).toUpperCase()
  return `Boleta_${datos.anio}_${inicial}${datos.bimestre}_${limpio(datos.alumno.apellidos)}_${limpio(
    datos.alumno.nombres
  )}.pdf`
}

/**
 * Las filas de conducta, vacías.
 *
 * El backend todavía no registra conducta: la tabla sale con sus conceptos y
 * sin notas, que es como se ve en el modelo cualquier bimestre sin calificar.
 * Cuando exista el dato, basta con llenar `notas` y `final`.
 */
export function conductaVacia(cantidad = 4): FilaConducta[] {
  return CONCEPTOS_CONDUCTA.map(concepto => ({
    concepto,
    notas: Array.from({ length: cantidad }, () => null),
    final: null,
  }))
}

/** Márgenes internos de una celda, a izquierda y derecha. */
export type Holgura = { izq: number; der: number }

/* ── Renglones ─────────────────────────────────────────────── */

const POSICION = new Map([...CARACTERES].map((c, i) => [c, i]))

/** Ancho medio de Helvetica, para un carácter fuera de WinAnsi. */
const ANCHO_DESCONOCIDO = 556

/** Lo que mide un texto en puntos, con las métricas de Helvetica. */
export function medir(texto: string, letra: number, negrita = false): number {
  const tabla = negrita ? ANCHO_NEGRITA : ANCHO_NORMAL
  let milesimas = 0
  for (const c of texto) {
    const i = POSICION.get(c)
    milesimas += i === undefined ? ANCHO_DESCONOCIDO : (tabla[i] ?? ANCHO_DESCONOCIDO)
  }
  return (milesimas * letra) / 1000
}

/**
 * Parte un texto en renglones que entran en `ancho`, por palabras.
 *
 * Mete en cada renglón todas las palabras que caben a su ancho natural, sin
 * comprimir espacios: es como corta el modelo del colegio y como corta un
 * navegador. Nunca parte una palabra; si una sola no entra, va sola en su
 * renglón, igual que en el modelo.
 */
export function partirEnRenglones(
  texto: string,
  ancho: number,
  letra: number,
  negrita = false
): string[] {
  const renglones: string[] = []
  let actual = ''
  for (const palabra of texto.split(/\s+/).filter(Boolean)) {
    const probado = actual ? `${actual} ${palabra}` : palabra
    if (!actual || medir(probado, letra, negrita) <= ancho) actual = probado
    else {
      renglones.push(actual)
      actual = palabra
    }
  }
  if (actual) renglones.push(actual)
  return renglones
}

/**
 * La letra con la que un valor entra entero en su cápsula de datos del alumno.
 *
 * Es la de siempre si entra; si no, se achica lo justo —hasta 6 pt— en vez
 * de cortarlo con puntos suspensivos. Un código de alumno de diez caracteres
 * (`A123456789`) entra a 7,6 pt; los de siete de hoy, a los 8 pt del modelo.
 */
export function letraQueEntra(texto: string, ancho: number, letra: number): number {
  const util = ancho - MEDIDA.holgura.capsula * 2 - MEDIDA.trazo * 2
  const mide = medir(texto, letra, true)
  if (mide <= util) return letra
  return Math.max(6, Math.floor(((letra * util) / mide) * 10) / 10)
}

/** Lo que queda para el texto en una celda: su columna menos márgenes y borde. */
export function anchoUtil(columna: number, holgura: Holgura): number {
  return columna - holgura.izq - holgura.der - MEDIDA.trazo
}

/**
 * El texto de una celda ya partido, con los renglones separados por un salto
 * de línea.
 *
 * Es lo que reciben las dos plantillas: el HTML lo pinta con `white-space:
 * pre` y react-pdf respeta el salto, así que ninguno vuelve a decidir nada.
 */
export function renglones(
  texto: string,
  columna: number,
  holgura: Holgura,
  letra: number,
  negrita = false
): string {
  return partirEnRenglones(texto, anchoUtil(columna, holgura), letra, negrita).join('\n')
}

/** El ancho útil de la hoja, entre los dos márgenes. */
export const ANCHO_HOJA = MEDIDA.pagina.ancho - MEDIDA.margen.x * 2
