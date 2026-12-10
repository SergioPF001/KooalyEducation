import { Link } from 'react-router-dom'
import Sidebar from '../../components/layout/Sidebar'
import MobileNav from '../../components/layout/MobileNav'
import TopNavBar from '../../components/layout/TopNavBar'

export default function MisClasesPage() {
  return (
    <div className="bg-background text-on-background h-dvh flex overflow-hidden">

      <Sidebar />

      <div className="flex-1 min-w-0 min-h-0 overflow-hidden">
        <main className="h-full min-h-0 overflow-y-auto overscroll-contain">
          <div className="h-16 w-full">
            <TopNavBar />
          </div>

          <div className="p-8 max-w-[1440px] mx-auto">

          {/* Hero */}
          <section className="mb-12 relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary to-primary-dim p-10 text-on-primary">
            <div className="relative z-10 max-w-2xl">
              <h1 className="text-4xl font-bold tracking-tight mb-4 leading-tight">Tu Camino de Aprendizaje Continúa</h1>
              <p className="text-lg opacity-90 mb-8">Tienes 3 cursos activos este semestre. Sigue explorando y desarrollando tus habilidades con nuestros mentores.</p>
              <div className="flex gap-4 flex-wrap">
                <button className="bg-surface-container-lowest text-primary px-8 py-3 rounded-full font-bold hover:scale-105 transition-all shadow-lg">
                  Continuar Última Lección
                </button>
                <button className="bg-primary-container/20 border border-white/20 backdrop-blur-md px-8 py-3 rounded-full font-bold hover:bg-primary-container/30 transition-all">
                  Ver Analíticas
                </button>
              </div>
            </div>
            <div className="absolute right-0 bottom-0 w-80 h-80 pointer-events-none translate-y-10 translate-x-10 hidden lg:block">
              <img
                className="w-full h-full object-contain"
                alt="Mascot"
                src="https://lh3.googleusercontent.com/aida-public/AB6AXuBA6w2mJ1Ea2jMQqk0LyQw0brBiB_ZBuo-0DVOn6CfcLXhAr6VulbbcPtQ3urgJWhG0zkk5NyO4ikkqEKxAuhIa-9jnKfnJ1OxQYLng2HKV6-ZBfBCpRB8qv5rdorL5EtkTHlxDj2_UyPJyxfc2agY63MU9Sonqj4izFLuqeRA7XRSU0gsBXndRiT7lVSADHjjcHZuDHSnFZm_LRE4BPjXzhr21tm7Ej1tKRxJ5-gBdzxcYhkwKPj08pN7iF5PNXhpTBtAyLmE-UPeT"
              />
            </div>
          </section>

          {/* Mis Cursos */}
          <section className="mb-16">
            <div className="flex items-center justify-between mb-8">
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-on-background">Mis Cursos</h2>
                <p className="text-slate-500 text-sm">Inscripciones activas — Primer Semestre 2025</p>
              </div>
              <button className="text-primary font-bold text-sm flex items-center gap-1 hover:underline">
                Ver Todos <span className="material-symbols-outlined text-sm">arrow_forward</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">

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
          </section>

          {/* Grabaciones */}
          <section className="pb-20">
            <div className="flex items-center justify-between mb-8">
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-on-background">Grabaciones Anteriores</h2>
                <p className="text-slate-500 text-sm">Revisa las lecciones a tu propio ritmo</p>
              </div>
              <button className="p-2 rounded-full border border-slate-200 hover:bg-slate-100 transition-colors">
                <span className="material-symbols-outlined">filter_list</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[
                { src: 'https://lh3.googleusercontent.com/aida-public/AB6AXuBMHjzrA9vQwFUbV2R4YbxPq9SBbdUJVrzz8QtXicd3NIgFDxy8iE5i_W5mHzHfMxyjpFDfCcOCDS__i6gCyCOSffy6NXDM9bpLwIHm0lWBYKvpcihdPn5b56AJNlyQin8ViXlQK48FydSB7dBl0GBnaPq6rQwoY3Rixxq-p9hdak4HIZwBq80XAAJ5WYLU7Ojw18zOlLnG1XZyFzjkEnLStRd5HH7Kr21CZUaHjs0l3gm4KSbduCGgZhxrtepeQG31F_gE5fPI5IAu', duration: '45:20', title: 'Teoría del Color en Diseño UX', subject: 'Ilustración Digital · Oct 12' },
                { src: 'https://lh3.googleusercontent.com/aida-public/AB6AXuAWdxh1EQp8akSNGBZNAGUVeR5ZZ_wqzxjaEKWYtDYFSqPj4QeNgBygHgyt2QHEY4Go48RYarX_SiQuwDXhmO_ESS6fPyXz-LCu_-pQuPdpMdclj1kbMBDIIPNfhGs1WoA_AfLFE6MUlRiiYkf9H_qKaTLkhdzcfSaTVIzpcpSh4Z8YlPMu6jLju6dpMcSilZmvyZqaLZi9WHY3J0gEKB1dBjmMy4MuRHi6JYqYB3Aw9VJnMPVq_F3s2HEtmQ5ktCSOiXkkpLKcVZSc', duration: '1:12:05', title: 'Álgebra: Ecuaciones de 2° Grado', subject: 'Matemáticas · Oct 10' },
                { src: 'https://lh3.googleusercontent.com/aida-public/AB6AXuBMc9Q5K8s1jxjx11sX_F9OCXQEGq7pdrWZ4WPQcc4ouQjhvRRcnoc0C8RTS_a3PId-uBuumrp9kpUkmzegfvwA8p_0JVDCbVu2TXo-RMQ3IEFEGIRm78KoJL2ljponDxZp_zCTYH-kxF5ep2lbIV1Uk1doW9RqO2dElhqLipXQd_HXD57pReSbLFs1h9FjEIxdJbyj-Wf1h4bZK1si_Amlfr9vxdKMHXJUznYa7DxVF4hWTY2ctnN6ohl0_DVOD7IsFadr6_YC1AYp', duration: '58:14', title: 'El Sistema Solar: Planetas y Órbitas', subject: 'Ciencias Naturales · Oct 08' },
                { src: 'https://lh3.googleusercontent.com/aida-public/AB6AXuAUkqh4894dFUgXj6SRiDguKkcAcKsLe5Qk61iUT4--rQ_C69k2vn_SuNon6Gf_8CvQyAjhEWAo8jN1heILIXhFHSfWbl76kuxQptqHykZGBDvjW7oLZoLVk1OJus3aw-Ke6vDsaDrGEiLEos7jJ2BejGp_VpnAb_g1JqfE7p67IF4kMzgrAvxMSe3y9MUAcYZQXoIepeewoelX3-zdLLD049n8zA3KmoLPOzy4pfSIcWrnDBl3kVdBjdMxO2Vljj-7DcpThmZM4MPc', duration: '39:45', title: 'Personalización de Pincel Digital', subject: 'Ilustración Digital · Oct 05' },
              ].map((rec) => (
                <div key={rec.title} className="group cursor-pointer">
                  <div className="relative aspect-video rounded-2xl overflow-hidden mb-3 bg-slate-200">
                    <img className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" alt={rec.title} src={rec.src} />
                    <div className="absolute inset-0 bg-black/20 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <div className="w-12 h-12 bg-white/30 backdrop-blur-md rounded-full flex items-center justify-center">
                        <span className="material-symbols-outlined text-white text-3xl" style={{ fontVariationSettings: "'FILL' 1" }}>play_arrow</span>
                      </div>
                    </div>
                    <span className="absolute bottom-2 right-2 bg-black/60 text-white text-[10px] px-2 py-1 rounded-md font-bold">{rec.duration}</span>
                  </div>
                  <h4 className="font-bold text-sm text-on-background leading-tight mb-1 group-hover:text-primary transition-colors">{rec.title}</h4>
                  <p className="text-xs text-slate-500 font-medium">{rec.subject}</p>
                </div>
              ))}
            </div>
          </section>

        </div>
      </main>
      </div>

      <MobileNav />

    </div>
  )
}


