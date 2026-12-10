import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Sidebar from '../../components/layout/Sidebar'
import TopNavBar from '../../components/layout/TopNavBar'
import MobileNav from '../../components/layout/MobileNav'

type ResourceType = 'pdf' | 'video' | 'link'
type TaskStatus = 'pending' | 'urgent' | 'done'

interface ResourceItem {
  type: ResourceType
  title: string
  actionIcon: string
}

interface CourseModule {
  week: string
  title: string
  summary: string
  unlocked: boolean
  resources: ResourceItem[]
}

interface RecordingItem {
  src: string
  duration: string
  title: string
  subtitle: string
}

interface TaskItem {
  title: string
  status: TaskStatus
  due: string
  icon: string
}

interface CourseMaterialsConfig {
  id: string
  title: string
  mentor: string
  mentorRole: string
  mentorAvatar: string
  badgeLabel: string
  rating: string
  heroIcon: string
  joinLabel: string
  progress: number
  progressLabel: string
  progressHint: string
  teacherNote: string
  modules: CourseModule[]
  recordings: RecordingItem[]
  tasks: TaskItem[]
}

const resourceStyleMap: Record<ResourceType, { box: string; icon: string }> = {
  pdf: {
    box: 'bg-red-100',
    icon: 'text-red-600',
  },
  video: {
    box: 'bg-blue-100',
    icon: 'text-blue-600',
  },
  link: {
    box: 'bg-amber-100',
    icon: 'text-amber-600',
  },
}

const taskStyleMap: Record<TaskStatus, { wrapper: string; badge: string; title: string }> = {
  pending: {
    wrapper: 'bg-slate-50 hover:bg-slate-100 border-l-4 border-amber-400',
    badge: 'text-amber-600 bg-amber-50',
    title: 'text-slate-800',
  },
  urgent: {
    wrapper: 'bg-red-50 hover:bg-red-100 border-l-4 border-red-500',
    badge: 'text-red-600 bg-red-100',
    title: 'text-slate-800',
  },
  done: {
    wrapper: 'bg-green-50/50 border-l-4 border-green-500 opacity-60',
    badge: 'text-green-600 bg-green-100',
    title: 'text-slate-400 line-through',
  },
}

