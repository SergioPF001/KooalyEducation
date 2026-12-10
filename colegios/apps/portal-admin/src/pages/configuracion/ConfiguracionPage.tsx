import { CalendarRange, Clock, FileText, Layers, QrCode, School, Video, Wallet } from 'lucide-react'
import AppShell from '../../components/layout/AppShell'
import { IndiceFormulario, type SeccionForm } from '../../components/ui/formulario'
import { useSeccionActiva } from '../../components/ui/useSeccionActiva'
import DatosInstitucionales from '../../components/configuracion/DatosInstitucionales'
import PeriodosAcademicos from '../../components/configuracion/PeriodosAcademicos'
import AreasAcademicas from '../../components/configuracion/AreasAcademicas'
import PlantillasLibreta from '../../components/configuracion/PlantillasLibreta'
import CobrosEnLinea from '../../components/configuracion/CobrosEnLinea'
import GoogleWorkspaceConfig from '../../components/configuracion/GoogleWorkspaceConfig'
import HorarioAsistencia from '../../components/configuracion/HorarioAsistencia'
import DisenoCredencialQr from '../../components/configuracion/DisenoCredencialQr'
import { TITULO_PAGINA } from '@kooaly/api'

/* ────────────────────────────────────────────────────────────
   Configuración del colegio.

   Bloques con el mismo esqueleto que los formularios largos
   del panel —rótulo a la izquierda, tarjeta al centro, índice a
   la derecha—, pero sin un «Guardar» general: cada bloque guarda
   lo suyo en el momento, porque cada uno se refleja en otro sitio
   —el menú, el alta de cursos, la libreta— y tiene que verse ahí
   en cuanto se cambia.
   ──────────────────────────────────────────────────────────── */

const SECCIONES: SeccionForm[] = [
  {
    id: 'institucion',
    titulo: 'Datos institucionales',
    icono: School,
    descripcion:
      'El nombre y el logo del colegio. Salen en cada libreta de notas y en el menú lateral cuando está contraído.',
  },
  {
    id: 'periodos',
    titulo: 'Periodos académicos',
    icono: CalendarRange,
    descripcion:
      'Si el año va por bimestres, trimestres o semestres, cuántos tiene y qué fechas abarca cada uno. Las notas de docentes y alumnos y las libretas se ordenan por estos periodos.',
  },
  {
    id: 'areas',
    titulo: 'Áreas académicas',
    icono: Layers,
    descripcion:
      'Agrupan los cursos del plan: llenan el selector de área al crear un curso y ordenan las asignaturas en la libreta.',
  },
  {
    id: 'plantillas',
    titulo: 'Plantillas de libreta',
    icono: FileText,
    descripcion:
      'El diseño con que se generan las libretas de los alumnos, en la vista previa y en el PDF.',
  },
  {
    id: 'cobros',
    titulo: 'Cobros y pagos en línea',
    icono: Wallet,
    descripcion:
      'Las cuentas, el Yape y el Plin a los que pagan las familias, y la pasarela Izipay para que paguen las pensiones desde su portal.',
  },
  {
    id: 'clases-en-vivo',
    titulo: 'Clases en vivo',
    icono: Video,
    descripcion:
      'Conecta el Google Workspace del colegio para que cada clase en vivo se cree en la cuenta institucional de su docente, que queda como anfitrión, con la licencia de Meet del colegio.',
  },
  {
    id: 'horario-asistencia',
    titulo: 'Horario de asistencia',
    icono: Clock,
    descripcion: 'Define la entrada y la salida de la institución. Los docentes con acceso a Asistencia pueden escanear los carnés desde Mi horario en la app.',
  },
  {
    id: 'diseno-credencial-qr',
    titulo: 'Diseño del carné QR',
    icono: QrCode,
    descripcion: 'Personaliza las credenciales que imprimes para registrar la entrada y la salida de los alumnos. Guarda tu composición desde el editor visual.',
  },
]

export default function ConfiguracionPage() {
  const activa = useSeccionActiva(SECCIONES)

  return (
    <AppShell title="Configuración">
      <div className="flex flex-col gap-6">
        <div className="lg:max-w-xl">
          <h1 className={TITULO_PAGINA}>Configuración</h1>
          <p className="mt-3 text-base font-medium leading-6 text-on-surface-variant">
            Lo que identifica al colegio y ordena su plan de estudios. Guarda los cambios de cada
            apartado para aplicarlos en los portales y en sus documentos.
          </p>
        </div>

        <div className="h-px bg-outline-variant" />

        <div className="flex flex-col gap-8 lg:flex-row lg:gap-10">
          <div className="min-w-0 flex-1">
            <DatosInstitucionales seccion={SECCIONES[0]} />
            <PeriodosAcademicos seccion={SECCIONES[1]} />
            <AreasAcademicas seccion={SECCIONES[2]} />
            <PlantillasLibreta seccion={SECCIONES[3]} />
            <CobrosEnLinea seccion={SECCIONES[4]} />
            <GoogleWorkspaceConfig seccion={SECCIONES[5]} />
            <HorarioAsistencia seccion={SECCIONES[6]} />
            <DisenoCredencialQr seccion={SECCIONES[7]} />
          </div>

          <IndiceFormulario secciones={SECCIONES} activa={activa} />
        </div>
      </div>
    </AppShell>
  )
}
