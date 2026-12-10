import { useEffect, useRef, useState } from 'react'
import Sidebar from '../../components/layout/Sidebar'
import TopNavBar from '../../components/layout/TopNavBar'
import MobileNav from '../../components/layout/MobileNav'

const historialActivities = [
  {
    id: 1,
    icon: 'science',
    iconBg: 'bg-tertiary-container/30',
    iconColor: 'text-tertiary',
    category: 'Proyecto',
    categoryColor: 'text-tertiary',
    title: 'Simulación Química Orgánica',
    subject: 'Laboratorio de Ciencias',
    date: '12 Oct, 2023',
    score: '9.8',
    badge: 'Maestría',
    badgeBg: 'bg-tertiary-container text-on-tertiary-container',
  },
  {
    id: 2,
    icon: 'history_edu',
    iconBg: 'bg-secondary-container/30',
    iconColor: 'text-secondary',
    category: 'Examen',
    categoryColor: 'text-secondary',
    title: 'Revolución Industrial y Consecuencias',
    subject: 'Historia Universal',
    date: '08 Oct, 2023',
    score: '8.5',
    badge: 'Excelente',
    badgeBg: 'bg-secondary-container text-on-secondary-container',
  },
  {
    id: 3,
    icon: 'functions',
    iconBg: 'bg-primary-container/30',
    iconColor: 'text-primary',
    category: 'Tarea',
    categoryColor: 'text-primary',
    title: 'Cálculo Diferencial: Límites',
    subject: 'Matemáticas Avanzadas',
    date: '05 Oct, 2023',
    score: '7.2',
    badge: 'Muy Bueno',
    badgeBg: 'bg-surface-container-high text-on-surface-variant',
  },
  {
    id: 4,
    icon: 'language',
    iconBg: 'bg-tertiary-container/30',
    iconColor: 'text-tertiary',
    category: 'Examen',
    categoryColor: 'text-tertiary',
    title: 'Advanced Grammatical Structures',
    subject: 'Inglés Académico',
    date: '28 Sep, 2023',
    score: '10',
    badge: 'Maestría',
    badgeBg: 'bg-tertiary-container text-on-tertiary-container',
  },
  {
    id: 5,
    icon: 'calculate',
    iconBg: 'bg-primary-container/30',
    iconColor: 'text-primary',
    category: 'Tarea',
    categoryColor: 'text-primary',
    title: 'Álgebra Lineal: Matrices y Determinantes',
    subject: 'Matemáticas Avanzadas',
    date: '20 Sep, 2023',
    score: '9.0',
    badge: 'Excelente',
    badgeBg: 'bg-primary-container text-on-primary-container',
  },
  {
    id: 6,
    icon: 'biotech',
    iconBg: 'bg-tertiary-container/30',
    iconColor: 'text-tertiary',
    category: 'Proyecto',
    categoryColor: 'text-tertiary',
    title: 'Análisis de ADN - Técnica PCR',
    subject: 'Biología Celular',
    date: '15 Sep, 2023',
    score: '9.4',
    badge: 'Maestría',
    badgeBg: 'bg-tertiary-container text-on-tertiary-container',
  },
]

const activities = [
  { grade: 'A', gradeColor: 'bg-blue-50 text-blue-600', title: 'Cálculo Avanzado - Quiz 4', date: 'May 24, 2024', dept: 'Depto. Matemáticas', score: '98/100', badge: 'Maestría', badgeColor: 'text-tertiary bg-tertiary-container/20' },
  { grade: 'B+', gradeColor: 'bg-amber-50 text-amber-600', title: 'Biología Molecular - Parcial II', date: 'May 21, 2024', dept: 'Depto. Ciencias', score: '89/100', badge: 'Notable', badgeColor: 'text-secondary bg-secondary-container/20' },
  { grade: 'A-', gradeColor: 'bg-blue-50 text-blue-600', title: 'Historia Universal - Ensayo', date: 'May 18, 2024', dept: 'Depto. Humanidades', score: '92/100', badge: 'Excelente', badgeColor: 'text-primary bg-primary-container/20' },
  { grade: 'A', gradeColor: 'bg-blue-50 text-blue-600', title: 'Microeconomía - Ejercicios 8', date: 'May 15, 2024', dept: 'Depto. Economía', score: '100/100', badge: 'Perfecto', badgeColor: 'text-tertiary bg-tertiary-container/20' },
]

