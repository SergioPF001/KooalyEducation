/** Coordinates are millimetres; text sizes are points, both in preview and PDF. */
export type CampoCredencial = 'nombre' | 'grado' | 'codigo' | 'colegio' | 'libre'
export type FuenteCredencial = 'sans' | 'serif' | 'mono'
export interface PiezaCredencial {
  id: string
  tipo: 'texto' | 'qr' | 'logo' | 'imagen' | 'rectangulo' | 'elipse'
  nombre: string
  x: number
  y: number
  ancho: number
  alto: number
  visible: boolean
  bloqueada: boolean
  opacidad: number
  color: string
  radio: number
  campo: CampoCredencial
  texto: string
  fuente: FuenteCredencial
  tamano: number
  negrita: boolean
  alineacion: 'izquierda' | 'centro' | 'derecha'
  imagen: string | null
  ajuste: 'contener' | 'cubrir'
  logoCentro: boolean
  /** Omitted by existing designs: the QR keeps its white background. */
  fondoTransparente?: boolean
}
export interface DisenoCredencialQr {
  version: 1
  ancho: number
  alto: number
  fondo: string
  radio: number
  piezas: PiezaCredencial[]
}
export interface ConfiguracionCredencialQr { diseno: DisenoCredencialQr | null }
