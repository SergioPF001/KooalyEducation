import { useRef, useState } from 'react'
import Sidebar from '../../components/layout/Sidebar'
import TopNavBar from '../../components/layout/TopNavBar'
import MobileNav from '../../components/layout/MobileNav'

// April 2026: starts on Wednesday
const DAY_NAMES = ['Mié', 'Jue', 'Vie', 'Sáb', 'Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom', 'Lun', 'Mar', 'Mié', 'Jue']

const days = Array.from({ length: 30 }, (_, i) => {
  const d = DAY_NAMES[i]
  return { day: d, date: String(i + 1), isToday: i + 1 === 14, dimmed: d === 'Sáb' || d === 'Dom' }
})

type CourseColor = 'primary' | 'secondary' | 'tertiary'
interface Course { time: string; name: string; teacher: string; color: CourseColor; active?: boolean }

const T = ['07:30 - 09:00', '09:15 - 10:45', '11:30 - 13:00', '13:30 - 15:00', '15:15 - 16:45', '17:00 - 18:30']
const cs = (slot: number, name: string, teacher: string, color: CourseColor, active = false): Course => ({
  time: T[slot], name, teacher, color, active,
})

// daySchedules[dayIdx][slotIdx] — 30 días × 6 franjas
const daySchedules: (Course | null)[][] = [
  // 0: Mié 1
  [cs(0, 'Matemáticas', 'Prof. García', 'primary'), cs(1, 'Español', 'Mtra. Palma', 'secondary'), cs(2, 'Ciencias Nat.', 'Prof. Ramírez', 'tertiary'), cs(3, 'Historia', 'Prof. Romero', 'secondary'), cs(4, 'Arte Digital', 'Prof. Torres', 'secondary'), null],
  // 1: Jue 2
  [cs(0, 'Física', 'Dr. Vance', 'primary'), cs(1, 'Inglés', 'Ms. Davidson', 'secondary'), cs(2, 'Química Org.', 'Dra. Herrera', 'tertiary'), cs(3, 'Biología', 'Prof. Thorne', 'tertiary'), cs(4, 'Robótica', 'Ing. Morales', 'primary'), cs(5, 'Debate', 'Mtra. Cruz', 'secondary')],
  // 2: Vie 3
  [cs(0, 'Inglés', 'Ms. Davidson', 'secondary'), cs(1, 'Matemáticas', 'Prof. García', 'primary'), cs(2, 'Historia', 'Prof. Romero', 'secondary'), cs(3, 'Economía', 'Mtra. Lara', 'tertiary'), cs(4, 'Música', 'Mtra. Vega', 'secondary'), null],
  // 3: Sáb 4
  [null, null, null, null, null, null],
  // 4: Dom 5
  [null, null, null, null, null, null],
  // 5: Lun 6
  [cs(0, 'Matemáticas', 'Prof. García', 'primary'), cs(1, 'Ciencias Nat.', 'Prof. Ramírez', 'tertiary'), cs(2, 'Inglés', 'Ms. Davidson', 'secondary'), cs(3, 'Historia', 'Prof. Romero', 'secondary'), cs(4, 'Programación', 'Ing. Castro', 'primary'), cs(5, 'Debate', 'Mtra. Cruz', 'secondary')],
  // 6: Mar 7
  [cs(0, 'Español', 'Mtra. Palma', 'secondary'), cs(1, 'Física', 'Dr. Vance', 'primary'), cs(2, 'Biología', 'Prof. Thorne', 'tertiary'), cs(3, 'Álgebra', 'Dr. Yu', 'primary'), cs(4, 'Arte Digital', 'Prof. Torres', 'secondary'), null],
  // 7: Mié 8
  [cs(0, 'Física', 'Dr. Vance', 'primary'), cs(1, 'Escritura Creativa', 'S. Jenkins', 'secondary'), cs(2, 'Lab de Química', 'Equipo Lab', 'primary'), cs(3, 'Historia', 'Prof. Romero', 'secondary'), cs(4, 'Programación', 'Ing. Castro', 'primary'), cs(5, 'Inglés', 'Ms. Davidson', 'secondary')],
  // 8: Jue 9
  [cs(0, 'Geografía', 'Prof. Miller', 'tertiary'), cs(1, 'Inglés', 'Ms. Davidson', 'secondary'), cs(2, 'Ciencias Nat.', 'Prof. Ramírez', 'tertiary'), cs(3, 'Matemáticas', 'Prof. García', 'primary'), cs(4, 'Música', 'Mtra. Vega', 'secondary'), cs(5, 'Robótica', 'Ing. Morales', 'primary')],
  // 9: Vie 10
  [cs(0, 'Inglés', 'Ms. Davidson', 'secondary'), cs(1, 'Matemáticas', 'Prof. García', 'primary'), cs(2, 'Economía', 'Mtra. Lara', 'tertiary'), null, cs(4, 'Arte Digital', 'Prof. Torres', 'secondary'), null],
  // 10: Sáb 11
  [null, null, null, null, null, null],
  // 11: Dom 12
  [null, null, null, null, null, null],
  // 12: Lun 13
  [cs(0, 'Matemáticas', 'Prof. García', 'primary'), cs(1, 'Español', 'Mtra. Palma', 'secondary'), cs(2, 'Ciencias Nat.', 'Prof. Ramírez', 'tertiary'), cs(3, 'Biología', 'Prof. Thorne', 'tertiary'), cs(4, 'Programación', 'Ing. Castro', 'primary'), cs(5, 'Debate', 'Mtra. Cruz', 'secondary')],
  // 13: Mar 14 — HOY
  [cs(0, 'Física Avanzada', 'Dr. Vance', 'primary'), cs(1, 'Escritura Creativa', 'S. Jenkins', 'secondary'), cs(2, 'Lab de Química', 'Equipo Lab', 'primary'), cs(3, 'Álgebra Lineal', 'Dr. Yu', 'primary', true), cs(4, 'Biología', 'Prof. Thorne', 'tertiary'), cs(5, 'Inglés Avanzado', 'Ms. Davidson', 'primary')],
  // 14: Mié 15
  [cs(0, 'Geografía', 'Prof. Miller', 'tertiary'), cs(1, 'Inglés', 'Ms. Davidson', 'secondary'), cs(2, 'Historia del Arte', 'J. Estévez', 'secondary'), cs(3, 'Ciencias Nat.', 'Prof. Ramírez', 'tertiary'), cs(4, 'Matemáticas', 'Prof. García', 'primary'), null],
  // 15: Jue 16
  [cs(0, 'Inglés', 'Ms. Davidson', 'secondary'), cs(1, 'Ciencias Comp.', 'Tech Mentor', 'primary'), cs(2, 'Química Org.', 'Dra. Herrera', 'tertiary'), cs(3, 'Economía', 'Mtra. Lara', 'tertiary'), cs(4, 'Taller Robótica', 'Ing. Morales', 'primary'), cs(5, 'Programación', 'Ing. Castro', 'primary')],
  // 16: Vie 17
  [cs(0, 'Matemáticas', 'Prof. García', 'primary'), cs(1, 'Arte Digital', 'Prof. Torres', 'secondary'), cs(2, 'Historia', 'Prof. Romero', 'secondary'), cs(3, 'Música', 'Mtra. Vega', 'secondary'), null, null],
  // 17: Sáb 18
  [null, null, null, null, null, null],
  // 18: Dom 19
  [null, null, null, null, null, null],
  // 19: Lun 20
  [cs(0, 'Español', 'Mtra. Palma', 'secondary'), cs(1, 'Física', 'Dr. Vance', 'primary'), cs(2, 'Biología Moderna', 'Prof. Thorne', 'tertiary'), cs(3, 'Historia', 'Prof. Romero', 'secondary'), cs(4, 'Programación Web', 'Ing. Castro', 'primary'), cs(5, 'Debate', 'Mtra. Cruz', 'secondary')],
  // 20: Mar 21
  [cs(0, 'Física', 'Dr. Vance', 'primary'), cs(1, 'Matemáticas', 'Prof. García', 'primary'), cs(2, 'Inglés', 'Ms. Davidson', 'secondary'), cs(3, 'Ciencias Nat.', 'Prof. Ramírez', 'tertiary'), cs(4, 'Arte Digital', 'Prof. Torres', 'secondary'), null],
  // 21: Mié 22
  [cs(0, 'Matemáticas', 'Prof. García', 'primary'), cs(1, 'Español', 'Mtra. Palma', 'secondary'), cs(2, 'Química', 'Dra. Herrera', 'tertiary'), cs(3, 'Geografía', 'Prof. Miller', 'tertiary'), cs(4, 'Robótica', 'Ing. Morales', 'primary'), cs(5, 'Inglés', 'Ms. Davidson', 'secondary')],
  // 22: Jue 23
  [cs(0, 'Inglés', 'Ms. Davidson', 'secondary'), cs(1, 'Física', 'Dr. Vance', 'primary'), cs(2, 'Ciencias Nat.', 'Prof. Ramírez', 'tertiary'), cs(3, 'Álgebra', 'Prof. García', 'primary'), cs(4, 'Música', 'Mtra. Vega', 'secondary'), cs(5, 'Economía', 'Mtra. Lara', 'tertiary')],
  // 23: Vie 24
  [cs(0, 'Biología', 'Prof. Thorne', 'tertiary'), cs(1, 'Arte Digital', 'Prof. Torres', 'secondary'), cs(2, 'Historia', 'Prof. Romero', 'secondary'), cs(3, 'Debate', 'Mtra. Cruz', 'secondary'), null, null],
  // 24: Sáb 25
  [null, null, null, null, null, null],
  // 25: Dom 26
  [null, null, null, null, null, null],
  // 26: Lun 27
  [cs(0, 'Matemáticas', 'Prof. García', 'primary'), cs(1, 'Ciencias Nat.', 'Prof. Ramírez', 'tertiary'), cs(2, 'Inglés', 'Ms. Davidson', 'secondary'), cs(3, 'Economía', 'Mtra. Lara', 'tertiary'), cs(4, 'Programación', 'Ing. Castro', 'primary'), cs(5, 'Debate', 'Mtra. Cruz', 'secondary')],
  // 27: Mar 28
  [cs(0, 'Física', 'Dr. Vance', 'primary'), cs(1, 'Español', 'Mtra. Palma', 'secondary'), cs(2, 'Biología', 'Prof. Thorne', 'tertiary'), cs(3, 'Historia', 'Prof. Romero', 'secondary'), cs(4, 'Arte Digital', 'Prof. Torres', 'secondary'), cs(5, 'Robótica', 'Ing. Morales', 'primary')],
  // 28: Mié 29
  [cs(0, 'Geografía', 'Prof. Miller', 'tertiary'), cs(1, 'Inglés', 'Ms. Davidson', 'secondary'), cs(2, 'Química', 'Dra. Herrera', 'tertiary'), cs(3, 'Matemáticas', 'Prof. García', 'primary'), cs(4, 'Música', 'Mtra. Vega', 'secondary'), null],
  // 29: Jue 30
  [cs(0, 'Inglés', 'Ms. Davidson', 'secondary'), cs(1, 'Física', 'Dr. Vance', 'primary'), cs(2, 'Historia del Arte', 'J. Estévez', 'secondary'), cs(3, 'Ciencias Nat.', 'Prof. Ramírez', 'tertiary'), cs(4, 'Programación', 'Ing. Castro', 'primary'), cs(5, 'Debate', 'Mtra. Cruz', 'secondary')],
]

