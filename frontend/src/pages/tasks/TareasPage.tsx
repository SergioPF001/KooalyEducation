import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import Sidebar from '../../components/layout/Sidebar'
import TopNavBar from '../../components/layout/TopNavBar'
import MobileNav from '../../components/layout/MobileNav'

interface TaskCard {
  id: string
  subject: string
  subjectColor: string
  title: string
  due: string
}

interface RequirementItem {
  title: string
  detail: string
}

interface TaskDetail {
  id: string
  subject: string
  subjectChipClass: string
  title: string
  teacher: string
  teacherRole: string
  teacherAvatar: string
  dueDate: string
  statusText: string
  statusHint: string
  description: string[]
  requirements: RequirementItem[]
  resourceName: string
  resourceMeta: string
  maxFileSize: string
  acceptedFormat: string
}

const featuredTask: TaskCard = {
  id: 'calculo-avanzado',
  subject: 'Matemáticas',
  subjectColor: 'bg-secondary-container text-on-secondary-container',
  title: 'Cálculo Avanzado: Integración por Partes y Series',
  due: 'Oct 24, 2023',
}

const smallCards: TaskCard[] = [
  {
    id: 'lab-respiracion',
    subject: 'Biología',
    subjectColor: 'bg-tertiary-container text-on-tertiary-container',
    title: 'Informe de Lab: Respiración Celular',
    due: 'Oct 26, 11:59 PM',
  },
  {
    id: 'arte-renacentista',
    subject: 'Historia Universal',
    subjectColor: 'bg-primary-container text-on-primary-container',
    title: 'El Impacto del Arte Renacentista',
    due: 'Oct 28, 08:00 AM',
  },
  {
    id: 'electromagnetismo',
    subject: 'Física',
    subjectColor: 'bg-secondary-container text-on-secondary-container',
    title: 'Problemas de Electromagnetismo',
    due: 'Oct 30, 05:00 PM',
  },
]

