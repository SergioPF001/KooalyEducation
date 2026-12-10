import Sidebar from '../../components/layout/Sidebar'
import TopNavBar from '../../components/layout/TopNavBar'
import MobileNav from '../../components/layout/MobileNav'

export default function PensionesPage() {
  return (
    <div className="bg-background text-on-background h-screen flex overflow-hidden">

      <Sidebar />

      <div className="flex-1 min-w-0 min-h-0 overflow-hidden">
        <main className="h-full min-h-0 overflow-y-auto overscroll-contain">
          <div className="h-16 w-full">
            <TopNavBar />
          </div>


        

        <div className="p-8 max-w-[1440px] mx-auto space-y-12">

          {/* Header */}
          <section className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="space-y-2">
              <h1 className="text-3xl font-bold tracking-tight text-on-background">Panel Financiero</h1>
              <p className="text-on-surface-variant max-w-lg">Controla tu inversión académica y gestiona las próximas cuotas fácilmente.</p>
            </div>
            <button className="bg-primary text-on-primary px-8 py-4 rounded-full font-bold shadow-lg shadow-primary/20 hover:scale-105 active:scale-95 transition-all flex items-center gap-3">
              <span className="material-symbols-outlined">account_balance_wallet</span>
              Pagar Pensión
            </button>
          </section>

          {/* Summary Cards */}
          <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-surface-container-lowest p-8 rounded-2xl border-l-8 border-error shadow-sm relative overflow-hidden group">
              <div className="absolute -right-4 -bottom-4 opacity-5 group-hover:scale-110 transition-transform duration-500">
                <span className="material-symbols-outlined text-9xl">timer_off</span>
              </div>
              <p className="text-sm font-bold text-on-surface-variant mb-2">Vencido</p>
              <p className="text-3xl font-extrabold text-error">$150.00</p>
              <p className="text-xs text-error mt-2 font-medium opacity-70">1 cuota vencida</p>
            </div>
            <div className="bg-surface-container-lowest p-8 rounded-2xl border-l-8 border-secondary shadow-sm relative overflow-hidden group">
              <div className="absolute -right-4 -bottom-4 opacity-5 group-hover:scale-110 transition-transform duration-500">
                <span className="material-symbols-outlined text-9xl">pending_actions</span>
              </div>
              <p className="text-sm font-bold text-on-surface-variant mb-2">Pendiente</p>
              <p className="text-3xl font-extrabold text-secondary">$320.00</p>
              <p className="text-xs text-secondary mt-2 font-medium opacity-70">Vence en 15 días</p>
            </div>
            <div className="bg-surface-container-lowest p-8 rounded-2xl border-l-8 border-tertiary shadow-sm relative overflow-hidden group">
              <div className="absolute -right-4 -bottom-4 opacity-5 group-hover:scale-110 transition-transform duration-500">
                <span className="material-symbols-outlined text-9xl">check_circle</span>
              </div>
              <p className="text-sm font-bold text-on-surface-variant mb-2">Pagado</p>
              <p className="text-3xl font-extrabold text-tertiary">$1,280.00</p>
              <p className="text-xs text-tertiary mt-2 font-medium opacity-70">Total este semestre</p>
            </div>
          </section>

          {/* Main Content */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pb-20">

            {/* Upcoming Installments */}
            <section className="lg:col-span-4 space-y-6">
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-bold text-on-background">Próximas Cuotas</h3>
                <span className="text-xs font-bold text-primary hover:underline cursor-pointer">Ver Plan</span>
              </div>
              <div className="space-y-4">
                {[
                  { month: 'Octubre 2023', due: 'Vence Oct 30', label: 'Upcoming', labelColor: 'bg-secondary-fixed text-on-secondary-fixed', icon: 'schedule', iconBg: 'bg-secondary/10 text-secondary' },
                  { month: 'Noviembre 2023', due: 'Vence Nov 30', label: 'Planned', labelColor: 'bg-surface-container-highest text-on-surface-variant', icon: 'hourglass_empty', iconBg: 'bg-slate-200 text-slate-500' },
                  { month: 'Diciembre 2023', due: 'Vence Dec 30', label: 'Planned', labelColor: 'bg-surface-container-highest text-on-surface-variant', icon: 'hourglass_empty', iconBg: 'bg-slate-200 text-slate-500' },
                ].map((item) => (
                  <div key={item.month} className="bg-surface-container-low p-6 rounded-2xl flex items-center justify-between group hover:bg-white transition-colors cursor-pointer border border-transparent hover:border-primary/10">
                    <div className="flex items-center gap-4">
                      <div className={`w-12 h-12 rounded-full flex items-center justify-center ${item.iconBg}`}>
                        <span className="material-symbols-outlined">{item.icon}</span>
                      </div>
                      <div>
                        <p className="text-sm font-bold text-on-background">{item.month}</p>
                        <p className="text-xs text-on-surface-variant">{item.due}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-on-background">$320.00</p>
                      <span className={`text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full font-bold ${item.labelColor}`}>{item.label}</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Loan Banner */}
              <div className="bg-primary-container/20 p-6 rounded-2xl relative overflow-hidden">
                <div className="relative z-10 space-y-2">
                  <p className="text-sm font-bold text-on-primary-container">Préstamo Estudiantil Disponible</p>
                  <p className="text-xs text-on-primary-container/70">Obtén hasta 12 meses con 0% de interés para cuotas académicas.</p>
                  <button className="mt-4 text-xs font-bold text-primary underline">Aplicar Ahora</button>
                </div>
                <div className="absolute -right-4 -bottom-4">
                  <span className="material-symbols-outlined text-primary/10 text-8xl" style={{ fontVariationSettings: "'FILL' 1" }}>account_balance</span>
                </div>
              </div>
            </section>

            {/* Payment History */}
            <section className="lg:col-span-8 space-y-6">
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-bold text-on-background">Historial de Pagos</h3>
                <div className="flex gap-2">
                  <button className="p-2 rounded-full bg-surface-container hover:bg-surface-container-high transition-colors">
                    <span className="material-symbols-outlined text-sm">filter_list</span>
                  </button>
                  <button className="p-2 rounded-full bg-surface-container hover:bg-surface-container-high transition-colors">
                    <span className="material-symbols-outlined text-sm">download</span>
                  </button>
                </div>
              </div>

              <div className="bg-surface-container-lowest rounded-2xl shadow-sm overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-surface-container-low">
                      <th className="px-6 py-4 text-xs font-bold text-on-surface-variant uppercase tracking-widest">ID</th>
                      <th className="px-6 py-4 text-xs font-bold text-on-surface-variant uppercase tracking-widest">Descripción</th>
                      <th className="px-6 py-4 text-xs font-bold text-on-surface-variant uppercase tracking-widest hidden md:table-cell">Fecha</th>
                      <th className="px-6 py-4 text-xs font-bold text-on-surface-variant uppercase tracking-widest">Monto</th>
                      <th className="px-6 py-4 text-xs font-bold text-on-surface-variant uppercase tracking-widest">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-container">
                    {[
                      { id: '#LL-902341', desc: 'Pensión Septiembre', method: 'Visa terminada en 4242', date: 'Sep 05, 2023', amount: '$320.00' },
                      { id: '#LL-882103', desc: 'Cuota de Inscripción', method: 'Transferencia Bancaria', date: 'Ago 15, 2023', amount: '$120.00' },
                      { id: '#LL-871192', desc: 'Cargo por Mora: Agosto', method: 'Visa terminada en 4242', date: 'Ago 02, 2023', amount: '$25.00' },
                      { id: '#LL-852101', desc: 'Pensión Agosto', method: 'Visa terminada en 4242', date: 'Jul 31, 2023', amount: '$320.00' },
                    ].map((row) => (
                      <tr key={row.id} className="hover:bg-surface-container-low transition-colors">
                        <td className="px-6 py-5 text-sm font-medium text-on-background">{row.id}</td>
                        <td className="px-6 py-5">
                          <div className="flex flex-col">
                            <span className="text-sm font-bold text-on-background">{row.desc}</span>
                            <span className="text-[10px] text-on-surface-variant">{row.method}</span>
                          </div>
                        </td>
                        <td className="px-6 py-5 text-sm text-on-surface-variant hidden md:table-cell">{row.date}</td>
                        <td className="px-6 py-5 text-sm font-bold text-on-background">{row.amount}</td>
                        <td className="px-6 py-5">
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-tertiary-fixed text-on-tertiary-fixed text-[10px] font-bold uppercase">
                            <span className="w-1.5 h-1.5 rounded-full bg-tertiary"></span>
                            Pagado
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* Pagination */}
                <div className="px-6 py-4 flex items-center justify-between bg-surface-container-low/30">
                  <p className="text-xs text-on-surface-variant font-medium">Mostrando 4 de 12 registros</p>
                  <div className="flex gap-1">
                    <button className="w-8 h-8 flex items-center justify-center rounded-full bg-white border border-outline-variant/20 hover:bg-slate-50 transition-colors">
                      <span className="material-symbols-outlined text-sm">chevron_left</span>
                    </button>
                    <button className="w-8 h-8 flex items-center justify-center rounded-full bg-primary text-on-primary text-xs font-bold">1</button>
                    <button className="w-8 h-8 flex items-center justify-center rounded-full bg-white border border-outline-variant/20 hover:bg-slate-50 transition-colors text-xs font-bold">2</button>
                    <button className="w-8 h-8 flex items-center justify-center rounded-full bg-white border border-outline-variant/20 hover:bg-slate-50 transition-colors">
                      <span className="material-symbols-outlined text-sm">chevron_right</span>
                    </button>
                  </div>
                </div>
              </div>
            </section>

          </div>
        </div>
      </main>
      </div>

      <MobileNav />

    </div>
  )
}