// Transponer: schedule[slotIdx][dayIdx]
const schedule: (Course | null)[][] = Array.from({ length: 6 }, (_, slotIdx) =>
  daySchedules.map(day => day[slotIdx] ?? null)
)

const timeLabels = ['07:30 AM', '09:15 AM', '11:30 AM', '13:30 PM', '15:15 PM', '17:00 PM']

const colorMap: Record<CourseColor, { border: string; label: string; hover: string }> = {
  primary: { border: 'border-primary', label: 'text-primary', hover: 'group-hover:text-primary' },
  secondary: { border: 'border-secondary', label: 'text-secondary', hover: 'group-hover:text-secondary' },
  tertiary: { border: 'border-tertiary', label: 'text-tertiary', hover: 'group-hover:text-tertiary' },
}

type ScheduleView = 'weekly' | 'monthly'
type MonthlyTone = 'primary' | 'secondary' | 'tertiary' | 'purple' | 'rose' | 'teal'

interface MonthlyCalendarCell {
  date: number
  inCurrentMonth: boolean
  isFocusDay?: boolean
}

interface MonthlyEvent {
  name: string
  tone: MonthlyTone
}

interface DailyAgendaItem {
  time: string
  name: string
  teacher: string
  room: string
  icon: string
  tone: MonthlyTone
  dashed?: boolean
}

