import Sidebar from '../../components/layout/Sidebar'
import TopNavBar from '../../components/layout/TopNavBar'
import MobileNav from '../../components/layout/MobileNav'

const infoFields = [
  { label: 'Nombre Completo', value: 'Carlos Méndez García' },
  { label: 'Correo Electrónico', value: 'c.mendez@alumno.edu' },
  { label: 'Número de Teléfono', value: '+52 (55) 012-3456' },
  { label: 'Fecha de Nacimiento', value: '14 de Marzo, 2012' },
  { label: 'Dirección', value: 'Av. Siempreviva 742, CDMX' },
  { label: 'Contacto de Emergencia', value: 'Ana Méndez (Madre)' },
]

const badges = [
  { icon: 'calculate', label: 'Math Wiz', bg: 'bg-tertiary-container', text: 'text-on-tertiary-container' },
  { icon: 'science', label: 'Explorador', bg: 'bg-primary-container', text: 'text-on-primary-container' },
  { icon: 'draw', label: 'Artista', bg: 'bg-secondary-container', text: 'text-on-secondary-container' },
]

const streakBars = ['h-1/2', 'h-2/3', 'h-3/4', 'h-1/2', 'h-full', 'h-5/6', 'h-[95%]']

export default function PerfilPage() {
  return (
    <div className="bg-background text-on-background h-screen flex overflow-hidden">

      <Sidebar />

      <div className="flex-1 min-w-0 min-h-0 overflow-hidden">
        <main className="h-full min-h-0 overflow-y-auto overscroll-contain">
          <div className="h-16 w-full">
            <TopNavBar />
          </div>


        

        <div className="max-w-[1440px] mx-auto p-8 lg:p-12">

          {/* Hero Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-12">

            {/* Profile Identity Card */}
            <div className="lg:col-span-2 bg-gradient-to-br from-primary to-primary-dim rounded-2xl p-8 text-on-primary flex flex-col md:flex-row items-center gap-8 shadow-2xl shadow-primary/20 relative overflow-hidden">
              <div className="absolute -top-12 -right-12 w-64 h-64 bg-white/10 rounded-full blur-3xl"></div>
              <div className="relative shrink-0">
                <div className="w-32 h-32 md:w-40 md:h-40 rounded-full border-4 border-white/30 overflow-hidden shadow-xl">
                  <img
                    className="w-full h-full object-cover"
                    alt="Foto de perfil"
                    src="https://lh3.googleusercontent.com/aida-public/AB6AXuCvSDfPKGo3Pv874j-x5RngqD32X6KgGEA5i4G5-ppzg3o35bhqj2-A6Ywnu9WYVcJ7X-53oq1_ZX1bfKyQyE3YJsYCYHpZCR_MmdwXK46QVYgxTnu_Pc88cxJEK1_Gq2l4MdioRyewR6bPrf71oWOqKpNx5fQjq2yzWsj3rvRh3p4iWx_Jc9FjyphZrrV06t1N1tKAo-lAmjt1uPpqzuQWlMHIkjt_eOB87C5vUw8uhssB2vj7jafRzE3lI8Tu9H2RKN129clGAAAl"
                  />
                </div>
                <div className="absolute bottom-2 right-2 bg-tertiary-container text-on-tertiary-container p-2 rounded-full border-4 border-primary">
                  <span className="material-symbols-outlined text-sm font-bold">verified</span>
                </div>
              </div>
              <div className="flex flex-col gap-2 text-center md:text-left z-10">
                <h1 className="text-3xl font-extrabold tracking-tight">Carlos Méndez</h1>
                <div className="flex flex-wrap justify-center md:justify-start gap-4 text-white/80">
                  <span className="flex items-center gap-1 bg-white/10 px-3 py-1 rounded-full text-sm">
                    <span className="material-symbols-outlined text-base">badge</span>
                    ID: #AL-2025-309
                  </span>
                  <span className="flex items-center gap-1 bg-white/10 px-3 py-1 rounded-full text-sm">
                    <span className="material-symbols-outlined text-base">grade</span>
                    3° Grado · Alumno
                  </span>
                </div>
                <div className="mt-4 flex gap-3 justify-center md:justify-start flex-wrap">
                  <button className="bg-surface-container-lowest text-primary px-6 py-2 rounded-full font-bold hover:scale-105 active:scale-95 transition-all shadow-lg">
                    Editar Perfil
                  </button>
                  <button className="bg-primary-container/20 border border-white/30 text-white px-6 py-2 rounded-full font-bold hover:bg-primary-container/40 transition-all">
                    Descargar Expediente
                  </button>
                </div>
              </div>
            </div>

            {/* Points Card */}
            <div className="bg-surface-container-lowest rounded-2xl p-6 shadow-xl shadow-slate-200/50 flex flex-col justify-between">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-on-surface font-bold text-lg">Ranking Semanal</h3>
                <span className="text-secondary font-extrabold">Top 5%</span>
              </div>
              <div className="flex items-center gap-4 py-4">
                <div className="w-16 h-16 rounded-full bg-secondary-container flex items-center justify-center">
                  <span className="material-symbols-outlined text-3xl text-on-secondary-container" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
                </div>
                <div>
                  <p className="text-2xl font-black text-on-surface">12,450</p>
                  <p className="text-sm text-slate-500">Puntos Lumina</p>
                </div>
              </div>
              <div className="h-2 bg-surface-container rounded-full overflow-hidden">
                <div className="h-full bg-secondary rounded-full" style={{ width: '75%' }}></div>
              </div>
              <p className="text-xs text-slate-400 mt-2">2,550 puntos para la Insignia Platino</p>
            </div>
          </div>

          {/* Content Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pb-8">

            {/* Left Column: Badges + Streak */}
            <div className="lg:col-span-4 flex flex-col gap-6">

              {/* Badges */}
              <div className="bg-surface-container-lowest rounded-2xl p-6 shadow-sm border border-slate-100">
                <h3 className="text-on-surface font-bold mb-6 flex items-center gap-2">
                  <span className="material-symbols-outlined text-tertiary">emoji_events</span>
                  Insignias Recientes
                </h3>
                <div className="grid grid-cols-3 gap-4">
                  {badges.map((b) => (
                    <div key={b.label} className="flex flex-col items-center gap-2 group cursor-pointer">
                      <div className={`w-16 h-16 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform ${b.bg}`}>
                        <span className={`material-symbols-outlined text-3xl ${b.text}`}>{b.icon}</span>
                      </div>
                      <span className="text-[10px] font-bold text-center uppercase tracking-wider text-slate-500">{b.label}</span>
                    </div>
                  ))}
                </div>
                <button className="w-full mt-6 py-2 text-primary font-bold text-sm border border-primary/20 rounded-full hover:bg-primary/5 transition-colors">
                  Ver las 42 Insignias
                </button>
              </div>

              {/* Learning Streak */}
              <div className="bg-surface-container-low rounded-2xl p-6">
                <h3 className="text-on-surface font-bold mb-4">Racha de Aprendizaje</h3>
                <div className="flex items-end gap-2 h-24 mb-4">
                  {streakBars.map((h, i) => (
                    <div key={i} className={`flex-1 bg-primary rounded-t-lg ${h}`} style={{ opacity: 0.2 + (i + 1) * 0.12 }}></div>
                  ))}
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-2xl font-black text-on-surface">15 Días</span>
                  <span className="material-symbols-outlined text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>local_fire_department</span>
                </div>
              </div>
            </div>

            {/* Right Column: Info + Security + Preferences */}
            <div className="lg:col-span-8 flex flex-col gap-6">

              {/* Tabs */}
              <div className="flex gap-4 p-1 bg-surface-container-low rounded-full w-fit">
                <button className="bg-white px-6 py-2 rounded-full font-bold text-sm shadow-sm text-primary">Información</button>
                <button className="px-6 py-2 rounded-full font-medium text-sm text-slate-500 hover:text-primary transition-colors">Seguridad</button>
                <button className="px-6 py-2 rounded-full font-medium text-sm text-slate-500 hover:text-primary transition-colors">Preferencias</button>
              </div>

              {/* Personal Information */}
              <div className="bg-surface-container-lowest rounded-2xl p-8 shadow-sm border border-slate-100">
                <div className="flex justify-between items-center mb-8">
                  <h3 className="text-xl font-bold text-on-surface">Información Personal</h3>
                  <button className="text-primary flex items-center gap-2 font-semibold hover:underline">
                    <span className="material-symbols-outlined text-xl">edit</span>
                    Editar
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  {infoFields.map((f) => (
                    <div key={f.label} className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{f.label}</label>
                      <p className="text-on-surface font-medium border-b border-slate-100 pb-2">{f.value}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Security */}
              <div className="bg-surface-container-lowest rounded-2xl p-8 shadow-sm border border-slate-100">
                <h3 className="text-xl font-bold text-on-surface mb-6">Seguridad y Acceso</h3>
                <div className="flex flex-col gap-4">
                  {[
                    { icon: 'key', color: 'text-primary', title: 'Contraseña', sub: 'Cambiada hace 3 meses' },
                    { icon: 'shield', color: 'text-tertiary', title: 'Autenticación de Dos Factores', sub: 'Activa mediante App Autenticadora' },
                  ].map((item) => (
                    <div key={item.title} className="flex items-center justify-between p-4 bg-surface-container-low rounded-2xl hover:bg-slate-100 transition-colors cursor-pointer group">
                      <div className="flex items-center gap-4">
                        <div className={`w-10 h-10 rounded-full bg-white flex items-center justify-center shadow-sm ${item.color}`}>
                          <span className="material-symbols-outlined">{item.icon}</span>
                        </div>
                        <div>
                          <p className="font-bold text-on-surface">{item.title}</p>
                          <p className="text-sm text-slate-500">{item.sub}</p>
                        </div>
                      </div>
                      <span className="material-symbols-outlined text-slate-400 group-hover:text-primary transition-colors">chevron_right</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Preferences */}
              <div className="bg-surface-container-lowest rounded-2xl p-8 shadow-sm border border-slate-100">
                <h3 className="text-xl font-bold text-on-surface mb-6">Personalización de Interfaz</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                  <div className="p-6 rounded-2xl border-2 border-primary bg-primary/5 flex flex-col gap-4">
                    <div className="flex justify-between items-center">
                      <span className="material-symbols-outlined text-primary text-3xl">light_mode</span>
                      <span className="bg-primary text-on-primary text-[10px] font-black px-2 py-1 rounded-full">ACTIVO</span>
                    </div>
                    <div>
                      <p className="font-bold">Modo Claro</p>
                      <p className="text-xs text-slate-500">La experiencia estándar</p>
                    </div>
                  </div>
                  <div className="p-6 rounded-2xl border-2 border-slate-100 hover:border-slate-300 transition-all flex flex-col gap-4 cursor-pointer">
                    <div className="flex justify-between items-center">
                      <span className="material-symbols-outlined text-slate-400 text-3xl">dark_mode</span>
                    </div>
                    <div>
                      <p className="font-bold text-slate-600">Modo Oscuro</p>
                      <p className="text-xs text-slate-400">Alto contraste para estudiar de noche</p>
                    </div>
                  </div>
                </div>
                <div className="flex flex-col gap-4">
                  {[
                    { title: 'Movimiento Reducido', sub: 'Minimizar animaciones y transiciones', active: false },
                    { title: 'Modo Lector de Pantalla', sub: 'Diseño optimizado para herramientas de accesibilidad', active: true },
                  ].map((pref) => (
                    <div key={pref.title} className="flex items-center justify-between">
                      <div>
                        <p className="font-bold text-on-surface">{pref.title}</p>
                        <p className="text-sm text-slate-500">{pref.sub}</p>
                      </div>
                      <div className={`w-12 h-6 rounded-full relative ${pref.active ? 'bg-primary' : 'bg-slate-200'}`}>
                        <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${pref.active ? 'right-1' : 'left-1'}`}></div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          </div>
        </div>
      </main>
      </div>

      <MobileNav />

    </div>
  )
}