const courseMaterialsCatalog: Record<string, CourseMaterialsConfig> = {
  'ilustracion-digital': {
    id: 'ilustracion-digital',
    title: 'Ilustración Digital: Mundo de Personajes',
    mentor: 'Prof. Elena Martínez',
    mentorRole: 'Experta en Arte y Concept Design',
    mentorAvatar: 'https://lh3.googleusercontent.com/aida-public/AB6AXuAGrc_5ylFPRsvpxdJOhLO7Yosc_AetrPjY5u2jJHbAyds7hYL5q3NpvI9h2IG6Vf7eIbCJ4h0HNeO1eDym7B4taWVSueR306x1rioGVIElPIF7bcsu7vEeQiJk7wyg9PTmho7Dh0RI8Thh796TrHtLS1gqpPnHKmK7Lad0fUHI0aKb_RmeI6cYg7q2ShEz6QVMerRzOFws5MyYcF-4KQyvYBbc9Ub4MMHjh6s94fdOkW3j9efy4RZpqDwnZU9GK0yEdflFtMr1MIbp',
    badgeLabel: 'CURSO ACTIVO',
    rating: '4.9',
    heroIcon: 'palette',
    joinLabel: 'Unirse a Zoom',
    progress: 75,
    progressLabel: 'Cerca de la meta',
    progressHint: 'Te faltan 2 módulos para desbloquear la insignia de Artista Estrella.',
    teacherNote: 'Tu composición de color va excelente. Revisa la guía de sombras y sube una nueva versión del personaje antes del viernes.',
    modules: [
      {
        week: '01',
        title: 'Semana 1: Color y Siluetas',
        summary: '4 recursos • 2 actividades',
        unlocked: true,
        resources: [
          { type: 'pdf', title: 'Guía de Paletas de Color.pdf', actionIcon: 'download' },
          { type: 'video', title: 'Video: Trazos Base y Anatomía', actionIcon: 'open_in_new' },
          { type: 'link', title: 'Herramienta de Referencias Visuales', actionIcon: 'link' },
        ],
      },
      {
        week: '02',
        title: 'Semana 2: Expresiones y Dinamismo',
        summary: '3 recursos • 1 actividad',
        unlocked: false,
        resources: [],
      },
      {
        week: '03',
        title: 'Semana 3: Fondo e Iluminación',
        summary: '5 recursos • 2 actividades',
        unlocked: false,
        resources: [],
      },
    ],
    recordings: [
      {
        src: 'https://lh3.googleusercontent.com/aida-public/AB6AXuBTixOKlX8MDd9xOwumHShpzw-Bw9GPN92_8MQgf69t9WMmZza2jYL-9SAbDRkhS0w9K8-21FvVFhdH1pBU1-DQALWoLjddrDOn3d-xUcgYKh10iV6zVH1RjSa-4nyfoB5TDSKtTtggwtgVzaxLqk_46m6Am_Om1maSUYSIHGBCd_D4hffusj47PC9GPMq2FJPNelM-LVU6e8zrzGqH49AENLXzCul7xLOZwu4dPmqGZnErNLUs341mdyDHq71_gp3U9yGgufRjm1iG',
        duration: '42:10',
        title: 'Clase 01: Color Narrativo',
        subtitle: 'Publicado ayer • Sesión en vivo',
      },
      {
        src: 'https://lh3.googleusercontent.com/aida-public/AB6AXuAUkqh4894dFUgXj6SRiDguKkcAcKsLe5Qk61iUT4--rQ_C69k2vn_SuNon6Gf_8CvQyAjhEWAo8jN1heILIXhFHSfWbl76kuxQptqHykZGBDvjW7oLZoLVk1OJus3aw-Ke6vDsaDrGEiLEos7jJ2BejGp_VpnAb_g1JqfE7p67IF4kMzgrAvxMSe3y9MUAcYZQXoIepeewoelX3-zdLLD049n8zA3KmoLPOzy4pfSIcWrnDBl3kVdBjdMxO2Vljj-7DcpThmZM4MPc',
        duration: '37:46',
        title: 'Clase 02: Pinceles y Texturas',
        subtitle: 'Hace 3 días • Sesión en vivo',
      },
    ],
    tasks: [
      { title: 'Sheet de Expresiones', status: 'pending', due: 'Vence mañana, 23:59', icon: 'event' },
      { title: 'Reto de Iluminación', status: 'urgent', due: 'Vence en 6 horas', icon: 'warning' },
      { title: 'Moodboard Inicial', status: 'done', due: 'Entregado: Hace 1 día', icon: 'check_circle' },
    ],
  },
  'matematicas-avanzadas': {
    id: 'matematicas-avanzadas',
    title: 'Matemáticas Divertidas: El Reino de los Números',
    mentor: 'Prof. Elena Martínez',
    mentorRole: 'Experta en Gamificación Educativa',
    mentorAvatar: 'https://lh3.googleusercontent.com/aida-public/AB6AXuAGrc_5ylFPRsvpxdJOhLO7Yosc_AetrPjY5u2jJHbAyds7hYL5q3NpvI9h2IG6Vf7eIbCJ4h0HNeO1eDym7B4taWVSueR306x1rioGVIElPIF7bcsu7vEeQiJk7wyg9PTmho7Dh0RI8Thh796TrHtLS1gqpPnHKmK7Lad0fUHI0aKb_RmeI6cYg7q2ShEz6QVMerRzOFws5MyYcF-4KQyvYBbc9Ub4MMHjh6s94fdOkW3j9efy4RZpqDwnZU9GK0yEdflFtMr1MIbp',
    badgeLabel: 'CURSO ACTIVO',
    rating: '4.9',
    heroIcon: 'calculate',
    joinLabel: 'Unirse a Zoom',
    progress: 42,
    progressLabel: 'En progreso',
    progressHint: 'Te faltan 5 lecciones para completar el bloque de ecuaciones.',
    teacherNote: 'Hola aventurero. Dejé una pista extra en la guía de la Semana 1 para resolver el reto de mañana. ¡Éxito!',
    modules: [
      {
        week: '01',
        title: 'Semana 1: Aventura en el Infinito',
        summary: '4 recursos • 2 actividades',
        unlocked: true,
        resources: [
          { type: 'pdf', title: 'Guía de Números Primos.pdf', actionIcon: 'download' },
          { type: 'video', title: 'Video: Historia de las Fracciones', actionIcon: 'open_in_new' },
          { type: 'link', title: 'Calculadora Interactiva de Áreas', actionIcon: 'link' },
        ],
      },
      {
        week: '02',
        title: 'Semana 2: Los Guardianes del Área',
        summary: '3 recursos • 1 actividad',
        unlocked: false,
        resources: [],
      },
      {
        week: '03',
        title: 'Semana 3: Secretos de la Trigonometría',
        summary: '6 recursos • 2 actividades',
        unlocked: false,
        resources: [],
      },
    ],
    recordings: [
      {
        src: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCi8AnqMElFV1KtDUOBWX89NFYVUlxEX2mo9jCYK7dzer-QRD0DpYeKWsC7dbNJDMxNY1xbS9u1QDIKhsZ5Le9yp_uLa5jZ-wNOe9W-KbGBwnmdMwjzBFH4f7f6V_3tNhxaYaXX9daoBumuCGKfuclVIUWR-30A-W-jFk1lt9WT3AMDOTPkl5EnhM6alJEPNf59dvREL5xUgnWYbK5zgJDDBONqIESXfQ5jUMEAMZFrIweYpHc_A-kBVpwe2ktydgq0DRMLmxOyIMiL',
        duration: '45:12',
        title: 'Clase 01: El Misterio del Cero',
        subtitle: 'Publicado ayer • Sesión en vivo',
      },
      {
        src: 'https://lh3.googleusercontent.com/aida-public/AB6AXuBTixOKlX8MDd9xOwumHShpzw-Bw9GPN92_8MQgf69t9WMmZza2jYL-9SAbDRkhS0w9K8-21FvVFhdH1pBU1-DQALWoLjddrDOn3d-xUcgYKh10iV6zVH1RjSa-4nyfoB5TDSKtTtggwtgVzaxLqk_46m6Am_Om1maSUYSIHGBCd_D4hffusj47PC9GPMq2FJPNelM-LVU6e8zrzGqH49AENLXzCul7xLOZwu4dPmqGZnErNLUs341mdyDHq71_gp3U9yGgufRjm1iG',
        duration: '38:05',
        title: 'Clase 02: Geometría en la Naturaleza',
        subtitle: 'Hace 3 días • Sesión en vivo',
      },
    ],
    tasks: [
      { title: 'El Reto de Pitágoras', status: 'pending', due: 'Vence mañana, 23:59', icon: 'event' },
      { title: 'Práctica de Fracciones II', status: 'urgent', due: 'Vence en 4 horas', icon: 'warning' },
      { title: 'Mapa Mental de Conjuntos', status: 'done', due: 'Entregado: Hace 2 días', icon: 'check_circle' },
    ],
  },
  'ciencias-naturales-lab': {
    id: 'ciencias-naturales-lab',
    title: 'Ciencias Naturales y Laboratorio',
    mentor: 'Dr. Bruno Salazar',
    mentorRole: 'Especialista en Biología Experimental',
    mentorAvatar: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDPH7Y2M1YVY7oFKXPNRbzLrJUSiw0wiLjQWal1tRIQJOvSWxQAbT8m_daHzuohbuRWGv8EXOqUxwqAZ7_NgDrYny-ug8YYn5qfnh1jULXaRo-LhEzG7wlv4UDLyQgf9GaT5K9imRYXW0SEW1pYCTVdLcutFSnu5BNThK79lpRjWwQJUS_hG8vSViNwBMcyk-hkIt3TuwMRSDGbJ3dPqH76ltilcG3pQaXIfLuCjYycaGUBdSy0GCDmhbWm1cNfd_StijOt9gFhRdOd',
    badgeLabel: 'CURSO ACTIVO',
    rating: '4.8',
    heroIcon: 'science',
    joinLabel: 'Unirse a Laboratorio',
    progress: 88,
    progressLabel: 'Sobresaliente',
    progressHint: 'Estás a punto de terminar el módulo final de experimentos guiados.',
    teacherNote: 'Excelente trabajo en tu bitácora de laboratorio. Antes de la siguiente sesión, revisa la guía de seguridad para el experimento 4.',
    modules: [
      {
        week: '01',
        title: 'Semana 1: Método Científico',
        summary: '5 recursos • 2 actividades',
        unlocked: true,
        resources: [
          { type: 'pdf', title: 'Bitácora de Laboratorio.pdf', actionIcon: 'download' },
          { type: 'video', title: 'Video: Variables y Evidencia', actionIcon: 'open_in_new' },
          { type: 'link', title: 'Simulador de Experimentos', actionIcon: 'link' },
        ],
      },
      {
        week: '02',
        title: 'Semana 2: Células y Microscopía',
        summary: '4 recursos • 1 actividad',
        unlocked: false,
        resources: [],
      },
      {
        week: '03',
        title: 'Semana 3: Ecosistemas en Acción',
        summary: '3 recursos • 2 actividades',
        unlocked: false,
        resources: [],
      },
    ],
    recordings: [
      {
        src: 'https://lh3.googleusercontent.com/aida-public/AB6AXuBMHjzrA9vQwFUbV2R4YbxPq9SBbdUJVrzz8QtXicd3NIgFDxy8iE5i_W5mHzHfMxyjpFDfCcOCDS__i6gCyCOSffy6NXDM9bpLwIHm0lWBYKvpcihdPn5b56AJNlyQin8ViXlQK48FydSB7dBl0GBnaPq6rQwoY3Rixxq-p9hdak4HIZwBq80XAAJ5WYLU7Ojw18zOlLnG1XZyFzjkEnLStRd5HH7Kr21CZUaHjs0l3gm4KSbduCGgZhxrtepeQG31F_gE5fPI5IAu',
        duration: '51:08',
        title: 'Clase 01: Observación y Registro',
        subtitle: 'Publicado hace 2 días',
      },
      {
        src: 'https://lh3.googleusercontent.com/aida-public/AB6AXuBMc9Q5K8s1jxjx11sX_F9OCXQEGq7pdrWZ4WPQcc4ouQjhvRRcnoc0C8RTS_a3PId-uBuumrp9kpUkmzegfvwA8p_0JVDCbVu2TXo-RMQ3IEFEGIRm78KoJL2ljponDxZp_zCTYH-kxF5ep2lbIV1Uk1doW9RqO2dElhqLipXQd_HXD57pReSbLFs1h9FjEIxdJbyj-Wf1h4bZK1si_Amlfr9vxdKMHXJUznYa7DxVF4hWTY2ctnN6ohl0_DVOD7IsFadr6_YC1AYp',
        duration: '43:30',
        title: 'Clase 02: Práctica de Microscopio',
        subtitle: 'Sesión de laboratorio',
      },
    ],
    tasks: [
      { title: 'Reporte de Ecosistema', status: 'pending', due: 'Vence el viernes, 22:00', icon: 'event' },
      { title: 'Quiz de Anatomía Celular', status: 'urgent', due: 'Vence hoy, 20:00', icon: 'warning' },
      { title: 'Registro de Observaciones', status: 'done', due: 'Entregado: Ayer', icon: 'check_circle' },
    ],
  },
}