const taskDetailsById: Record<string, TaskDetail> = {
  'calculo-avanzado': {
    id: 'calculo-avanzado',
    subject: 'Matemáticas',
    subjectChipClass: 'bg-secondary-container text-on-secondary-container',
    title: 'Cálculo Avanzado: Integración por Partes y Series',
    teacher: 'Prof. Elena Martínez',
    teacherRole: 'Docente de Matemáticas Aplicadas',
    teacherAvatar: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDRTx-1JG7cSOvyZlI0IluB6hCl4Jo4tfrG61CzI83P-jd-fKJ0ni8u3qpCQ0r9DvsXaedyAdqY3L8qcFFviT8H8OqQ-sB8HrJ_fH-X0h7vWb2sePoWkxldZ6fYpH38jN-as44F4AuB9OVFBnsc6hv5M3pKMht46t5Ztu1VGn7aLvlE9tQWxVnhWOx7S-pOxoN6Up97p2ge0MOtbWqM4TJvGKjYu-iAiMWVpUjVMq8Ks3WUqPG2n1CjTXqPkQZhCwodphzpHRlSEQ_u',
    dueDate: '25 Octubre, 11:59 PM',
    statusText: 'Estado: Pendiente',
    statusHint: 'Aún tienes tiempo para completar el desarrollo con todos los pasos.',
    description: [
      'Resuelve los problemas del capítulo 4 y justifica cada transformación algebraica para validar el razonamiento.',
      'Incluye al menos dos ejercicios resueltos con representación gráfica y una breve reflexión final sobre los errores más comunes.',
    ],
    requirements: [
      {
        title: 'Resolver ejercicios 4.1 a 4.5',
        detail: 'Muestra procedimiento completo para cada punto.',
      },
      {
        title: 'Agregar 2 gráficas comparativas',
        detail: 'Usa escala correcta y etiqueta ejes claramente.',
      },
      {
        title: 'Subir informe en PDF',
        detail: 'Mínimo 2 páginas y máximo 6 páginas.',
      },
    ],
    resourceName: 'Guía de Integración y Series.pdf',
    resourceMeta: 'Documento de apoyo • 2.1 MB',
    maxFileSize: '10MB',
    acceptedFormat: 'PDF',
  },
  'lab-respiracion': {
    id: 'lab-respiracion',
    subject: 'Biología',
    subjectChipClass: 'bg-tertiary-container text-on-tertiary-container',
    title: 'Informe de Lab: Respiración Celular',
    teacher: 'Dra. Andrea Morales',
    teacherRole: 'Docente de Biología',
    teacherAvatar: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDPH7Y2M1YVY7oFKXPNRbzLrJUSiw0wiLjQWal1tRIQJOvSWxQAbT8m_daHzuohbuRWGv8EXOqUxwqAZ7_NgDrYny-ug8YYn5qfnh1jULXaRo-LhEzG7wlv4UDLyQgf9GaT5K9imRYXW0SEW1pYCTVdLcutFSnu5BNThK79lpRjWwQJUS_hG8vSViNwBMcyk-hkIt3TuwMRSDGbJ3dPqH76ltilcG3pQaXIfLuCjYycaGUBdSy0GCDmhbWm1cNfd_StijOt9gFhRdOd',
    dueDate: '26 Octubre, 11:59 PM',
    statusText: 'Estado: Pendiente',
    statusHint: 'Recuerda adjuntar evidencia de laboratorio y conclusiones.',
    description: [
      'Analiza cómo influye la temperatura en la respiración celular durante la práctica guiada de laboratorio.',
      'Debes comparar dos condiciones experimentales y justificar tus conclusiones con datos obtenidos.',
    ],
    requirements: [
      {
        title: 'Registrar variables del experimento',
        detail: 'Presenta tabla con valores iniciales y finales.',
      },
      {
        title: 'Incluir fotografías o capturas',
        detail: 'Al menos 2 evidencias del procedimiento.',
      },
      {
        title: 'Entregar conclusiones en PDF',
        detail: 'Máximo 4 páginas incluyendo anexos.',
      },
    ],
    resourceName: 'Plantilla de Reporte de Laboratorio.pdf',
    resourceMeta: 'Formato editable • 1.2 MB',
    maxFileSize: '10MB',
    acceptedFormat: 'PDF',
  },
  'arte-renacentista': {
    id: 'arte-renacentista',
    subject: 'Historia Universal',
    subjectChipClass: 'bg-primary-container text-on-primary-container',
    title: 'El Impacto del Arte Renacentista',
    teacher: 'Prof. Mateo Rivas',
    teacherRole: 'Docente de Historia',
    teacherAvatar: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDRTx-1JG7cSOvyZlI0IluB6hCl4Jo4tfrG61CzI83P-jd-fKJ0ni8u3qpCQ0r9DvsXaedyAdqY3L8qcFFviT8H8OqQ-sB8HrJ_fH-X0h7vWb2sePoWkxldZ6fYpH38jN-as44F4AuB9OVFBnsc6hv5M3pKMht46t5Ztu1VGn7aLvlE9tQWxVnhWOx7S-pOxoN6Up97p2ge0MOtbWqM4TJvGKjYu-iAiMWVpUjVMq8Ks3WUqPG2n1CjTXqPkQZhCwodphzpHRlSEQ_u',
    dueDate: '28 Octubre, 08:00 AM',
    statusText: 'Estado: Pendiente',
    statusHint: 'Puedes enriquecer tu análisis con una línea de tiempo visual.',
    description: [
      'Investiga el impacto social del Renacimiento en dos regiones de Europa y contrasta estilos artísticos.',
      'Incluye un enfoque crítico sobre cómo cambió la representación del ser humano en el arte.',
    ],
    requirements: [
      {
        title: 'Comparar 2 obras representativas',
        detail: 'Incluye contexto histórico y técnica usada.',
      },
      {
        title: 'Agregar línea de tiempo breve',
        detail: 'Señala al menos 4 hitos del periodo.',
      },
      {
        title: 'Entregar ensayo en PDF',
        detail: 'Entre 700 y 1000 palabras.',
      },
    ],
    resourceName: 'Lecturas Base del Renacimiento.pdf',
    resourceMeta: 'Compendio • 3.0 MB',
    maxFileSize: '10MB',
    acceptedFormat: 'PDF',
  },
  'electromagnetismo': {
    id: 'electromagnetismo',
    subject: 'Física',
    subjectChipClass: 'bg-secondary-container text-on-secondary-container',
    title: 'Problemas de Electromagnetismo',
    teacher: 'Ing. Rafael Núñez',
    teacherRole: 'Docente de Física',
    teacherAvatar: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDPH7Y2M1YVY7oFKXPNRbzLrJUSiw0wiLjQWal1tRIQJOvSWxQAbT8m_daHzuohbuRWGv8EXOqUxwqAZ7_NgDrYny-ug8YYn5qfnh1jULXaRo-LhEzG7wlv4UDLyQgf9GaT5K9imRYXW0SEW1pYCTVdLcutFSnu5BNThK79lpRjWwQJUS_hG8vSViNwBMcyk-hkIt3TuwMRSDGbJ3dPqH76ltilcG3pQaXIfLuCjYycaGUBdSy0GCDmhbWm1cNfd_StijOt9gFhRdOd',
    dueDate: '30 Octubre, 05:00 PM',
    statusText: 'Estado: Pendiente',
    statusHint: 'No olvides incluir unidades y verificación dimensional.',
    description: [
      'Resuelve la guía de campos eléctricos y magnéticos aplicando leyes de Gauss y Faraday según corresponda.',
      'Justifica cada ecuación con una breve explicación conceptual antes de desarrollar cálculos.',
    ],
    requirements: [
      {
        title: 'Resolver 8 problemas obligatorios',
        detail: 'Se evaluará procedimiento y resultado final.',
      },
      {
        title: 'Incluir 1 problema de reto',
        detail: 'Escoge uno adicional y explica por qué lo elegiste.',
      },
      {
        title: 'Subir archivo PDF final',
        detail: 'Máximo 5 páginas con portada incluida.',
      },
    ],
    resourceName: 'Guía de Electromagnetismo.pdf',
    resourceMeta: 'Material del módulo • 2.7 MB',
    maxFileSize: '10MB',
    acceptedFormat: 'PDF',
  },
}

