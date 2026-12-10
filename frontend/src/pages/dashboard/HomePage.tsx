import { Link } from 'react-router-dom'
import Sidebar from '../../components/layout/Sidebar'
import TopNavBar from '../../components/layout/TopNavBar'
import MobileNav from '../../components/layout/MobileNav'

export default function HomePage() {
  return (
    <div className="bg-background text-on-background h-screen flex overflow-hidden">

      <Sidebar />

      <div className="flex-1 min-w-0 min-h-0 overflow-hidden">
        <main className="h-full min-h-0 overflow-y-auto overscroll-contain">
          <div className="h-16 w-full">
            <TopNavBar />
          </div>

        

        <div className="p-8 max-w-[1440px] mx-auto w-full space-y-8">

          {/* Hero Welcome */}
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 relative overflow-hidden bg-gradient-to-br from-primary to-primary-dim rounded-2xl p-10 text-on-primary flex flex-col justify-center min-h-[280px]">
              <div className="relative z-10">
                <h2 className="text-3xl font-bold tracking-tight mb-2">¡Bienvenido de vuelta, Carlos!</h2>
                <p className="text-on-primary/80 max-w-md mb-6">Has completado el 85% de tus metas semanales. ¡Solo unas tareas más para alcanzar la Liga Diamante!</p>
                <button className="bg-surface-container-lowest text-primary px-8 py-3 rounded-full font-bold text-sm hover:scale-105 transition-all shadow-lg shadow-blue-900/20">
                  Continuar con Matemáticas
                </button>
              </div>
              <div className="absolute -right-8 -bottom-4 w-64 h-64 opacity-90 pointer-events-none md:block hidden">
                <img
                  alt="Mascot"
                  className="w-full h-full object-contain"
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuBbdEgtvtfvkmhmFNqGYlEUV5eo3W_NeZyD-4IE8ER2TJEIMWirmIJN2ZAMZmR0FkMHbPB9tRxrlYJKNKSAx91Z86DNUU0SEOzqC0f53vbMxXAtaR_8BKu1u5onoATbdJ7p847qpQ9N28gyOwNkgZuH4OMkBClDN-OuApykKDxjSH8HJkI2YeZSwoGyy4E16SgkFMJWVG8uae5m9ZoObMhsAPfC1UT18_eelGKfhpuyzfvrbcmF_4XaXvZEv4TyQsVu0tzVZWOK0wvA"
                />
              </div>
            </div>

            {/* Stats Card */}
            <div className="bg-surface-container-lowest rounded-2xl p-8 flex flex-col justify-between shadow-sm border border-outline-variant/10">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-xs font-bold text-secondary uppercase tracking-wider">Progreso Semanal</p>
                  <h3 className="text-2xl font-bold mt-1">2,450 Puntos</h3>
                </div>
                <div className="bg-secondary/10 p-3 rounded-2xl">
                  <span className="material-symbols-outlined text-secondary" style={{ fontVariationSettings: "'FILL' 1" }}>auto_awesome</span>
                </div>
              </div>
              <div className="space-y-4 mt-6">
                <div className="flex justify-between text-sm font-medium">
                  <span>Tareas Completadas</span>
                  <span className="text-primary">12/15</span>
                </div>
                <div className="w-full bg-surface-container-low h-3 rounded-full overflow-hidden">
                  <div className="bg-primary h-full rounded-full" style={{ width: '80%' }}></div>
                </div>
                <div className="flex items-center gap-2 pt-2">
                  <div className="flex -space-x-2">
                    <div className="w-8 h-8 rounded-full border-2 border-white bg-tertiary-fixed flex items-center justify-center text-[10px] font-bold text-on-tertiary-fixed">1°</div>
                    <div className="w-8 h-8 rounded-full border-2 border-white bg-surface-container flex items-center justify-center overflow-hidden">
                      <img
                        alt="Friend"
                        className="w-full h-full object-cover"
                        src="https://lh3.googleusercontent.com/aida-public/AB6AXuAr86K0VRwOIV9IINg5JAXdyIPnYkhdZVAP6dg1rJzMjUGFZ0YnGkhcomOmZeQF3-iGlsqHPV_92ZySusrmFgIuKmFZYtIppKbbGluK6SmHQc6LIPPCfB3IlTMtJZ15149IHvVD1oJi05Qy00OvG6HThY3Ncw8reivTOfzotJxFXYW64fz1A9Sgb6P1kuoYjjvRiMlmIHoNslDa4k7PAgUbvMZZOT10n78G_UF2HdXd3OS_t6UrRofN8JShglCm0ydI05NEpTeGqujD"
                      />
                    </div>
                  </div>
                  <p className="text-[10px] text-on-surface-variant font-medium">¡Lideras el ranking del salón!</p>
                </div>
              </div>
            </div>
          </section>

          {/* Mis Cursos */}
          <section className="grid grid-cols-1 xl:grid-cols-4 gap-8">

            <div className="xl:col-span-3 space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold tracking-tight">Mis Cursos</h2>
                  <p className="text-slate-500 text-sm">Inscripciones activas — Primer Semestre 2025</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">

                {/* Curso 1 */}
                <div className="bg-surface-container-lowest rounded-2xl p-6 shadow-xl shadow-blue-900/5 flex flex-col hover:shadow-2xl hover:scale-[1.02] transition-all duration-300">
                  <div className="flex items-start justify-between mb-4">
                    <div className="w-14 h-14 bg-secondary/10 rounded-2xl flex items-center justify-center text-secondary">
                      <span className="material-symbols-outlined text-3xl">palette</span>
                    </div>
                    <span className="bg-tertiary-container/30 text-on-tertiary-container px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider">En Vivo</span>
                  </div>
                  <h3 className="text-xl font-bold mb-2">Ilustración Digital</h3>
                  <p className="text-slate-500 text-sm mb-6 line-clamp-2">Aprende técnicas profesionales de concept art y diseño de personajes con expertos del sector.</p>
                  <div className="mb-6 space-y-3">
                    <div className="flex justify-between text-xs font-bold text-slate-400">
                      <span>Progreso</span><span>75%</span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-secondary rounded-full" style={{ width: '75%' }}></div>
                    </div>
                  </div>
                  <div className="mt-auto flex flex-col gap-3">
                    <button className="w-full bg-primary text-on-primary py-3 rounded-full font-bold flex items-center justify-center gap-2 hover:bg-primary-dim transition-colors">
                      <span className="material-symbols-outlined text-xl">video_call</span>
                      Unirse a la Clase
                    </button>
                    <Link className="w-full border-2 border-primary/10 text-primary py-3 rounded-full font-bold flex items-center justify-center gap-2 hover:bg-primary/5 transition-colors" to="/clases/ilustracion-digital/materiales">
                      <span className="material-symbols-outlined text-xl">attachment</span>
                      Materiales del Curso
                    </Link>
                  </div>
                </div>

                {/* Curso 2 */}
                <div className="bg-surface-container-lowest rounded-2xl p-6 shadow-xl shadow-blue-900/5 flex flex-col hover:shadow-2xl hover:scale-[1.02] transition-all duration-300">
                  <div className="flex items-start justify-between mb-4">
                    <div className="w-14 h-14 bg-primary-container/20 rounded-2xl flex items-center justify-center text-primary">
                      <span className="material-symbols-outlined text-3xl">functions</span>
                    </div>
                    <span className="bg-slate-100 text-slate-500 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider">Mañana, 10:00 AM</span>
                  </div>
                  <h3 className="text-xl font-bold mb-2">Matemáticas Avanzadas</h3>
                  <p className="text-slate-500 text-sm mb-6 line-clamp-2">Álgebra, geometría y cálculo con ejercicios prácticos y resolución de problemas reales.</p>
                  <div className="mb-6 space-y-3">
                    <div className="flex justify-between text-xs font-bold text-slate-400">
                      <span>Progreso</span><span>42%</span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-primary rounded-full" style={{ width: '42%' }}></div>
                    </div>
                  </div>
                  <div className="mt-auto flex flex-col gap-3">
                    <button className="w-full bg-slate-200 text-slate-500 py-3 rounded-full font-bold flex items-center justify-center gap-2 cursor-not-allowed">
                      <span className="material-symbols-outlined text-xl">lock</span>
                      Clase No Disponible
                    </button>
                    <Link className="w-full border-2 border-primary/10 text-primary py-3 rounded-full font-bold flex items-center justify-center gap-2 hover:bg-primary/5 transition-colors" to="/clases/matematicas-avanzadas/materiales">
                      <span className="material-symbols-outlined text-xl">attachment</span>
                      Materiales del Curso
                    </Link>
                  </div>
                </div>

                {/* Curso 3 */}
                <div className="bg-surface-container-lowest rounded-2xl p-6 shadow-xl shadow-blue-900/5 flex flex-col hover:shadow-2xl hover:scale-[1.02] transition-all duration-300">
                  <div className="flex items-start justify-between mb-4">
                    <div className="w-14 h-14 bg-tertiary-container/20 rounded-2xl flex items-center justify-center text-tertiary">
                      <span className="material-symbols-outlined text-3xl">science</span>
                    </div>
                    <span className="bg-slate-100 text-slate-500 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider">Jue, 2:00 PM</span>
                  </div>
                  <h3 className="text-xl font-bold mb-2">Ciencias Naturales y Lab</h3>
                  <p className="text-slate-500 text-sm mb-6 line-clamp-2">Fundamentos de física y biología con experimentos virtuales de laboratorio.</p>
                  <div className="mb-6 space-y-3">
                    <div className="flex justify-between text-xs font-bold text-slate-400">
                      <span>Progreso</span><span>88%</span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-tertiary rounded-full" style={{ width: '88%' }}></div>
                    </div>
                  </div>
                  <div className="mt-auto flex flex-col gap-3">
                    <button className="w-full bg-slate-200 text-slate-500 py-3 rounded-full font-bold flex items-center justify-center gap-2 cursor-not-allowed">
                      <span className="material-symbols-outlined text-xl">lock</span>
                      Clase No Disponible
                    </button>
                    <Link className="w-full border-2 border-primary/10 text-primary py-3 rounded-full font-bold flex items-center justify-center gap-2 hover:bg-primary/5 transition-colors" to="/clases/ciencias-naturales-lab/materiales">
                      <span className="material-symbols-outlined text-xl">attachment</span>
                      Materiales del Curso
                    </Link>
                  </div>
                </div>

              </div>
            </div>

            {/* Announcements */}
            <div className="xl:col-span-1 space-y-6">
              <h2 className="text-xl font-bold tracking-tight">Avisos</h2>
              <div className="bg-surface-container-low rounded-2xl p-6 space-y-6">
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-primary">
                    <span className="material-symbols-outlined text-sm">campaign</span>
                    <span className="text-[10px] font-extrabold uppercase tracking-widest">Noticias</span>
                  </div>
                  <h5 className="font-bold text-sm leading-snug">¡La Feria de Ciencias comienza el lunes!</h5>
                  <p className="text-xs text-on-surface-variant">Recuerda enviar tu tema de proyecto a tu tutor antes del viernes.</p>
                  <p className="text-[10px] text-on-surface-variant/60 font-medium">Hace 2 horas</p>
                </div>
                <div className="h-px bg-outline-variant/20"></div>
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-secondary">
                    <span className="material-symbols-outlined text-sm">celebration</span>
                    <span className="text-[10px] font-extrabold uppercase tracking-widest">Club</span>
                  </div>
                  <h5 className="font-bold text-sm leading-snug">Club de Robótica: ¡Torneo este viernes!</h5>
                  <p className="text-xs text-on-surface-variant">Trae tu robot personalizado para la batalla mensual.</p>
                  <p className="text-[10px] text-on-surface-variant/60 font-medium">Ayer</p>
                </div>
                <button className="w-full py-3 rounded-xl border border-primary text-primary font-bold text-xs hover:bg-primary hover:text-white transition-all">
                  Ver Archivo
                </button>
              </div>

              <div className="bg-gradient-to-tr from-secondary-dim to-secondary rounded-2xl p-5 text-on-secondary flex items-center gap-4">
                <div className="w-12 h-12 shrink-0">
                  <img
                    alt="Badge"
                    className="w-full h-full object-contain"
                    src="https://lh3.googleusercontent.com/aida-public/AB6AXuARk6Ba6KiyalyABluEDABxk_Vx0ebh-4dgN-SGQRaMy1yMSD2xTQmLhiPBYjHo7bBa9GmIfix45AC4Hwea_B_q6ITZLlKBXk1GwafVuv4ym79xDa347192OSgWa3MFQSuuBjEpJUcPVSD_94OEyiEidgLSZI-2wbJVxd5TplX3lr2o0C3tE8AlJuG_2JZ4sJQvgnawGRjeYHMWoWGipCxardZGL2gePVHq31SEotRt9-ql7rTilBbSe8WkrBVU4Z3DS9Q4dGmQPvF_"
                  />
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase opacity-80">Próximo Logro</p>
                  <h6 className="font-bold text-sm">Insignia Comandante Espacial</h6>
                </div>
              </div>
            </div>

          </section>
        </div>
        </main>
      </div>

      {/* FAB */}
      <button className="fixed bottom-8 right-8 w-16 h-16 bg-primary text-on-primary rounded-full shadow-2xl shadow-primary/40 flex items-center justify-center hover:scale-110 active:scale-95 transition-all z-50">
        <span className="material-symbols-outlined text-3xl" style={{ fontVariationSettings: "'wght' 700" }}>add</span>
      </button>

      <MobileNav />

    </div>
  )
}