export default function CursoMaterialesPage() {
  const navigate = useNavigate()
  const { courseId } = useParams<{ courseId: string }>()
  const course = courseId ? courseMaterialsCatalog[courseId] : undefined
  const [openModules, setOpenModules] = useState<Record<string, boolean>>({})

  useEffect(() => {
    if (!course) {
      setOpenModules({})
      return
    }

    const firstUnlockedWeek = course.modules.find(module => module.unlocked)?.week
    setOpenModules(firstUnlockedWeek ? { [firstUnlockedWeek]: true } : {})
  }, [course?.id])

  const toggleModule = (module: CourseModule) => {
    if (!module.unlocked) return

    setOpenModules(prev => ({
      ...prev,
      [module.week]: !prev[module.week],
    }))
  }

  if (!course) {
    return (
      <div className="bg-background text-on-background h-screen flex overflow-hidden">
        <Sidebar />

        <main className="flex-1 min-w-0 overflow-y-auto">
          <section className="p-8 max-w-[1000px] mx-auto w-full">
            <div className="bg-surface-container-lowest border border-surface-container rounded-2xl p-10 text-center shadow-sm">
              <span className="material-symbols-outlined text-5xl text-primary mb-3">school</span>
              <h1 className="text-2xl font-bold mb-2">Curso no encontrado</h1>
              <p className="text-on-surface-variant mb-8">Este curso no existe o no tiene materiales configurados todavía.</p>
              <div className="flex items-center justify-center gap-3">
                <button
                  className="px-6 py-3 rounded-full bg-primary text-on-primary font-bold hover:bg-primary-dim transition-colors"
                  onClick={() => navigate('/clases')}
                  type="button"
                >
                  Volver a Mis Cursos
                </button>
              </div>
            </div>
          </section>
        </main>

        <MobileNav />
      </div>
    )
  }

  const pendingTasks = course.tasks.filter(task => task.status !== 'done').length

  return (
    <div className="bg-background text-on-background h-screen flex overflow-hidden">
      <Sidebar />

      <div className="flex-1 min-w-0 min-h-0 overflow-hidden">
        <main className="h-full min-h-0 overflow-y-auto overscroll-contain">
          <div className="h-16 w-full">
            <TopNavBar />
          </div>

        

        <div className="p-8 max-w-[1440px] mx-auto w-full">
          <div className="mb-6">
            <Link className="inline-flex items-center gap-2 text-sm font-bold text-primary hover:underline" to="/clases">
              <span className="material-symbols-outlined text-base">arrow_back</span>
              Volver a Mis Cursos
            </Link>
          </div>

          <section className="relative bg-primary-container rounded-2xl p-10 overflow-hidden mb-12 flex flex-col md:flex-row justify-between items-center gap-8">
            <div className="absolute -right-10 -bottom-10 opacity-20">
              <span className="material-symbols-outlined text-[18rem]" style={{ fontVariationSettings: "'FILL' 1" }}>{course.heroIcon}</span>
            </div>

            <div className="relative z-10 space-y-4 w-full md:w-auto">
              <div className="flex items-center gap-3 flex-wrap">
                <span className="bg-white/40 text-on-primary-container px-4 py-1 rounded-full text-xs font-bold tracking-widest uppercase">{course.badgeLabel}</span>
                <span className="flex items-center gap-1 text-on-primary-container font-semibold text-sm">
                  <span className="material-symbols-outlined text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
                  {course.rating} Rating
                </span>
              </div>

              <h1 className="text-3xl lg:text-5xl font-extrabold text-on-primary-container tracking-tight leading-tight">{course.title}</h1>

              <div className="flex items-center gap-3 mt-2">
                <img className="w-10 h-10 rounded-full border-2 border-white shadow-sm object-cover" alt={course.mentor} src={course.mentorAvatar} />
                <div>
                  <p className="text-on-primary-container font-bold text-sm">{course.mentor}</p>
                  <p className="text-on-primary-container/70 text-xs font-medium">{course.mentorRole}</p>
                </div>
              </div>
            </div>

            <div className="relative z-10 flex flex-col gap-4 w-full md:w-[300px]">
              <button className="bg-primary text-on-primary rounded-full py-4 px-8 font-bold flex items-center justify-center gap-3 shadow-xl shadow-primary/30 hover:scale-105 active:scale-95 transition-all" type="button">
                <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>video_call</span>
                {course.joinLabel}
              </button>
              <div className="grid grid-cols-2 gap-3">
                <button className="bg-white/20 backdrop-blur-md text-on-primary-container border border-white/30 rounded-full py-3 px-4 font-semibold text-sm hover:bg-white/40 transition-colors flex items-center justify-center gap-2" type="button">
                  <span className="material-symbols-outlined text-lg">forum</span>
                  Chat
                </button>
                <button className="bg-white/20 backdrop-blur-md text-on-primary-container border border-white/30 rounded-full py-3 px-4 font-semibold text-sm hover:bg-white/40 transition-colors flex items-center justify-center gap-2" type="button">
                  <span className="material-symbols-outlined text-lg">help_outline</span>
                  Ayuda
                </button>
              </div>
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start pb-20">
            <div className="lg:col-span-8 space-y-8">
              <section>
                <div className="flex items-center justify-between mb-6 px-2">
                  <h2 className="text-2xl font-bold tracking-tight text-on-surface">Material de Trabajo</h2>
                  <button className="text-primary font-bold text-sm hover:underline" type="button">Ver todo el programa</button>
                </div>

                <div className="space-y-4">
                  {course.modules.map(module => {
                    const isOpen = Boolean(openModules[module.week])

                    return (
                      <div
                        key={`${module.week}-${module.title}`}
                        className={`bg-surface-container-lowest rounded-2xl border-b-4 overflow-hidden shadow-sm transition-all ${
                          module.unlocked ? 'border-primary/10' : 'border-slate-100 opacity-80'
                        }`}
                      >
                        <button
                          className="w-full px-6 py-5 flex items-center justify-between text-left hover:bg-slate-50 transition-colors"
                          onClick={() => toggleModule(module)}
                          type="button"
                        >
                        <div className="flex items-center gap-4">
                          <div className={`w-12 h-12 rounded-full flex items-center justify-center ${module.unlocked ? 'bg-primary-container text-on-primary-container' : 'bg-slate-100 text-slate-400'}`}>
                            <span className="font-bold text-lg">{module.week}</span>
                          </div>
                          <div>
                            <h3 className="font-bold text-lg leading-none">{module.title}</h3>
                            <p className="text-xs text-slate-500 mt-1">{module.summary}</p>
                          </div>
                        </div>
                        {module.unlocked ? (
                          <span className={`material-symbols-outlined text-primary transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`}>
                            expand_more
                          </span>
                        ) : (
                          <span className="material-symbols-outlined text-slate-300">lock</span>
                        )}
                      </button>

                      {module.unlocked && (
                        <div
                          aria-hidden={!isOpen}
                          className={`grid transition-all duration-300 ease-out ${
                            isOpen
                              ? 'grid-rows-[1fr] opacity-100'
                              : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                          }`}
                        >
                          <div className="overflow-hidden">
                            <div className="px-6 pb-6 pt-2 divide-y divide-slate-50">
                              {module.resources.map(resource => {
                                const style = resourceStyleMap[resource.type]
                                return (
                                  <div className="py-3 flex items-center justify-between group" key={resource.title}>
                                    <div className="flex items-center gap-4 min-w-0">
                                      <div className={`p-2 rounded-lg ${style.box}`}>
                                        <span className={`material-symbols-outlined ${style.icon}`}>{resource.type === 'pdf' ? 'picture_as_pdf' : resource.type === 'video' ? 'play_circle' : 'link'}</span>
                                      </div>
                                      <p className="font-semibold text-slate-700 truncate">{resource.title}</p>
                                    </div>
                                    <button className="p-2 hover:bg-slate-100 rounded-full text-slate-400 group-hover:text-primary transition-colors" type="button">
                                      <span className="material-symbols-outlined">{resource.actionIcon}</span>
                                    </button>
                                  </div>
                                )
                              })}
                            </div>
                          </div>
                        </div>
                      )}
                      </div>
                    )
                  })}
                </div>
              </section>

              <section>
                <div className="flex items-center justify-between mb-6 px-2">
                  <h2 className="text-2xl font-bold tracking-tight text-on-surface">Grabaciones de Clase</h2>
                  <div className="flex gap-2">
                    <button className="p-2 bg-white rounded-full shadow-sm hover:bg-slate-50 transition-colors" type="button">
                      <span className="material-symbols-outlined">chevron_left</span>
                    </button>
                    <button className="p-2 bg-white rounded-full shadow-sm hover:bg-slate-50 transition-colors" type="button">
                      <span className="material-symbols-outlined">chevron_right</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  {course.recordings.map(recording => (
                    <div className="group cursor-pointer" key={recording.title}>
                      <div className="relative aspect-video rounded-2xl overflow-hidden mb-3">
                        <img alt={recording.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" src={recording.src} />
                        <div className="absolute inset-0 bg-black/30 group-hover:bg-black/20 transition-all flex items-center justify-center">
                          <div className="w-12 h-12 bg-white/90 rounded-full flex items-center justify-center text-primary group-hover:scale-110 transition-transform">
                            <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>play_arrow</span>
                          </div>
                        </div>
                        <div className="absolute bottom-2 right-2 bg-black/60 backdrop-blur-md px-2 py-1 rounded-md text-[10px] text-white font-bold">{recording.duration}</div>
                      </div>
                      <h4 className="font-bold text-slate-800">{recording.title}</h4>
                      <p className="text-xs text-slate-500 font-medium">{recording.subtitle}</p>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            <aside className="lg:col-span-4 space-y-8">
              <div className="bg-surface-container-lowest rounded-2xl p-6 shadow-sm border border-slate-100">
                <h3 className="font-bold text-lg mb-4">Tu Progreso</h3>
                <div className="relative pt-1">
                  <div className="flex mb-2 items-center justify-between">
                    <span className="text-xs font-bold inline-block py-1 px-2 uppercase rounded-full text-tertiary bg-tertiary-container">{course.progressLabel}</span>
                    <span className="text-xs font-bold inline-block text-tertiary">{course.progress}%</span>
                  </div>
                  <div className="overflow-hidden h-3 mb-4 text-xs flex rounded-full bg-slate-100">
                    <div className="shadow-none flex flex-col text-center whitespace-nowrap text-white justify-center bg-tertiary" style={{ width: `${course.progress}%` }}></div>
                  </div>
                  <p className="text-[11px] text-slate-500 text-center font-medium">{course.progressHint}</p>
                </div>
              </div>

              <div className="bg-surface-container-lowest rounded-2xl p-6 shadow-sm border border-slate-100">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="font-bold text-lg">Próximas Tareas</h3>
                  <span className="bg-primary-container text-on-primary-container text-[10px] font-bold px-2 py-0.5 rounded-full">{pendingTasks} Pendientes</span>
                </div>

                <div className="space-y-4">
                  {course.tasks.map(task => {
                    const style = taskStyleMap[task.status]
                    return (
                      <div className={`p-4 rounded-lg transition-colors ${style.wrapper}`} key={task.title}>
                        <div className="flex justify-between items-start mb-2">
                          <h4 className={`font-bold text-sm ${style.title}`}>{task.title}</h4>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${style.badge}`}>
                            {task.status === 'pending' ? 'Pendiente' : task.status === 'urgent' ? 'Hoy' : 'Entregado'}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-slate-500 font-medium">
                          <span className="material-symbols-outlined text-sm">{task.icon}</span>
                          <span>{task.due}</span>
                        </div>
                      </div>
                    )
                  })}
                </div>

                <button className="w-full mt-6 py-3 border-2 border-dashed border-slate-200 rounded-lg text-slate-400 font-bold text-xs hover:bg-slate-50 hover:border-primary/50 hover:text-primary transition-all" type="button">
                  Ver historial de tareas
                </button>
              </div>

              <div className="bg-secondary-container rounded-2xl p-6 relative overflow-hidden">
                <div className="absolute top-0 right-0 p-4 opacity-10">
                  <span className="material-symbols-outlined text-6xl">chat_bubble</span>
                </div>
                <h3 className="font-bold text-on-secondary-container mb-2 text-sm uppercase tracking-wider">Nota del Mentor</h3>
                <p className="text-on-secondary-container font-medium text-sm leading-relaxed mb-4">"{course.teacherNote}"</p>
                <button className="text-on-secondary-container font-black text-xs underline underline-offset-4" type="button">Enviar respuesta</button>
              </div>
            </aside>
          </div>
        </div>
      </main>
      </div>

      <MobileNav />
    </div>
  )
}