const MONTHLY_DAY_HEADERS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']
const MONTHLY_MONTH_LABEL = 'Octubre 2023'

const monthlyCalendarCells: MonthlyCalendarCell[] = (() => {
  const year = 2023
  const month = 9
  const firstDay = new Date(year, month, 1)
  const startOffset = (firstDay.getDay() + 6) % 7
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const daysInPrevMonth = new Date(year, month, 0).getDate()
  const cells: MonthlyCalendarCell[] = []

  for (let idx = 0; idx < 42; idx += 1) {
    if (idx < startOffset) {
      cells.push({ date: daysInPrevMonth - startOffset + idx + 1, inCurrentMonth: false })
      continue
    }

    const day = idx - startOffset + 1
    if (day <= daysInMonth) {
      cells.push({ date: day, inCurrentMonth: true, isFocusDay: day === 10 })
      continue
    }

    cells.push({ date: day - daysInMonth, inCurrentMonth: false })
  }

  return cells
})()

const monthlyEventsByDay: Record<number, MonthlyEvent[]> = {
  2: [
    { name: 'Matemáticas', tone: 'primary' },
    { name: 'Física', tone: 'secondary' },
  ],
  6: [{ name: 'Receso', tone: 'tertiary' }],
  10: [
    { name: 'Matemáticas', tone: 'primary' },
    { name: 'Física', tone: 'secondary' },
    { name: 'Arte', tone: 'purple' },
  ],
  14: [{ name: 'Literatura', tone: 'rose' }],
  17: [{ name: 'Biología', tone: 'teal' }],
  21: [{ name: 'Proyecto Ciencias', tone: 'primary' }],
}

const monthlyMoreEventsByDay: Partial<Record<number, string>> = {
  10: '+4 más',
}

