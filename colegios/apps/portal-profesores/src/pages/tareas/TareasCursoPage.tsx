import { useState, useRef, useLayoutEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import Sidebar from '../../components/layout/Sidebar'
import TopNavBar from '../../components/layout/TopNavBar'
import MobileNav from '../../components/layout/MobileNav'
import Glifo from '../../components/ui/Glifo'

type FilterTab = 'todas' | 'activas' | 'cerradas' | 'borrador'

const tabList: { id: FilterTab; label: string }[] = [
  { id: 'todas', label: 'Todas' },
  { id: 'activas', label: 'Activas' },
  { id: 'cerradas', label: 'Cerradas' },
  { id: 'borrador', label: 'Borrador' },
]

const courseInfo: Record<
  string,
  {
    name: string
    icon: string
    grade: string
    categoria: string
    categoriaBg: string
  }
> = {
  matematicas: {
    name: 'Matemáticas',
    icon: 'calculate',
    grade: '6° Grado',
    categoria: 'Matemáticas',
    categoriaBg: 'bg-warning-container text-on-warning-container',
  },
  ciencias: {
    name: 'Ciencias',
    icon: 'science',
    grade: '5° Grado',
    categoria: 'Ciencias',
    categoriaBg: 'bg-success-container text-on-success-container',
  },
  literatura: {
    name: 'Literatura',
    icon: 'menu_book',
    grade: '4° Grado',
    categoria: 'Literatura',
    categoriaBg: 'bg-primary-container text-on-primary-container',
  },
}

const tareas = [
  {
    id: 1,
    title: 'Ecuaciones Lineales Básicas',
    type: 'Examen',
    typeBg: 'bg-primary-container text-primary-dim',
    border: 'border-primary',
    iconBg: 'bg-primary/10 text-primary',
    icon: 'calculate',
    published: '12 Oct 2023',
    due: '20 Oct 2023',
    dueColor: 'text-error',
    submitted: 22,
    total: 25,
    barColor: 'bg-primary',
    barWidth: 'w-[88%]',
    countColor: 'text-primary',
  },
  {
    id: 2,
    title: 'Geometría en la Naturaleza',
    type: 'Proyecto',
    typeBg: 'bg-tertiary-container text-on-tertiary-container',
    border: 'border-tertiary',
    iconBg: 'bg-tertiary-container text-tertiary',
    icon: 'draw',
    published: '05 Oct 2023',
    due: '25 Oct 2023',
    dueColor: 'text-on-surface-variant',
    submitted: 15,
    total: 25,
    barColor: 'bg-tertiary',
    barWidth: 'w-[60%]',
    countColor: 'text-tertiary',
  },
  {
    id: 3,
    title: 'Introducción a Estadística',
    type: 'Tarea',
    typeBg: 'bg-secondary-container text-on-secondary-container',
    border: 'border-secondary',
    iconBg: 'bg-secondary-container text-secondary',
    icon: 'task',
    published: '28 Sep 2023',
    due: 'Cerrada: 05 Oct 2023',
    dueColor: 'text-on-surface-variant',
    submitted: 25,
    total: 25,
    barColor: 'bg-outline-variant',
    barWidth: 'w-full',
    countColor: 'text-on-surface-variant',
  },
]

export default function TareasCursoPage() {
  const { cursoId = '' } = useParams<{ cursoId: string }>()
  const navigate = useNavigate()
  const curso = courseInfo[cursoId] ?? {
    name: 'Curso',
    icon: 'book',
    grade: '',
    categoria: '',
    categoriaBg: '',
  }

  /* Crear y editar viven en el temario del curso, que es donde está el
     formulario del portal; acá solo se enlaza. */
  const irAlCurso = () => navigate(`/clases/${cursoId}/material`)

  const [activeTab, setActiveTab] = useState<FilterTab>('todas')
  const pillContainerRef = useRef<HTMLDivElement>(null)
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])
  const pillAnimRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [pillLeft, setPillLeft] = useState(0)
  const [pillWidth, setPillWidth] = useState(0)

  const solapaAlMontar = useRef(activeTab)

  /* Se mide una sola vez, al montar: los cambios posteriores los anima
     `handle…Change`, y volver a medirlos desde un efecto pisaría esa
     animación a mitad. El valor se lee por referencia para decir eso mismo en
     el código —«lo que haya al montar»— en lugar de callar al linter con un
     array de dependencias que miente. */
  useLayoutEffect(() => {
    const idx = tabList.findIndex(t => t.id === solapaAlMontar.current)
    const btn = tabRefs.current[idx]
    const container = pillContainerRef.current
    if (!btn || !container) return
    const bRect = btn.getBoundingClientRect()
    const cRect = container.getBoundingClientRect()
    setPillLeft(bRect.left - cRect.left)
    setPillWidth(bRect.width)
  }, [])

  function handleTabChange(tab: FilterTab) {
    if (tab === activeTab) return
    const fromIdx = tabList.findIndex(t => t.id === activeTab)
    const toIdx = tabList.findIndex(t => t.id === tab)
    const fromBtn = tabRefs.current[fromIdx]
    const toBtn = tabRefs.current[toIdx]
    const container = pillContainerRef.current
    if (!fromBtn || !toBtn || !container) {
      setActiveTab(tab)
      return
    }
    const cRect = container.getBoundingClientRect()
    const fromRect = fromBtn.getBoundingClientRect()
    const toRect = toBtn.getBoundingClientRect()
    const stretchLeft = Math.min(fromRect.left, toRect.left) - cRect.left
    const stretchWidth =
      Math.max(fromRect.right, toRect.right) - Math.min(fromRect.left, toRect.left)
    setPillLeft(stretchLeft)
    setPillWidth(stretchWidth)
    setActiveTab(tab)
    if (pillAnimRef.current) clearTimeout(pillAnimRef.current)
    pillAnimRef.current = setTimeout(() => {
      setPillLeft(toRect.left - cRect.left)
      setPillWidth(toRect.width)
    }, 220)
  }

  return (
    <div className="portal-shell bg-background text-on-background h-screen flex overflow-hidden">
      <Sidebar />

      <div className="portal-content flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden bg-background relative">
        <div className="h-16 w-full shrink-0">
          <TopNavBar />
        </div>
        <main className="flex-1 min-h-0 overflow-y-auto overscroll-contain bg-background pb-20 md:pb-0">
          <div className="w-full px-6 pb-8 pt-5 sm:px-7 space-y-8">
            {/* Breadcrumb */}
            <nav className="flex items-center gap-2 text-sm font-medium">
              <Link
                to="/tareas"
                className="text-on-surface-variant hover:text-primary transition-colors"
              >
                Tareas
              </Link>
              <Glifo nombre="chevron_right" size={12} className="text-outline-variant" />
              <span className="text-primary font-bold">{curso.name}</span>
            </nav>

            {/* Header */}
            <div>
              <h2 className="text-[1.75rem] font-semibold tracking-tight text-on-background mb-2">
                {curso.name} · {curso.grade}
              </h2>
              <p className="text-on-surface-variant text-sm">
                Gestiona y revisa las entregas del curso. Tienes{' '}
                <span className="font-bold text-primary">12 entregas pendientes</span> de revisión
                esta semana.
              </p>
            </div>

            {/* Toolbar */}
            <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
              <div className="relative w-full md:w-96">
                <Glifo
                  nombre="search"
                  size={20}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-outline"
                />
                <input
                  className="w-full pl-12 pr-4 py-3 bg-surface-container-low border-none rounded-full focus:ring-2 focus:ring-primary-container text-on-surface placeholder:text-outline-variant font-medium outline-none"
                  placeholder="Buscar tareas..."
                  type="text"
                />
              </div>
              <div
                ref={pillContainerRef}
                className="relative flex h-9 items-center rounded-full border border-outline-variant bg-surface-container p-[3px]"
              >
                <div
                  className="pointer-events-none absolute rounded-full border border-outline-variant bg-surface shadow-xs top-[3px] h-[calc(100%-6px)]"
                  style={{
                    left: pillLeft,
                    width: pillWidth,
                    transition:
                      'left 220ms cubic-bezier(0.4,0,0.2,1), width 220ms cubic-bezier(0.4,0,0.2,1)',
                  }}
                />
                {tabList.map((tab, i) => (
                  <button
                    key={tab.id}
                    ref={el => {
                      tabRefs.current[i] = el
                    }}
                    onClick={() => handleTabChange(tab.id)}
                    className={`relative z-10 flex h-full items-center justify-center gap-1.5 truncate whitespace-nowrap rounded-full px-4 text-[13px] font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                      activeTab === tab.id
                        ? 'text-on-surface'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Assignment list */}
            <div className="flex flex-col gap-4">
              {tareas.map(t => (
                <div
                  key={t.id}
                  className="group flex flex-col gap-6 md:flex-row md:items-center tarjeta-realce rounded-xl border border-outline-variant bg-surface p-6"
                >
                  <div
                    className={`w-16 h-16 rounded-2xl ${t.iconBg} flex items-center justify-center shrink-0`}
                  >
                    <Glifo nombre={t.icon} size={30} />
                  </div>

                  <div className="flex-grow">
                    <div className="flex items-center gap-3 mb-1">
                      <h3 className="text-lg font-bold text-on-surface">{t.title}</h3>
                      <span
                        className={`px-3 py-1 rounded-full ${t.typeBg} text-[10px] font-extrabold uppercase`}
                      >
                        {t.type}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-y-2 gap-x-6">
                      <div className="flex items-center gap-1.5 text-on-surface-variant">
                        <Glifo nombre="calendar_today" size={14} />
                        <span className="text-xs font-semibold">Publicado: {t.published}</span>
                      </div>
                      <div className={`flex items-center gap-1.5 ${t.dueColor}`}>
                        <Glifo nombre="timer" size={14} />
                        <span className="text-xs font-bold">Entrega: {t.due}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 min-w-[140px]">
                    <div className="flex justify-between text-xs font-bold mb-1">
                      <span className="text-on-surface">Entregas</span>
                      <span className={t.countColor}>
                        {t.submitted}/{t.total}
                      </span>
                    </div>
                    <div className="w-full bg-surface-container h-2 rounded-full overflow-hidden">
                      <div className={`${t.barColor} h-full ${t.barWidth} rounded-full`} />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Link
                      to={`/clases/${cursoId}/tarea/${t.id}`}
                      className="w-10 h-10 flex items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container-low transition-colors"
                      title="Ver entregas"
                    >
                      <Glifo nombre="visibility" size={20} />
                    </Link>
                    <button
                      onClick={irAlCurso}
                      className="w-10 h-10 flex items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container-low transition-colors"
                      title="Editar"
                    >
                      <Glifo nombre="edit" size={20} />
                    </button>
                    <div className="w-px h-8 bg-surface-container mx-1" />
                    <button
                      className="w-10 h-10 flex items-center justify-center rounded-full text-error hover:bg-error-container transition-colors"
                      title="Eliminar"
                    >
                      <Glifo nombre="delete_outline" size={20} />
                    </button>
                  </div>
                </div>
              ))}

              {/* Empty state */}
              <button
                onClick={irAlCurso}
                className="w-full border border-dashed border-outline-variant rounded-lg p-10 flex flex-col items-center justify-center text-center opacity-60 hover:opacity-100 hover:border-primary/40 transition-all cursor-pointer"
              >
                <div className="w-12 h-12 rounded-full bg-surface-container flex items-center justify-center mb-3">
                  <Glifo nombre="add" size={20} className="text-on-surface-variant" />
                </div>
                <p className="font-bold text-on-surface-variant">Crear otra tarea</p>
                <p className="text-sm text-outline">
                  Planifica las actividades de la próxima semana
                </p>
              </button>
            </div>
          </div>
        </main>
      </div>

      <MobileNav />
    </div>
  )
}
