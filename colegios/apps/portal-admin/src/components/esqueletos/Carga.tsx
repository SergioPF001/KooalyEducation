import { Esqueleto, ZonaEsqueleto } from '@kooaly/api'

/** Esqueleto de transición para rutas cargadas bajo demanda. */
export function PaginaAdminEsqueleto() {
  return (
    <main className="min-h-screen bg-background p-6" aria-busy="true">
      <ZonaEsqueleto que="la página" className="mx-auto w-full max-w-[1440px] space-y-[18px]">
        <header className="flex items-end justify-between gap-4">
          <div className="space-y-3"><Esqueleto className="h-8 w-56" /><Esqueleto className="h-4 w-96 max-w-full" /></div>
          <Esqueleto className="h-9 w-32 rounded-[7px]" />
        </header>
        <div className="grid gap-[18px] lg:grid-cols-[260px_minmax(0,1fr)]">
          <Esqueleto className="h-[440px] rounded-[20px]" />
          <Esqueleto className="h-[440px] rounded-[20px]" />
        </div>
      </ZonaEsqueleto>
    </main>
  )
}

/** Tres columnas: aulas, nómina y detalle de asistencia o libreta. */
export function ExploradorAlumnosEsqueleto() {
  return (
    <ZonaEsqueleto que="las aulas y alumnos" className="flex min-h-0 w-full flex-1 flex-col gap-[18px] p-6">
      <div className="flex items-center justify-between gap-4"><div className="space-y-2"><Esqueleto className="h-4 w-32" /><Esqueleto className="h-3 w-72" /></div><Esqueleto className="h-[34px] w-[200px] rounded-[7px]" /></div>
      <div className="flex min-h-0 flex-1 flex-col gap-[18px] lg:flex-row">
        <Esqueleto className="h-[460px] rounded-[20px] lg:w-[248px]" />
        <Esqueleto className="h-[460px] rounded-[20px] lg:w-[300px]" />
        <Esqueleto className="h-[460px] flex-1 rounded-[20px]" />
      </div>
    </ZonaEsqueleto>
  )
}

export function GraficoPagosEsqueleto() {
  return <ZonaEsqueleto que="la recaudación" className="rounded-[14px] bg-surface p-[18px]"><Esqueleto className="h-4 w-40" /><Esqueleto className="mt-2 h-3 w-72" /><div className="mt-5 flex gap-2"><Esqueleto className="h-[30px] w-24 rounded-full" /><Esqueleto className="h-[30px] w-24 rounded-full" /><Esqueleto className="h-[30px] w-24 rounded-full" /></div><Esqueleto className="mt-5 h-[244px] w-full rounded-[10px]" /></ZonaEsqueleto>
}

export function TotalesPagosEsqueleto() {
  return <ZonaEsqueleto que="los totales de pagos" className="grid gap-[18px] sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <Esqueleto key={i} className="h-[136px] rounded-[14px]" />)}</ZonaEsqueleto>
}

export function HorarioAulaEsqueleto() {
  return <ZonaEsqueleto que="el horario" className="space-y-4 pt-[18px]"><Esqueleto className="h-4 w-52" /><Esqueleto className="h-[370px] w-full rounded-[14px]" /></ZonaEsqueleto>
}