const barHeights = ['h-3/4', 'h-2/3', 'h-[90%]', 'h-[85%]', 'h-[95%]']
const barMonths = ['Ene', 'Feb', 'Mar', 'Abr', 'May']

interface CourseBreakdownItem {
  label: string
  weight: string
  grade: string
}

interface CourseRecord {
  id: string
  name: string
  teacher: string
  icon: string
  iconClass: string
  finalGrade: string
  finalGradeClass: string
  hoverBorderClass: string
  progress: number
  attendance: string
  rank: string
  breakdown: CourseBreakdownItem[]
  feedback: string
  feedbackClass: string
}

const fullRecordCourses: CourseRecord[] = [
  {
    id: 'matematicas',
    name: 'Matemáticas Avanzadas',
    teacher: 'Prof. Carlos Mendoza',
    icon: 'calculate',
    iconClass: 'bg-secondary-container/20 text-secondary-dim',
    finalGrade: '9.8',
    finalGradeClass: 'text-primary',
    hoverBorderClass: 'hover:border-primary/10',
    progress: 85,
    attendance: '100%',
    rank: '#3',
    breakdown: [
      { label: 'Actividades', weight: '30%', grade: '10.0' },
      { label: 'Exámenes', weight: '50%', grade: '9.5' },
      { label: 'Participación', weight: '20%', grade: '10.0' },
    ],
    feedback: 'Demuestras un dominio excepcional del cálculo. Tu participación ha sido clave para elevar el nivel del grupo.',
    feedbackClass: 'bg-tertiary/5 border border-tertiary/10 text-tertiary',
  },
  {
    id: 'biologia',
    name: 'Biología Celular',
    teacher: 'Dra. Elena Santos',
    icon: 'biotech',
    iconClass: 'bg-tertiary/10 text-tertiary',
    finalGrade: '8.5',
    finalGradeClass: 'text-tertiary',
    hoverBorderClass: 'hover:border-tertiary/10',
    progress: 76,
    attendance: '96%',
    rank: '#8',
    breakdown: [
      { label: 'Laboratorios', weight: '40%', grade: '9.0' },
      { label: 'Exámenes', weight: '40%', grade: '8.0' },
      { label: 'Proyecto', weight: '20%', grade: '8.5' },
    ],
    feedback: 'Tu reporte de laboratorio está bien estructurado. Refuerza la argumentación en conclusiones para subir al siguiente nivel.',
    feedbackClass: 'bg-tertiary/5 border border-tertiary/10 text-tertiary',
  },
  {
    id: 'historia',
    name: 'Historia Universal',
    teacher: 'Prof. Roberto Díaz',
    icon: 'history_edu',
    iconClass: 'bg-secondary/10 text-secondary',
    finalGrade: '9.2',
    finalGradeClass: 'text-secondary',
    hoverBorderClass: 'hover:border-secondary/10',
    progress: 81,
    attendance: '98%',
    rank: '#5',
    breakdown: [
      { label: 'Ensayos', weight: '35%', grade: '9.6' },
      { label: 'Exposiciones', weight: '35%', grade: '9.0' },
      { label: 'Participación', weight: '30%', grade: '9.1' },
    ],
    feedback: 'Excelente capacidad de análisis histórico. Continúa citando fuentes primarias para fortalecer tus argumentos.',
    feedbackClass: 'bg-secondary/5 border border-secondary/10 text-secondary',
  },
  {
    id: 'ingles',
    name: 'Inglés Nivel B2',
    teacher: 'Mrs. Sarah Johnson',
    icon: 'translate',
    iconClass: 'bg-primary/10 text-primary',
    finalGrade: '10.0',
    finalGradeClass: 'text-primary',
    hoverBorderClass: 'hover:border-primary/10',
    progress: 93,
    attendance: '100%',
    rank: '#1',
    breakdown: [
      { label: 'Speaking', weight: '30%', grade: '10.0' },
      { label: 'Writing', weight: '40%', grade: '9.8' },
      { label: 'Listening', weight: '30%', grade: '10.0' },
    ],
    feedback: 'Outstanding performance in all communication skills. Keep practicing spontaneous speaking to maintain fluency.',
    feedbackClass: 'bg-primary/5 border border-primary/10 text-primary',
  },
]