const formatFileSize = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`
  const kb = bytes / 1024
  if (kb < 1024) return `${kb.toFixed(1)} KB`
  return `${(kb / 1024).toFixed(1)} MB`
}

export default function TareasPage() {
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null)
  const [uploadedFile, setUploadedFile] = useState<File | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const detailsSectionRef = useRef<HTMLElement>(null)

  const selectedTask = selectedTaskId ? taskDetailsById[selectedTaskId] : null

  useEffect(() => {
    setUploadedFile(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }, [selectedTaskId])

  useEffect(() => {
    if (selectedTaskId && detailsSectionRef.current) {
      detailsSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [selectedTaskId])

  const openTaskDetails = (taskId: string) => {
    setSelectedTaskId(taskId)
  }

  const closeTaskDetails = () => {
    setSelectedTaskId(null)
  }

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null
    setUploadedFile(file)
  }

  const handleAttachClick = () => {
    fileInputRef.current?.click()
  }

  return (
    <div className="bg-background text-on-background h-screen flex overflow-hidden">

      <Sidebar />

      <div className="flex-1 min-w-0 min-h-0 overflow-hidden">
        <main className="h-full min-h-0 overflow-y-auto overscroll-contain">
          <div className="h-16 w-full">
            <TopNavBar />
          </div>


        

        <div className="p-8 max-w-[1440px] mx-auto">

          {/* Page Header */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div>
              <h1 className="text-[1.75rem] font-semibold tracking-tight text-on-background mb-2">Mis Tareas</h1>
              <p className="text-on-surface-variant max-w-md">
                Lleva el control de tu trayectoria académica. Tienes{' '}
                <span className="text-primary font-bold">4 tareas pendientes</span> para esta semana.
              </p>
            </div>

            {/* Weekly Progress Card */}
            <div className="bg-surface-container-lowest p-6 rounded-2xl shadow-sm border border-outline-variant/10 min-w-[300px]">
              <div className="flex justify-between items-center mb-4">
                <span className="text-sm font-bold tracking-tight text-on-background uppercase">Progreso Semanal</span>
                <span className="text-sm font-bold text-tertiary">65% Listo</span>
              </div>
              <div className="h-3 w-full bg-tertiary/10 rounded-full overflow-hidden">
                <div className="h-full bg-tertiary rounded-full" style={{ width: '65%', boxShadow: '0 0 12px rgba(0,107,27,0.3)' }}></div>
              </div>
              <p className="text-[0.75rem] text-on-surface-variant mt-3 flex items-center gap-1">
                <span className="material-symbols-outlined text-base">trending_up</span>
                2% más que la semana pasada
              </p>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex gap-4 mb-8">
            <button className="px-6 py-2.5 rounded-full bg-primary text-on-primary text-sm font-bold shadow-lg shadow-primary/20 transition-all active:scale-95" type="button">Pendientes</button>
            <button className="px-6 py-2.5 rounded-full bg-surface-container-low text-on-surface-variant text-sm font-medium hover:bg-surface-container-high transition-all" type="button">Próximas</button>
            <button className="px-6 py-2.5 rounded-full bg-surface-container-low text-on-surface-variant text-sm font-medium hover:bg-surface-container-high transition-all" type="button">Completadas</button>
          </div>

          {/* Bento Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

            {/* Featured Assignment Card */}
            <div className="lg:col-span-8 bg-surface-container-lowest rounded-2xl p-8 shadow-sm border border-outline-variant/5 relative overflow-hidden group hover:shadow-xl hover:shadow-blue-900/5 transition-all duration-300">
              <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-bl-full -mr-8 -mt-8 transition-transform group-hover:scale-110"></div>
              <div className="flex flex-col h-full">
                <div className="flex items-center gap-3 mb-6">
                  <span className="bg-secondary-container text-on-secondary-container px-3 py-1 rounded-full text-xs font-bold">{featuredTask.subject}</span>
                  <span className="text-error text-xs font-bold flex items-center gap-1">
                    <span className="material-symbols-outlined text-base" style={{ fontVariationSettings: "'FILL' 1" }}>error</span>
                    Vence en 2 días
                  </span>
                </div>
                <h2 className="text-xl font-bold text-on-background mb-3">
                  {featuredTask.title}
                </h2>
                <p className="text-on-surface-variant mb-8 line-clamp-2">
                  Completa todos los problemas del Capítulo 4, secciones 4.1 a 4.5. Entrega tus pasos de resolución en un solo PDF incluyendo todas las gráficas necesarias.
                </p>
                <div className="mt-auto flex items-center justify-between flex-wrap gap-4">
                  <div className="flex items-center gap-4 text-sm text-on-surface-variant font-medium">
                    <span className="flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-xl">calendar_today</span> {featuredTask.due}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-xl">attachment</span> 3 Archivos
                    </span>
                  </div>
                  <button
                    className="px-6 py-3 bg-primary text-on-primary rounded-full font-bold text-sm hover:scale-105 active:scale-95 transition-all"
                    onClick={() => openTaskDetails(featuredTask.id)}
                    type="button"
                  >
                    Ver Detalles
                  </button>
                </div>
              </div>
            </div>

            {/* Motivation Card */}
            <div className="lg:col-span-4 bg-primary rounded-2xl p-8 text-on-primary relative overflow-hidden flex flex-col justify-end min-h-[300px]">
              <div className="absolute top-4 right-4">
                <img
                  alt="Decorativo"
                  className="w-48 h-48 object-cover rounded-full opacity-40 mix-blend-overlay -mr-16 -mt-16"
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuDUPKKveh2UEuhu6qc0sQ6JudfEil5Izz7wq-xQiB1NMx0581_Fu9mOkTWu8QQGITcBbYEMe4p2Y4a0TREzCtALprHj740MInrBafigX-LsVqUdOyL1zhbS-x6xPdh6ZwJhF6Sgz8GHkyBjnFit3jr0C-g89mvmRE3VK8FUCDzE6LF2ZurDbLISdTSbEyaaa6FWQLVLI6dbMSGtrXqKQhF7tOI1yslJcygAq3T7QPHy-CJIv220DEIaRvLHBoicrR8oIAjBt7Jr-7zR"
                />
              </div>
              <div className="relative z-10">
                <span className="material-symbols-outlined text-4xl mb-4 block" style={{ fontVariationSettings: "'FILL' 1" }}>emoji_events</span>
                <h3 className="text-xl font-bold mb-2">¡Estás en racha!</h3>
                <p className="text-on-primary/80 text-sm mb-6">
                  Completa 2 tareas más hoy para mantener tu racha semanal de 5 días.
                </p>
                <button className="w-full py-3 bg-surface-container-lowest text-primary rounded-full font-bold text-sm hover:bg-slate-50 transition-all" type="button">
                  Ir al Dashboard
                </button>
              </div>
            </div>

            {/* Small Assignment Cards */}
            {smallCards.map((card) => (
              <div key={card.title} className="lg:col-span-4 bg-surface-container-lowest rounded-2xl p-6 shadow-sm border border-outline-variant/5 group hover:shadow-lg transition-all">
                <div className="flex justify-between items-start mb-4">
                  <span className={`px-3 py-1 rounded-full text-xs font-bold ${card.subjectColor}`}>{card.subject}</span>
                  <span className="material-symbols-outlined text-slate-400 group-hover:text-primary transition-colors">more_vert</span>
                </div>
                <h3 className="font-bold text-on-background mb-4">{card.title}</h3>
                <div className="flex items-center gap-2 text-xs text-on-surface-variant mb-6">
                  <span className="material-symbols-outlined text-base">schedule</span>
                  Vence: {card.due}
                </div>
                <button
                  className="w-full py-2.5 border-2 border-primary/10 text-primary rounded-full font-bold text-sm hover:bg-primary/5 transition-all"
                  onClick={() => openTaskDetails(card.id)}
                  type="button"
                >
                  Ver Detalles
                </button>
              </div>
            ))}

          </div>

          {selectedTask && (
            <section
              ref={detailsSectionRef}
              className="mt-10 max-w-7xl mx-auto bg-background rounded-3xl shadow-xl border border-outline-variant/20"
            >
              <div className="p-6 md:p-8">

                <div className="mb-6 flex items-center justify-between gap-4">
                  <button
                    className="flex items-center gap-2 text-on-surface-variant hover:text-primary transition-colors"
                    onClick={closeTaskDetails}
                    type="button"
                  >
                    <span className="material-symbols-outlined text-sm">arrow_back</span>
                    <span className="text-sm font-medium">Volver a mis tareas</span>
                  </button>

                  <button
                    className="w-10 h-10 rounded-full bg-surface-container-low hover:bg-surface-container text-on-surface-variant transition-colors flex items-center justify-center"
                    onClick={closeTaskDetails}
                    type="button"
                  >
                    <span className="material-symbols-outlined">close</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">

                  <div className="lg:col-span-2 bg-surface-container-lowest rounded-2xl p-8 shadow-sm flex flex-col justify-between relative overflow-hidden group">
                    <div className="absolute -right-12 -top-12 w-48 h-48 bg-primary/5 rounded-full blur-3xl group-hover:bg-primary/10 transition-colors"></div>
                    <div>
                      <span className={`inline-block px-4 py-1.5 rounded-full text-xs font-bold tracking-wider mb-4 uppercase ${selectedTask.subjectChipClass}`}>
                        {selectedTask.subject}
                      </span>
                      <h1 className="text-3xl md:text-4xl font-extrabold text-on-surface mb-6 leading-tight">{selectedTask.title}</h1>
                      <div className="flex flex-wrap gap-8">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-full overflow-hidden border-2 border-white shadow-sm">
                            <img alt={selectedTask.teacher} src={selectedTask.teacherAvatar} />
                          </div>
                          <div>
                            <p className="text-xs text-on-surface-variant font-medium">Profesor</p>
                            <p className="font-bold text-on-surface">{selectedTask.teacher}</p>
                          </div>
                        </div>

                        <div className="h-10 w-[1px] bg-outline-variant/30 self-center"></div>

                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-secondary-container flex items-center justify-center text-on-secondary-container">
                            <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>event</span>
                          </div>
                          <div>
                            <p className="text-xs text-on-surface-variant font-medium">Fecha límite</p>
                            <p className="font-bold text-on-surface">{selectedTask.dueDate}</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="bg-surface-container-lowest rounded-2xl p-8 shadow-sm flex flex-col justify-center items-center text-center border-t-4 border-secondary">
                    <div className="w-20 h-20 rounded-full bg-secondary-container flex items-center justify-center text-secondary mb-4">
                      <span className="material-symbols-outlined text-4xl">hourglass_empty</span>
                    </div>
                    <p className="text-on-surface-variant font-medium mb-1">Tu estado actual</p>
                    <h3 className="text-2xl font-black text-secondary">{selectedTask.statusText}</h3>
                    <p className="text-sm text-on-surface-variant mt-2 px-6">{selectedTask.statusHint}</p>
                  </div>

                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">

                  <div className="lg:col-span-7 flex flex-col gap-8">
                    <section className="bg-surface-container-lowest rounded-2xl p-8 shadow-sm">
                      <h3 className="text-xl font-bold mb-6 flex items-center gap-3">
                        <span className="material-symbols-outlined text-primary">description</span>
                        Descripción del Proyecto
                      </h3>

                      <div className="text-on-surface-variant space-y-4 leading-relaxed">
                        {selectedTask.description.map((paragraph) => (
                          <p key={paragraph}>{paragraph}</p>
                        ))}
                      </div>

                      <div className="mt-8">
                        <h4 className="text-sm font-bold text-primary uppercase tracking-widest mb-4">Requisitos de Entrega</h4>
                        <ul className="space-y-4">
                          {selectedTask.requirements.map((requirement) => (
                            <li className="flex items-start gap-4" key={requirement.title}>
                              <div className="mt-1 w-6 h-6 rounded-md border-2 border-primary/30 flex items-center justify-center">
                                <span className="material-symbols-outlined text-primary text-sm">check</span>
                              </div>
                              <div>
                                <p className="font-semibold text-on-surface">{requirement.title}</p>
                                <p className="text-sm text-on-surface-variant">{requirement.detail}</p>
                              </div>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </section>

                    <section className="bg-primary-container/10 border-2 border-dashed border-primary/20 rounded-2xl p-6 flex items-center justify-between gap-4 flex-wrap">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center text-primary">
                          <span className="material-symbols-outlined">library_books</span>
                        </div>
                        <div>
                          <h4 className="font-bold text-on-surface">Recursos de apoyo</h4>
                          <p className="text-sm text-on-surface-variant">{selectedTask.resourceName} • {selectedTask.resourceMeta}</p>
                        </div>
                      </div>
                      <button className="bg-white px-4 py-2 rounded-full text-primary font-bold shadow-sm hover:shadow-md transition-shadow" type="button">Descargar</button>
                    </section>
                  </div>

                  <div className="lg:col-span-5 flex flex-col gap-6">
                    <section className="bg-surface-container-lowest rounded-2xl p-8 shadow-sm h-fit">
                      <h3 className="text-xl font-bold mb-6 flex items-center gap-3">
                        <span className="material-symbols-outlined text-primary">upload_file</span>
                        Tu Entrega
                      </h3>

                      <div className="border-2 border-dashed border-outline-variant rounded-2xl p-10 flex flex-col items-center justify-center text-center bg-surface group hover:border-primary transition-colors">
                        <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center shadow-sm text-primary mb-4 group-hover:scale-110 transition-transform">
                          <span className="material-symbols-outlined text-3xl">cloud_upload</span>
                        </div>
                        <p className="font-bold text-on-surface">Arrastra tus archivos aquí</p>
                        <p className="text-sm text-on-surface-variant mt-1">O busca en tu computadora</p>

                        <button
                          className="mt-6 bg-primary/10 text-primary px-6 py-2.5 rounded-full font-bold hover:bg-primary/20 transition-colors"
                          onClick={handleAttachClick}
                          type="button"
                        >
                          Adjuntar
                        </button>

                        <input
                          ref={fileInputRef}
                          accept=".pdf"
                          className="hidden"
                          onChange={handleFileChange}
                          type="file"
                        />

                        <p className="text-[10px] text-slate-400 mt-4 uppercase tracking-tighter">
                          Tamaño máximo {selectedTask.maxFileSize} • Formato {selectedTask.acceptedFormat}
                        </p>
                      </div>

                      {uploadedFile && (
                        <div className="mt-4 rounded-xl bg-primary/5 border border-primary/20 px-4 py-3 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="font-bold text-sm text-on-surface truncate">{uploadedFile.name}</p>
                            <p className="text-xs text-on-surface-variant">{formatFileSize(uploadedFile.size)}</p>
                          </div>
                          <button
                            className="text-slate-500 hover:text-error transition-colors"
                            onClick={() => setUploadedFile(null)}
                            type="button"
                          >
                            <span className="material-symbols-outlined">delete</span>
                          </button>
                        </div>
                      )}

                      <button className="w-full mt-8 bg-primary text-on-primary py-4 rounded-full font-black text-lg flex items-center justify-center gap-3 shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-[0.98] transition-all" type="button">
                        <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>rocket_launch</span>
                        Enviar Tarea
                      </button>

                      <p className="text-center text-xs text-on-surface-variant mt-4">
                        Al enviar, confirmas que este trabajo es de tu autoría.
                      </p>
                    </section>

                    <div className="bg-secondary-container/20 rounded-2xl p-6 relative overflow-hidden border border-secondary/10">
                      <div className="relative z-10 pr-24">
                        <h4 className="font-bold text-secondary mb-1">¡Ánimo, tú puedes!</h4>
                        <p className="text-sm text-on-secondary-container">Recuerda que si tienes dudas, puedes consultarlo en el chat del curso.</p>
                      </div>
                      <div className="absolute -bottom-4 -right-2 w-32 h-32 opacity-80">
                        <img
                          alt="Mascot Rocket"
                          className="transform -rotate-12"
                          src="https://lh3.googleusercontent.com/aida-public/AB6AXuA5Bf3U2pfm2xHZNRzHrSWZgUCvgo_NbYSQ7OR7o0-E5cAyQDKn351914w6oQ4cSqLklO7v6Ac7kIl6ps2ff5ljFzPwRUrZ_Ixn_4Qfhl6yLy68EDVLzeTIqHjRifLKIcCqUabtaEU-30cOJ2F8-vGQil0O-a4_spKKZJYZsmWG8RgI4B0CwhTbnSvc1IgbChJ9x3830i8EgQlnYDcE7MRf1fTIDt89jqGn_YfC7LCdEpfshI7n5gooFozV2RyDZlSowx6E-5Sqmr4d"
                        />
                      </div>
                    </div>
                  </div>

                </div>
              </div>
            </section>
          )}

          <footer className="h-20"></footer>
        </div>
      </main>
      </div>

      <MobileNav />

    </div>
  )
}