const monthlyEventToneMap: Record<MonthlyTone, { chip: string; dot: string; text: string }> = {
  primary: {
    chip: 'bg-blue-50 border border-blue-100',
    dot: 'bg-primary',
    text: 'text-primary',
  },
  secondary: {
    chip: 'bg-orange-50 border border-orange-100',
    dot: 'bg-secondary',
    text: 'text-secondary',
  },
  tertiary: {
    chip: 'bg-green-50 border border-green-100',
    dot: 'bg-tertiary',
    text: 'text-tertiary',
  },
  purple: {
    chip: 'bg-violet-50 border border-violet-100',
    dot: 'bg-violet-600',
    text: 'text-violet-600',
  },
  rose: {
    chip: 'bg-rose-50 border border-rose-100',
    dot: 'bg-rose-600',
    text: 'text-rose-600',
  },
  teal: {
    chip: 'bg-teal-50 border border-teal-100',
    dot: 'bg-teal-600',
    text: 'text-teal-600',
  },
}

const monthlyAgendaToneMap: Record<MonthlyTone, { card: string; title: string }> = {
  primary: {
    card: 'bg-blue-50/70 border border-blue-100',
    title: 'text-primary',
  },
  secondary: {
    card: 'bg-orange-50/70 border border-orange-100',
    title: 'text-secondary-dim',
  },
  tertiary: {
    card: 'bg-green-50/70 border border-green-100',
    title: 'text-tertiary',
  },
  purple: {
    card: 'bg-violet-50/70 border border-violet-100',
    title: 'text-violet-600',
  },
  rose: {
    card: 'bg-rose-50/70 border border-rose-100',
    title: 'text-rose-600',
  },
  teal: {
    card: 'bg-teal-50/70 border border-teal-100',
    title: 'text-teal-600',
  },
}

const monthlyAgenda: DailyAgendaItem[] = [
  { time: '08:00', name: 'Matemáticas', teacher: 'Prof. García', room: 'Aula 302', icon: 'functions', tone: 'primary' },
  { time: '09:30', name: 'Física', teacher: 'Dra. Méndez', room: 'Lab. 1', icon: 'science', tone: 'secondary' },
  { time: '11:00', name: 'Arte Digital', teacher: 'Mtro. Soto', room: 'Taller B', icon: 'palette', tone: 'purple' },
  { time: '12:30', name: 'Receso', teacher: '', room: 'Patio Principal', icon: 'coffee', tone: 'tertiary', dashed: true },
  { time: '13:30', name: 'Literatura', teacher: 'Prof. Elena', room: 'Aula 105', icon: 'menu_book', tone: 'rose' },
  { time: '15:00', name: 'Biología', teacher: 'Dr. Ramos', room: 'Lab. Bio', icon: 'biotech', tone: 'teal' },
  { time: '16:30', name: 'Historia', teacher: 'Prof. Marcos', room: 'Aula 201', icon: 'history_edu', tone: 'secondary' },
]

// Columna de horas fija (72 px) + 30 días (190 px c/u)
const GRID = 'grid grid-cols-[72px_repeat(30,190px)]'