export default function NotasPage() {
  const [showHistorial, setShowHistorial] = useState(false)
  const [showFullRecord, setShowFullRecord] = useState(false)
  const [activeTerm, setActiveTerm] = useState<'T1' | 'T2' | 'T3'>('T1')
  const [expandedCourseId, setExpandedCourseId] = useState<string>(fullRecordCourses[0].id)
  const fullRecordRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (showFullRecord && fullRecordRef.current) {
      fullRecordRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [showFullRecord])

  const openFullRecord = () => {
    setShowFullRecord(true)
  }

  const toggleCourseRecord = (courseId: string) => {
    setExpandedCourseId((prev) => (prev === courseId ? '' : courseId))
  }

  return (
    <div className="bg-background text-on-background h-screen flex overflow-hidden">

      <Sidebar />

      <div className="flex-1 min-w-0 min-h-0 overflow-hidden">
        <main className="h-full min-h-0 overflow-y-auto overscroll-contain">
          <div className="h-16 w-full">
            <TopNavBar />
          </div>


        

        <div className="max-w-[1440px] mx-auto p-8 flex flex-col gap-8">

          {/* Hero Grid */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">

            {/* GPA Card */}
            <div className="lg:col-span-8 bg-gradient-to-br from-primary to-primary-dim p-10 rounded-2xl relative overflow-hidden flex items-center shadow-lg shadow-primary/20">
              <div className="z-10 flex flex-col gap-4 text-on-primary max-w-md">
                <span className="text-sm font-bold uppercase tracking-widest opacity-80">GPA del Semestre Actual</span>
                <div className="flex items-baseline gap-2">
                  <span className="text-7xl font-extrabold tracking-tighter">3.92</span>
                  <span className="text-xl font-medium opacity-90">/ 4.0</span>
                </div>
                <p className="text-lg font-medium leading-tight">Estás en el top 5% de tu clase este semestre. ¡Sigue así, Carlos!</p>
                <div className="mt-4 flex gap-4 flex-wrap">
                  <button
                    className="bg-surface-container-lowest text-primary px-6 py-3 rounded-full font-bold text-sm shadow-xl shadow-black/10 hover:scale-105 active:scale-95 transition-all"
                    onClick={openFullRecord}
                    type="button"
                  >
                    Ver Expediente Completo
                  </button>
                  <button className="bg-primary-container/20 border border-white/20 text-on-primary px-6 py-3 rounded-full font-bold text-sm hover:bg-primary-container/40 transition-all">
                    Descargar Reporte
                  </button>
                </div>
              </div>
              <div className="absolute -right-10 -bottom-10 lg:right-4 lg:-bottom-4 w-64 lg:w-80 pointer-events-none">
                <img
                  alt="Mascota"
                  className="drop-shadow-2xl w-full"
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuDv0h2r2LrdXbnDU6rCM0vN5Pv9oGcUpnoCRBt715F3fEn61gYg-MEHhySI9XxSGLKH8Lg5cpv52t6vwmaLWZ6yu3NSnJv4dT3ny985jm5IIHQIyjKZU2R0ewnQG7oLITHjm4mmWuElRaUZ_XdrPO1v9ze1shLA6D8thVs9-qV3c02R_ekzluQoEqTMtl8Q4TRnT6SpR0IdHOXffNyKIJwME0QSxus7MwUqlZ3iu9kZnJv6z-7G4mh_GBnf6jJyYwt61f_g9eAPlqXA"
                />
              </div>
            </div>

            {/* Progress Chart */}
            <div className="lg:col-span-4 bg-surface-container-lowest p-8 rounded-2xl flex flex-col gap-6 shadow-sm border border-outline-variant/10">
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-bold">Progreso del Período</h3>
                <span className="text-xs font-bold text-tertiary bg-tertiary-container/30 px-3 py-1 rounded-full">+12% vs mes anterior</span>
              </div>
              <div className="flex-1 flex items-end justify-between gap-2 h-40 pt-4 px-2">
                {barHeights.map((h, i) => (
                  <div key={i} className="w-full bg-primary-container/20 rounded-full h-1/2 relative group">
                    <div className={`absolute bottom-0 w-full bg-primary rounded-full ${h} shadow-lg shadow-primary/20 ${i === 4 ? 'border-t-4 border-white/30' : ''}`}></div>
                    <span className={`absolute -top-6 left-1/2 -translate-x-1/2 text-[10px] font-bold transition-opacity ${i === 4 ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>{barMonths[i]}</span>
                  </div>
                ))}
              </div>
              <div className="flex flex-col gap-2">
                <div className="flex justify-between text-sm font-medium">
                  <span className="text-slate-500">Créditos Completados</span>
                  <span>14 / 16</span>
                </div>
                <div className="w-full h-2 bg-surface-container rounded-full overflow-hidden">
                  <div className="h-full bg-tertiary rounded-full" style={{ width: '88%' }}></div>
                </div>
              </div>
            </div>
          </section>

          {/* Category Summary */}
          <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-surface-container-lowest p-6 rounded-2xl shadow-sm border-l-8 border-primary">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                  <span className="material-symbols-outlined">assignment</span>
                </div>
                <h4 className="font-bold text-lg">Tareas</h4>
              </div>
              <div className="text-3xl font-extrabold text-on-background">96%</div>
              <p className="text-sm text-slate-500 mt-1">22 de 24 completadas</p>
              <div className="mt-4 pt-4 border-t border-outline-variant/10 flex justify-between items-center">
                <span className="text-xs font-bold text-slate-400">Próxima entrega: Mañana</span>
                <span className="material-symbols-outlined text-sm text-slate-400">chevron_right</span>
              </div>
            </div>

            <div className="bg-surface-container-lowest p-6 rounded-2xl shadow-sm border-l-8 border-secondary">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-secondary/10 flex items-center justify-center text-secondary">
                  <span className="material-symbols-outlined">quiz</span>
                </div>
                <h4 className="font-bold text-lg">Exámenes</h4>
              </div>
              <div className="text-3xl font-extrabold text-on-background">88%</div>
              <p className="text-sm text-slate-500 mt-1">Promedio ponderado (3 Parciales)</p>
              <div className="mt-4 pt-4 border-t border-outline-variant/10 flex justify-between items-center">
                <span className="text-xs font-bold text-slate-400">Final: 14 de Jun</span>
                <span className="material-symbols-outlined text-sm text-slate-400">chevron_right</span>
              </div>
            </div>

            <div className="bg-surface-container-lowest p-6 rounded-2xl shadow-sm border-l-8 border-tertiary">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-tertiary/10 flex items-center justify-center text-tertiary">
                  <span className="material-symbols-outlined">groups</span>
                </div>
                <h4 className="font-bold text-lg">Participación</h4>
              </div>
              <div className="text-3xl font-extrabold text-on-background">100%</div>
              <p className="text-sm text-slate-500 mt-1">¡Racha de asistencia perfecta!</p>
              <div className="mt-4 pt-4 border-t border-outline-variant/10 flex justify-between items-center">
                <span className="text-xs font-bold text-tertiary">Insignia desbloqueada</span>
                <span className="material-symbols-outlined text-sm text-slate-400">chevron_right</span>
              </div>
            </div>
          </section>

          <div
            aria-hidden={!showFullRecord}
            className={`grid transition-all duration-500 ease-out ${
              showFullRecord
                ? 'grid-rows-[1fr] opacity-100 translate-y-0'
                : 'grid-rows-[0fr] opacity-0 -translate-y-3 pointer-events-none'
            }`}
          >
            <section
              ref={fullRecordRef}
              className="overflow-hidden bg-surface-container-lowest rounded-2xl p-8 shadow-sm border border-outline-variant/10"
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
                <div>
                  <h3 className="text-2xl font-bold tracking-tight text-on-surface">Expediente Completo</h3>
                  <p className="text-sm text-on-surface-variant mt-1">Consulta el detalle completo de cada materia, desglose y retroalimentación.</p>
                </div>
                <button
                  className="self-start md:self-auto px-5 py-2.5 bg-surface-container-low text-on-surface-variant rounded-full text-sm font-bold hover:bg-surface-container-high transition-colors"
                  onClick={() => setShowFullRecord(false)}
                  type="button"
                >
                  Ocultar Expediente
                </button>
              </div>

              <div className="flex items-center gap-3 mb-8 overflow-x-auto pb-1">
                <button
                  className={`px-6 py-2.5 rounded-full font-bold text-sm transition-all ${
                    activeTerm === 'T1'
                      ? 'bg-primary text-white shadow-lg shadow-primary/20'
                      : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container-high'
                  }`}
                  onClick={() => setActiveTerm('T1')}
                  type="button"
                >
                  Trimestre 1
                </button>
                <button
                  className={`px-6 py-2.5 rounded-full font-bold text-sm transition-all ${
                    activeTerm === 'T2'
                      ? 'bg-primary text-white shadow-lg shadow-primary/20'
                      : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container-high'
                  }`}
                  onClick={() => setActiveTerm('T2')}
                  type="button"
                >
                  Trimestre 2
                </button>
                <button
                  className={`px-6 py-2.5 rounded-full font-bold text-sm transition-all ${
                    activeTerm === 'T3'
                      ? 'bg-primary text-white shadow-lg shadow-primary/20'
                      : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container-high'
                  }`}
                  onClick={() => setActiveTerm('T3')}
                  type="button"
                >
                  Trimestre 3
                </button>
                <div className="ml-auto hidden md:flex items-center gap-2 text-on-surface-variant bg-surface-container-low px-4 py-2 rounded-full border border-outline-variant/10">
                  <span className="material-symbols-outlined text-sm">filter_list</span>
                  <span className="text-xs font-bold uppercase tracking-tight">Filtrar por Materia</span>
                </div>
              </div>

              <div className="space-y-4">
                {fullRecordCourses.map((course) => {
                  const isExpanded = expandedCourseId === course.id

                  return (
                    <div
                      key={course.id}
                      className={`rounded-2xl border-2 border-transparent transition-all overflow-hidden shadow-sm ${course.hoverBorderClass}`}
                    >
                      <button
                        className="w-full p-6 flex items-center justify-between text-left"
                        onClick={() => toggleCourseRecord(course.id)}
                        type="button"
                      >
                        <div className="flex items-center gap-5 min-w-0">
                          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${course.iconClass}`}>
                            <span className="material-symbols-outlined font-bold">{course.icon}</span>
                          </div>
                          <div className="min-w-0">
                            <h4 className="font-bold text-lg text-on-surface truncate">{course.name}</h4>
                            <p className="text-sm text-on-surface-variant truncate">{course.teacher}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-8 shrink-0 pl-4">
                          <div className="text-right">
                            <p className="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Nota Final</p>
                            <p className={`text-2xl font-black ${course.finalGradeClass}`}>{course.finalGrade}</p>
                          </div>
                          <span className={`material-symbols-outlined text-on-surface-variant transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`}>
                            expand_more
                          </span>
                        </div>
                      </button>

                      <div
                        className={`grid transition-all duration-400 ease-out ${
                          isExpanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                        }`}
                      >
                        <div className="overflow-hidden">
                          <div className="px-6 pb-8 pt-2 border-t border-surface-container-low">
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                              <div className="space-y-6">
                                <div>
                                  <div className="flex justify-between items-end mb-2">
                                    <p className="text-xs font-bold text-on-surface uppercase tracking-widest">Progreso del Curso</p>
                                    <p className="text-sm font-bold text-primary">{course.progress}%</p>
                                  </div>
                                  <div className="h-3 w-full bg-primary/10 rounded-full overflow-hidden">
                                    <div className="h-full bg-primary rounded-full" style={{ width: `${course.progress}%` }}></div>
                                  </div>
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                  <div className="p-4 bg-surface-container-low rounded-2xl">
                                    <p className="text-[10px] font-bold text-on-surface-variant uppercase">Asistencia</p>
                                    <p className="text-xl font-black">{course.attendance}</p>
                                  </div>
                                  <div className="p-4 bg-surface-container-low rounded-2xl">
                                    <p className="text-[10px] font-bold text-on-surface-variant uppercase">Rank Clase</p>
                                    <p className="text-xl font-black">{course.rank}</p>
                                  </div>
                                </div>
                              </div>

                              <div className="space-y-4">
                                <p className="text-xs font-bold text-on-surface uppercase tracking-widest mb-4">Desglose de Notas</p>
                                <div className="space-y-3">
                                  {course.breakdown.map((item, idx) => (
                                    <div
                                      key={item.label}
                                      className={`flex justify-between items-center py-2 ${
                                        idx < course.breakdown.length - 1 ? 'border-b border-surface-container-low' : ''
                                      }`}
                                    >
                                      <span className="text-sm text-on-surface font-medium">{item.label} ({item.weight})</span>
                                      <span className="font-bold">{item.grade}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>

                              <div className={`${course.feedbackClass} rounded-2xl p-6`}>
                                <div className="flex items-center gap-2 mb-4 font-bold">
                                  <span className="material-symbols-outlined text-xl">forum</span>
                                  <span className="text-xs uppercase tracking-widest">Retroalimentación</span>
                                </div>
                                <p className="text-sm text-on-surface-variant italic leading-relaxed">"{course.feedback}"</p>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>

              <div className="mt-12 flex justify-center">
                <button className="group relative flex items-center gap-3 bg-on-surface text-surface px-8 py-4 rounded-full font-bold shadow-xl hover:bg-primary transition-all duration-300" type="button">
                  <span className="material-symbols-outlined">download</span>
                  Descargar Reporte Académico Completo
                  <span className="absolute -top-1 -right-1 flex h-4 w-4">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary-container opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-4 w-4 bg-primary-fixed"></span>
                  </span>
                </button>
              </div>
            </section>
          </div>

          {/* Recent Activity Table */}
          <section className="bg-surface-container-lowest rounded-2xl shadow-sm overflow-hidden mb-12">
            <div className="p-8 border-b border-outline-variant/10 flex justify-between items-center flex-wrap gap-4">
              <h3 className="text-xl font-bold tracking-tight">Actividad Reciente y Calificaciones</h3>
              <div className="flex gap-2">
                <button className="px-4 py-2 bg-surface-container-low rounded-full text-sm font-bold text-slate-600">Todas las Categorías</button>
                <button className="px-4 py-2 bg-white border border-outline-variant/30 rounded-full text-sm font-bold text-slate-400">Últimos 30 días</button>
              </div>
            </div>

            <div className="divide-y divide-outline-variant/5">
              {activities.map((item) => (
                <div key={item.title} className="p-6 flex items-center justify-between hover:bg-slate-50/50 transition-colors cursor-pointer group">
                  <div className="flex items-center gap-6">
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center font-black text-xl shadow-sm ${item.gradeColor}`}>
                      {item.grade}
                    </div>
                    <div className="flex flex-col">
                      <span className="font-bold text-lg group-hover:text-primary transition-colors">{item.title}</span>
                      <div className="flex items-center gap-2 text-slate-500 text-sm flex-wrap">
                        <span className="material-symbols-outlined text-base">event</span>
                        <span>{item.date}</span>
                        <span className="mx-1">•</span>
                        <span className="material-symbols-outlined text-base">school</span>
                        <span>{item.dept}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span className="text-2xl font-extrabold text-on-background">{item.score}</span>
                    <span className={`text-xs font-bold px-2 py-0.5 rounded uppercase ${item.badgeColor}`}>{item.badge}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="p-6 bg-surface-container-low/30 text-center">
              <button
                className="text-primary font-bold text-sm hover:underline"
                onClick={() => setShowHistorial(true)}
                type="button"
              >
                Ver Todo el Historial
              </button>
            </div>
          </section>

        </div>
      </main>
      </div>

      {/* ── Historial Panel ── fixed, covers content area only (left-16 = sidebar width) */}
      <div
        className={`fixed top-0 bottom-0 left-0 right-0 z-[38] transition-all duration-300 ease-out
          ${showHistorial ? 'translate-x-0 opacity-100' : 'translate-x-full opacity-0 pointer-events-none'}`}
      >
        <div className="h-full bg-surface overflow-y-auto flex flex-col">

          {/* Sticky header within panel */}
          <div className="sticky top-0 z-10 bg-white/80 backdrop-blur-md shadow-sm px-8 py-4 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowHistorial(false)}
                className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-surface-container-low transition-colors text-on-surface-variant"
                type="button"
              >
                <span className="material-symbols-outlined">arrow_back</span>
              </button>
              <h2 className="text-lg font-bold text-on-surface">Historial de Actividades</h2>
            </div>
            <button
              onClick={() => setShowHistorial(false)}
              className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-surface-container-low transition-colors text-on-surface-variant"
              type="button"
            >
              <span className="material-symbols-outlined">close</span>
            </button>
          </div>

          <div className="flex-1 px-8 py-8 max-w-5xl mx-auto w-full space-y-8">

            {/* Banner */}
            <section className="relative bg-primary overflow-hidden rounded-2xl p-8 text-on-primary flex flex-col md:flex-row items-center justify-between shadow-lg shadow-primary/20">
              <div className="absolute inset-0 bg-gradient-to-r from-primary to-primary-dim opacity-60 pointer-events-none" />
              <div className="relative z-10 flex items-center gap-6">
                <div className="bg-white/20 p-4 rounded-full backdrop-blur-sm">
                  <span className="material-symbols-outlined text-4xl" style={{ fontVariationSettings: "'FILL' 1" }}>stars</span>
                </div>
                <div>
                  <h1 className="text-3xl font-bold tracking-tight">Historial de Actividades</h1>
                  <p className="text-on-primary/80">Has completado un gran camino este mes. ¡Sigue así!</p>
                </div>
              </div>
              <div className="relative z-10 flex gap-12 mt-6 md:mt-0 items-center shrink-0">
                <div className="text-center">
                  <p className="text-xs uppercase tracking-widest text-on-primary/70 font-bold mb-1">Finalizadas</p>
                  <p className="text-4xl font-black">24</p>
                </div>
                <div className="w-px h-12 bg-white/20" />
                <div className="text-center">
                  <p className="text-xs uppercase tracking-widest text-on-primary/70 font-bold mb-1">Promedio</p>
                  <p className="text-4xl font-black">9.2</p>
                </div>
              </div>
              <div className="absolute -right-4 -bottom-4 opacity-20 rotate-12 hidden lg:block pointer-events-none">
                <span className="material-symbols-outlined text-[180px]" style={{ fontVariationSettings: "'FILL' 1" }}>emoji_events</span>
              </div>
            </section>

            {/* Filters */}
            <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
              <div className="flex flex-wrap gap-2">
                <button className="bg-primary text-on-primary px-5 py-2 rounded-full text-sm font-bold shadow-sm hover:scale-105 transition-transform">
                  Todas las Categorías
                </button>
                <button className="bg-surface-container-lowest text-on-surface-variant px-5 py-2 rounded-full text-sm font-semibold hover:bg-surface-container-low transition-colors border border-outline-variant/20">
                  Últimos 30 días
                </button>
                <button className="bg-surface-container-lowest text-on-surface-variant px-5 py-2 rounded-full text-sm font-semibold hover:bg-surface-container-low transition-colors border border-outline-variant/20 flex items-center gap-1">
                  Materias <span className="material-symbols-outlined text-sm">keyboard_arrow_down</span>
                </button>
              </div>
              <p className="text-sm text-on-surface-variant font-medium">
                Mostrando <span className="text-primary font-bold">24 actividades</span> calificadas
              </p>
            </div>

            {/* Activity list */}
            <div className="grid grid-cols-1 gap-4">
              {historialActivities.map((item) => (
                <div
                  key={item.id}
                  className="group bg-surface-container-lowest rounded-2xl p-5 flex flex-col md:flex-row items-center gap-6 shadow-sm hover:shadow-md transition-all border border-transparent hover:border-primary-container/30"
                >
                  <div className={`w-16 h-16 rounded-2xl ${item.iconBg} flex items-center justify-center shrink-0`}>
                    <span
                      className={`material-symbols-outlined text-3xl ${item.iconColor}`}
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      {item.icon}
                    </span>
                  </div>
                  <div className="flex-1 text-center md:text-left min-w-0">
                    <p className={`text-xs font-bold uppercase tracking-wider mb-1 ${item.categoryColor}`}>{item.category}</p>
                    <h3 className="text-lg font-bold text-on-surface leading-tight mb-1 truncate">{item.title}</h3>
                    <p className="text-sm text-on-surface-variant">{item.subject} • Finalizado el {item.date}</p>
                  </div>
                  <div className="flex flex-col items-center md:items-end gap-1 px-4 shrink-0">
                    <span className="text-3xl font-black text-primary">
                      {item.score}<span className="text-base font-medium text-on-surface-variant">/10</span>
                    </span>
                    <span className={`${item.badgeBg} px-3 py-1 rounded-full text-[10px] font-black uppercase`}>{item.badge}</span>
                  </div>
                  <div className="shrink-0 w-full md:w-auto">
                    <button className="w-full md:w-auto px-6 py-3 border-2 border-outline-variant/30 text-on-surface-variant font-bold rounded-full text-sm hover:bg-surface-container-low hover:text-primary transition-all flex items-center justify-center gap-2">
                      Ver Feedback
                      <span className="material-symbols-outlined text-sm">arrow_forward</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Load more */}
            <div className="flex justify-center pb-8">
              <button className="bg-surface-container-lowest border border-outline-variant/30 text-on-surface-variant px-8 py-3 rounded-full font-bold hover:bg-surface-container-low transition-colors flex items-center gap-2">
                Cargar más actividades
                <span className="material-symbols-outlined">expand_more</span>
              </button>
            </div>

          </div>
        </div>
      </div>

      <MobileNav />

    </div>
  )
}