export default function HorarioPage() {
  const dragRef = useRef<HTMLDivElement>(null)
  const headersRef = useRef<HTMLDivElement>(null)
  const [dragging, setDragging] = useState(false)
  const [view, setView] = useState<ScheduleView>('weekly')
  const startX = useRef(0)
  const scrollLeft = useRef(0)
  const isWeeklyView = view === 'weekly'

  const onMouseDown = (e: React.MouseEvent) => {
    setDragging(true)
    startX.current = e.pageX - (dragRef.current?.offsetLeft ?? 0)
    scrollLeft.current = dragRef.current?.scrollLeft ?? 0
  }

  const onMouseUp = () => setDragging(false)
  const onMouseLeave = () => setDragging(false)

  const onMouseMove = (e: React.MouseEvent) => {
    if (!dragging || !dragRef.current) return
    e.preventDefault()
    const x = e.pageX - dragRef.current.offsetLeft
    dragRef.current.scrollLeft = scrollLeft.current - (x - startX.current)
  }

  // Sincroniza el scroll horizontal de la cabecera con el cuerpo,
  // y mantiene la columna de horas fija horizontalmente
  const handleScroll = () => {
    if (!dragRef.current) return
    const sl = dragRef.current.scrollLeft

    if (headersRef.current) headersRef.current.scrollLeft = sl

    dragRef.current.querySelectorAll<HTMLElement>('.time-cell').forEach(el => {
      el.style.transform = `translateX(${sl}px)`
    })

    if (headersRef.current) {
      headersRef.current.querySelectorAll<HTMLElement>('.time-cell').forEach(el => {
        el.style.transform = `translateX(${sl}px)`
      })
    }
  }

  return (
    <div className="bg-background text-on-background h-screen flex overflow-hidden">
      <Sidebar />

      <div className="flex-1 min-w-0 min-h-0 overflow-hidden">
        <main className="h-full min-h-0 overflow-y-auto overscroll-contain">
          <div className="h-16 w-full">
            <TopNavBar />
          </div>

        

        <section className="p-8 max-w-[1440px] mx-auto w-full">
          <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-on-background mb-2">
                {isWeeklyView ? 'Horario Semanal' : 'Horario Mensual'}
              </h1>
              <p className="text-on-surface-variant flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">
                  {isWeeklyView ? 'auto_awesome' : 'calendar_month'}
                </span>
                {isWeeklyView
                  ? 'Tienes 4 clases hoy. ¡No olvides tu proyecto de Física!'
                  : 'Vista completa del mes con agenda diaria, metas y progreso de estudio.'}
              </p>
            </div>
            <div className="flex bg-surface-container-low p-1.5 rounded-full">
              <button
                aria-pressed={isWeeklyView}
                className={`px-6 py-2 rounded-full text-sm font-bold transition-all ${
                  isWeeklyView
                    ? 'bg-white shadow-sm text-primary'
                    : 'text-on-surface-variant hover:text-primary'
                }`}
                onClick={() => setView('weekly')}
                type="button"
              >
                Semanal
              </button>
              <button
                aria-pressed={!isWeeklyView}
                className={`px-6 py-2 rounded-full text-sm font-bold transition-all ${
                  isWeeklyView
                    ? 'text-on-surface-variant hover:text-primary'
                    : 'bg-white shadow-sm text-primary'
                }`}
                onClick={() => setView('monthly')}
                type="button"
              >
                Mensual
              </button>
            </div>
          </div>

          {isWeeklyView ? (
            <>
              <div className="rounded-2xl border border-outline-variant/10 shadow-sm overflow-hidden flex flex-col" style={{ maxHeight: '620px' }}>
                <div
                  ref={headersRef}
                  className="shrink-0 bg-surface-container"
                  style={{ overflowX: 'hidden', scrollbarWidth: 'none', msOverflowStyle: 'none' } as React.CSSProperties}
                >
                  <div className={`${GRID} gap-px`}>
                    <div className="time-cell bg-surface-container-low py-4 px-2 will-change-transform" />
                    {days.map(({ day, date, isToday, dimmed }) => (
                      <div
                        key={date}
                        className={`py-4 px-2 text-center ${
                          isToday ? 'bg-primary/10 ring-inset ring-1 ring-primary' : 'bg-surface-container-low'
                        } ${dimmed ? 'opacity-50' : ''}`}
                      >
                        <span className={`block text-[10px] font-bold uppercase tracking-widest ${isToday ? 'text-primary' : 'text-slate-500'}`}>{day}</span>
                        <span className={`text-xl font-bold ${isToday ? 'text-primary' : ''}`}>{date}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div
                  ref={dragRef}
                  onMouseDown={onMouseDown}
                  onMouseUp={onMouseUp}
                  onMouseLeave={onMouseLeave}
                  onMouseMove={onMouseMove}
                  onScroll={handleScroll}
                  className="flex-1 bg-surface-container-lowest"
                  style={{
                    overflow: 'auto',
                    scrollbarWidth: 'none',
                    msOverflowStyle: 'none',
                    cursor: dragging ? 'grabbing' : 'grab',
                    userSelect: 'none',
                  } as React.CSSProperties}
                >
                  {schedule.map((row, rowIdx) => (
                    <div key={rowIdx}>
                      {rowIdx === 2 && (
                        <div className={`${GRID} gap-px bg-surface-container`}>
                          <div className="time-cell bg-surface-container-lowest px-2 py-3 flex items-center justify-end relative z-20 will-change-transform">
                            <span className="text-[10px] font-bold text-secondary text-right leading-tight">11:00<br/>AM</span>
                          </div>
                          <div style={{ gridColumn: 'span 30' }} className="bg-background px-4 py-2 flex items-center gap-3">
                            <div className="flex-1 flex items-center gap-3 bg-secondary/5 border border-dashed border-secondary/30 rounded-md px-4 py-2.5">
                              <span className="material-symbols-outlined text-secondary text-lg">free_breakfast</span>
                              <span className="text-xs font-bold text-secondary">Receso · 11:00 – 11:30</span>
                              <span className="ml-auto text-[10px] text-secondary/50 font-medium">30 min</span>
                            </div>
                          </div>
                        </div>
                      )}

                      {rowIdx === 3 && (
                        <div className={`${GRID} gap-px bg-surface-container`}>
                          <div className="time-cell bg-surface-container-lowest px-2 py-3 flex items-center justify-end relative z-20 will-change-transform">
                            <span className="text-[10px] font-bold text-tertiary text-right leading-tight">13:00<br/>PM</span>
                          </div>
                          <div style={{ gridColumn: 'span 30' }} className="bg-background px-4 py-2 flex items-center gap-3">
                            <div className="flex-1 flex items-center gap-3 bg-tertiary/5 border border-dashed border-tertiary/30 rounded-md px-4 py-2.5">
                              <span className="material-symbols-outlined text-tertiary text-lg">restaurant</span>
                              <span className="text-xs font-bold text-tertiary">Almuerzo · 13:00 – 13:30</span>
                              <span className="ml-auto text-[10px] text-tertiary/50 font-medium">30 min</span>
                            </div>
                          </div>
                        </div>
                      )}

                      <div className={`${GRID} gap-px bg-surface-container`}>
                        <div className="time-cell bg-surface-container-lowest px-2 py-4 flex items-start justify-end relative z-20 will-change-transform">
                          <span className="text-[10px] font-bold text-slate-400 text-right leading-tight">
                            {timeLabels[rowIdx]}
                          </span>
                        </div>

                        {row.map((course, dayIdx) => (
                          <div
                            key={dayIdx}
                            className={`bg-background p-2 min-h-[110px] ${days[dayIdx].dimmed ? 'opacity-40' : ''}`}
                          >
                            {course ? (
                              course.active ? (
                                <div className="bg-primary text-on-primary p-4 rounded-md shadow-xl shadow-primary/20 h-full cursor-pointer relative overflow-hidden group">
                                  <div className="absolute -right-3 -bottom-3 opacity-20 group-hover:scale-110 transition-transform">
                                    <span className="material-symbols-outlined text-6xl">calculate</span>
                                  </div>
                                  <span className="text-[9px] font-bold text-on-primary/70 uppercase block mb-1">{course.time}</span>
                                  <h4 className="font-bold text-sm mb-1">{course.name}</h4>
                                  <p className="text-[10px] text-on-primary/70 flex items-center gap-1">
                                    <span className="material-symbols-outlined text-xs" style={{ fontVariationSettings: "'FILL' 1" }}>person</span>
                                    {course.teacher}
                                  </p>
                                  <div className="mt-3">
                                    <button className="w-full bg-white/20 hover:bg-white/30 py-1 rounded-md text-[9px] font-bold" type="button">
                                      Unirse al Stream
                                    </button>
                                  </div>
                                  <div className="absolute top-2 right-2">
                                    <span className="text-[8px] font-bold bg-error text-white px-1.5 py-0.5 rounded-full">EN VIVO</span>
                                  </div>
                                </div>
                              ) : (
                                <div className={`bg-surface-container-lowest p-4 rounded-md border-l-4 ${colorMap[course.color].border} hover:shadow-lg transition-all cursor-pointer group h-full`}>
                                  <span className={`text-[9px] font-bold ${colorMap[course.color].label} uppercase block mb-1`}>{course.time}</span>
                                  <h4 className={`font-bold text-sm text-on-background ${colorMap[course.color].hover} transition-colors mb-1`}>{course.name}</h4>
                                  <p className="text-[10px] text-on-surface-variant flex items-center gap-1">
                                    <span className="material-symbols-outlined text-xs">person</span>
                                    {course.teacher}
                                  </p>
                                </div>
                              )
                            ) : (
                              <div className="h-full rounded-md border border-dashed border-outline-variant/20" />
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6 pb-20">
                <div className="md:col-span-2 bg-gradient-to-br from-primary to-primary-dim p-8 rounded-2xl relative overflow-hidden flex items-center">
                  <div className="relative z-10 max-w-md">
                    <h2 className="text-2xl font-bold text-on-primary mb-2">¡Lo estás haciendo genial, Carlos!</h2>
                    <p className="text-on-primary/80 mb-6">Completaste el 85% de tus metas de estudio mensuales. ¡Sigue así para desbloquear la insignia "Guerrero del Mes"!</p>
                    <button className="bg-surface-container-lowest text-primary px-6 py-2 rounded-full font-bold hover:scale-105 transition-transform shadow-lg" type="button">Ver Recompensas</button>
                  </div>
                  <div className="absolute right-0 bottom-0 top-0 w-1/3 hidden lg:block">
                    <img
                      alt="Motivación"
                      className="h-full w-full object-cover mix-blend-overlay opacity-50"
                      src="https://lh3.googleusercontent.com/aida-public/AB6AXuDCkq77aXdguEPlchwiNMFSLTYOCSvlCOLtSmdoQvFBrG_zFtgZlGVk0J64EZRJSWTQfNbPU6WlLDGrsawpzri4aZf1mKw2o7RRwXNdVTpB7L3KIMVdPE9JNqfXhu1M5MBNZnbFaQhBoHEBOcwmGTHUduyKGTkpaJZc9-jUb1kLP2eSS-HQYFzRvhw1XK3pSPNdbBb77u-gSIieYaDCock9Ag86u-kpPtn4cHy_TXBDEagUeKFprkdF0SDIxplgVXWjIo4x-O2OAa0_"
                    />
                  </div>
                </div>

                <div className="bg-surface-container-lowest p-8 rounded-2xl shadow-xl shadow-blue-900/5 flex flex-col justify-center">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-bold text-on-background">Tiempo de Estudio</h3>
                    <span className="material-symbols-outlined text-secondary">timer</span>
                  </div>
                  <div className="text-4xl font-extrabold text-primary mb-1">
                    98.5<span className="text-lg font-bold text-slate-400 ml-1">hrs</span>
                  </div>
                  <p className="text-xs text-on-surface-variant mb-6">Este mes vs. mes pasado +18%</p>
                  <div className="w-full bg-surface-container-low h-2 rounded-full overflow-hidden">
                    <div className="bg-primary h-full rounded-full" style={{ width: '85%' }}></div>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="pb-20">
              <div className="grid grid-cols-12 gap-6 lg:gap-8">
                <div className="col-span-12 xl:col-span-8">
                  <div className="bg-surface-container-lowest rounded-2xl overflow-hidden shadow-sm border border-surface-container-low">
                    <div className="flex items-center justify-between p-6 border-b border-surface-container">
                      <div className="flex items-center gap-4">
                        <h2 className="text-xl font-bold">{MONTHLY_MONTH_LABEL}</h2>
                        <div className="flex gap-1">
                          <button className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-surface-container-low transition-all" type="button">
                            <span className="material-symbols-outlined text-sm">chevron_left</span>
                          </button>
                          <button className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-surface-container-low transition-all" type="button">
                            <span className="material-symbols-outlined text-sm">chevron_right</span>
                          </button>
                        </div>
                      </div>
                      <button className="flex items-center gap-2 text-primary font-bold text-sm bg-blue-50 px-4 py-1.5 rounded-full" type="button">
                        <span className="material-symbols-outlined">today</span>
                        Hoy
                      </button>
                    </div>

                    <div className="grid grid-cols-7 text-center">
                      {MONTHLY_DAY_HEADERS.map(dayName => (
                        <div
                          key={dayName}
                          className="py-3 text-[10px] font-extrabold text-outline-variant uppercase tracking-widest border-b border-surface-container-low bg-surface-container-lowest"
                        >
                          {dayName}
                        </div>
                      ))}

                      {monthlyCalendarCells.map((cell, idx) => {
                        const events = cell.inCurrentMonth ? (monthlyEventsByDay[cell.date] ?? []) : []
                        const extraLabel = cell.inCurrentMonth ? monthlyMoreEventsByDay[cell.date] : undefined
                        const hasRightBorder = idx % 7 !== 6
                        const hasBottomBorder = idx < 35

                        return (
                          <div
                            key={`${cell.date}-${idx}`}
                            className={`min-h-[108px] p-2 transition-colors hover:bg-primary/5 ${
                              hasRightBorder ? 'border-r border-surface-container-low' : ''
                            } ${
                              hasBottomBorder ? 'border-b border-surface-container-low' : ''
                            } ${
                              !cell.inCurrentMonth ? 'text-outline-variant/40' : ''
                            } ${
                              cell.isFocusDay ? 'bg-primary/5 ring-1 ring-inset ring-primary/20' : ''
                            }`}
                          >
                            <div className="flex justify-between items-center mb-1">
                              {cell.isFocusDay ? (
                                <span className="flex items-center justify-center w-5 h-5 bg-primary text-white rounded-full text-[10px] font-bold">
                                  {cell.date}
                                </span>
                              ) : (
                                <span className={`text-xs font-bold ${cell.inCurrentMonth ? 'text-on-surface/70' : 'text-outline-variant/40'}`}>
                                  {cell.date}
                                </span>
                              )}
                            </div>

                            {events.length > 0 && (
                              <div className="flex flex-col gap-1 text-left">
                                {events.map(event => {
                                  const tone = monthlyEventToneMap[event.tone]
                                  return (
                                    <div key={`${cell.date}-${event.name}`} className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full ${tone.chip}`}>
                                      <div className={`w-1.5 h-1.5 rounded-full ${tone.dot}`}></div>
                                      <span className={`text-[9px] font-bold truncate ${tone.text}`}>{event.name}</span>
                                    </div>
                                  )
                                })}
                                {extraLabel && (
                                  <div className="mt-0.5 text-center">
                                    <span className="text-[8px] font-black text-primary uppercase">{extraLabel}</span>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </div>

                <div className="col-span-12 xl:col-span-4 flex flex-col gap-6">
                  <div className="bg-white rounded-2xl shadow-sm border border-surface-container-low overflow-hidden flex flex-col">
                    <div className="p-4 bg-primary text-white flex justify-between items-center">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider opacity-80">Agenda del Día</p>
                        <h3 className="text-lg font-black">Martes, 10 de Octubre</h3>
                      </div>
                      <span className="material-symbols-outlined bg-white/20 p-2 rounded-full">event_note</span>
                    </div>
                    <div className="p-4 space-y-3 max-h-[500px] overflow-y-auto">
                      {monthlyAgenda.map((item, idx) => {
                        const tone = monthlyAgendaToneMap[item.tone]
                        const showConnector = idx < monthlyAgenda.length - 1
                        const subtitle = item.teacher ? `${item.teacher} • ${item.room}` : item.room
                        return (
                          <div className="flex gap-3" key={`${item.time}-${item.name}`}>
                            <div className="flex flex-col items-center shrink-0 w-12">
                              <span className="text-[10px] font-bold text-on-surface-variant">{item.time}</span>
                              {showConnector ? (
                                <div className="w-0.5 flex-1 bg-surface-container-high mt-1 mb-1 rounded-full"></div>
                              ) : (
                                <div className="w-0.5 h-0 mt-1 mb-1"></div>
                              )}
                            </div>
                            <div className={`flex-1 p-3 rounded-lg hover:brightness-[0.98] transition-colors ${item.dashed ? 'bg-green-50/70 border border-dashed border-green-200' : tone.card}`}>
                              <h4 className={`text-xs font-extrabold flex items-center justify-between ${tone.title}`}>
                                {item.name}
                                <span className="material-symbols-outlined text-sm">{item.icon}</span>
                              </h4>
                              <p className="text-[10px] text-on-surface-variant mt-1">{subtitle}</p>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>

                  <div className="bg-white p-5 rounded-2xl shadow-sm border border-surface-container-low">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-xs font-bold text-outline uppercase tracking-wide">Tiempo de Estudio</h3>
                      <span className="text-[10px] font-bold text-tertiary">+12%</span>
                    </div>
                    <div className="flex items-baseline gap-2 mb-4">
                      <span className="text-3xl font-black text-on-surface">32h</span>
                      <span className="text-[10px] text-on-surface-variant">este mes</span>
                    </div>
                    <div className="space-y-3">
                      <div>
                        <div className="flex justify-between text-[9px] font-bold mb-1 uppercase tracking-tighter">
                          <span>Matemáticas</span>
                          <span>75%</span>
                        </div>
                        <div className="h-1.5 w-full bg-primary/10 rounded-full overflow-hidden">
                          <div className="h-full bg-primary rounded-full w-[75%]"></div>
                        </div>
                      </div>
                      <div>
                        <div className="flex justify-between text-[9px] font-bold mb-1 uppercase tracking-tighter">
                          <span>Física</span>
                          <span>40%</span>
                        </div>
                        <div className="h-1.5 w-full bg-secondary-container rounded-full overflow-hidden">
                          <div className="h-full bg-secondary-dim rounded-full w-[40%]"></div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="bg-primary-container/10 p-5 rounded-2xl border border-primary-container/20 relative overflow-hidden">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-xs font-bold text-primary uppercase tracking-wide">Próximas Metas</h3>
                      <span className="material-symbols-outlined text-primary text-lg">flag</span>
                    </div>
                    <div className="space-y-3 relative z-10">
                      <div className="bg-white/80 backdrop-blur p-3 rounded-lg flex items-center gap-3 shadow-sm border border-white">
                        <div className="w-8 h-8 rounded-full bg-tertiary/10 flex items-center justify-center shrink-0">
                          <span className="material-symbols-outlined text-[14px] text-tertiary" style={{ fontVariationSettings: "'FILL' 1" }}>done_all</span>
                        </div>
                        <div>
                          <h4 className="text-[11px] font-bold">Proyecto Ciencias</h4>
                          <p className="text-[9px] text-outline">14 Oct</p>
                        </div>
                      </div>
                    </div>
                    <img
                      alt="Mascota"
                      className="absolute -bottom-4 -right-4 w-20 h-20 object-contain opacity-50 hover:opacity-100 transition-opacity"
                      src="https://lh3.googleusercontent.com/aida-public/AB6AXuARfk9lbj3CAXdJNRGBqD8FRCP6NLoyMUT-vAMQ4HazGIZTWeiz72zFJD9egNxGtP3fy2yyyUVT63S5AGETujlOa-9m7_PQawX6JO1ol9y2EWPyV2BpZL2Vi5QJ57afknRmKXkkcbm5FhXjRM5y9VU-6htImaHKa2rWMbNQAWOypuNuAMsCBUyu_JPhDDNRmcBPlKnvDi09ubQCt0UKc8gHVy064Ka6b75YCu4UOwFGyTCKmATpWdDjITr8c0YDPkOBXd7msGPUrvg-"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-tertiary-container/20 p-3 rounded-lg text-center border border-tertiary-container/20">
                      <p className="text-lg font-black text-on-tertiary-container">85%</p>
                      <p className="text-[8px] uppercase font-bold text-on-tertiary-container/60">Asistencia</p>
                    </div>
                    <div className="bg-secondary-container/20 p-3 rounded-lg text-center border border-secondary-container/20">
                      <p className="text-lg font-black text-on-secondary-container">12</p>
                      <p className="text-[8px] uppercase font-bold text-on-secondary-container/60">Pendientes</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      </main>
      </div>

      <MobileNav />
    </div>
  )
}
