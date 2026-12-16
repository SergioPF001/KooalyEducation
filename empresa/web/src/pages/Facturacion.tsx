import { useEffect, useState } from 'react'
import { Building2, CircleDollarSign, CreditCard, Download, FileText, FlaskConical, LoaderCircle, Plus, Receipt, Star, Trash2 } from 'lucide-react'
import { api, mensajeAmable } from '../lib/api'
import { useDatos } from '../lib/usarDatos'
import { fecha, METODO_PAGO, numeroComprobante, soles } from '../lib/formato'
import type { Comprobante, FormasPago, MetodoPago } from '../lib/tipos'
import { Aviso, Boton, Campo, Cargando, Dialogo, Encabezado, Insignia, Metrica, Selector, Tarjeta, Vacio, unir } from '../components/ui'
import FormularioIzipay, { type RespuestaFormulario } from '../components/FormularioIzipay'
import { PagoEnLineaPronto, TextoTarjeta } from '../components/PagoDialogo'

type Registro = { modo: 'simulado' | 'inactivo' } | { modo: 'izipay'; ordenId: string; formToken: string; clavePublica: string; endpoint: string }

/** Agregar una tarjeta sin pagar nada (formulario de Izipay en modo registro). Se monta al abrirse. */
function AgregarTarjeta({ onCerrar, onLista }: { onCerrar: () => void; onLista: (l: MetodoPago[]) => void }) {
  const [registro, setRegistro] = useState<Registro | null>(null)
  const [marca, setMarca] = useState('Visa')
  const [fallo, setFallo] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)

  useEffect(() => {
    let vigente = true
    api<Registro>('/metodos-pago/registro', 'POST')
      .then((r) => vigente && setRegistro(r))
      .catch((e: unknown) => vigente && setFallo(mensajeAmable(e)))
    return () => {
      vigente = false
    }
  }, [])

  async function guardar(promesa: Promise<MetodoPago[]>) {
    setOcupado(true)
    setFallo(null)
    try {
      onLista(await promesa)
      onCerrar()
    } catch (e) {
      setFallo(mensajeAmable(e))
    } finally {
      setOcupado(false)
    }
  }

  return (
    <Dialogo abierto titulo="Agregar tarjeta" onCerrar={onCerrar} ancho="max-w-md">
      {fallo && (
        <div className="mb-4">
          <Aviso tono="error">{fallo}</Aviso>
        </div>
      )}
      {!registro && !fallo && (
        <p className="flex items-center gap-2 py-6 text-sm text-on-surface-variant">
          <LoaderCircle size={18} className="animate-spin" /> Preparando el formulario…
        </p>
      )}
      {registro?.modo === 'inactivo' && <PagoEnLineaPronto asunto="Hola, quiero pagar por transferencia mi suscripción de Kooaly." />}
      {registro?.modo === 'simulado' && (
        <div className="flex flex-col gap-4">
          <Aviso tono="aviso" titulo="Modo de prueba">
            Sin Izipay configurado se agrega una tarjeta ficticia (no se pide ni guarda ningún número real).
          </Aviso>
          <Selector etiqueta="Marca" value={marca} onChange={(e) => setMarca(e.target.value)}>
            <option>Visa</option>
            <option>Mastercard</option>
            <option>American Express</option>
            <option>Diners Club</option>
          </Selector>
          <Boton icono={<FlaskConical size={16} />} cargando={ocupado} className="h-11" onClick={() => void guardar(api<MetodoPago[]>('/metodos-pago/simular', 'POST', { marca }))}>
            Agregar tarjeta de prueba
          </Boton>
        </div>
      )}
      {registro?.modo === 'izipay' && (
        <>
          <p className="mb-4 text-sm text-text-secondary">Guardamos la tarjeta para tus próximos pagos. No se hace ningún cobro ahora.</p>
          <FormularioIzipay
            endpoint={registro.endpoint}
            clavePublica={registro.clavePublica}
            formToken={registro.formToken}
            alEnviar={(r: RespuestaFormulario) => void guardar(api<MetodoPago[]>('/metodos-pago/izipay/retorno', 'POST', r))}
            alFallar={setFallo}
          />
        </>
      )}
    </Dialogo>
  )
}

export function TablaComprobantes({ lista, equipo }: { lista: Comprobante[]; equipo?: boolean }) {
  return (
    <div className="overflow-x-auto rounded-[9px] border border-outline-variant bg-surface">
      <table className="w-full min-w-[720px] text-sm">
        <thead>
          <tr className="border-b border-outline-variant bg-surface-container-low text-left text-xs text-on-surface-variant">
            <th className="px-5 py-3 font-medium">Comprobante</th>
            <th className="px-3 py-3 font-medium">Fecha</th>
            <th className="px-3 py-3 font-medium">Concepto</th>
            <th className="px-3 py-3 font-medium">Medio</th>
            <th className="px-3 py-3 text-right font-medium">Monto</th>
            <th className="px-5 py-3" />
          </tr>
        </thead>
        <tbody className="divide-y divide-outline-variant">
          {lista.map((c) => (
            <tr key={c.id}>
              <td className="px-5 py-3 font-semibold whitespace-nowrap">{numeroComprobante(c.comprobante)}</td>
              <td className="px-3 py-3 whitespace-nowrap text-text-secondary">{fecha(c.pagado_en)}</td>
              <td className="px-3 py-3">
                <p className="font-medium">{c.concepto}</p>
                <p className="text-xs text-on-surface-variant">
                  {c.nombre_institucion}
                  {equipo && ` · ${c.cliente_nombre}`}
                </p>
              </td>
              <td className="px-3 py-3 whitespace-nowrap text-text-secondary">{METODO_PAGO[c.metodo ?? ''] ?? c.metodo}</td>
              <td className="px-3 py-3 text-right font-semibold whitespace-nowrap">{soles(c.monto)}</td>
              <td className="px-5 py-3 text-right">
                <a
                  href={`/api/v1/facturas/${c.id}/pdf`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-outline-variant px-2.5 text-xs font-semibold hover:bg-surface-hover"
                >
                  <Download size={14} strokeWidth={2.25} /> PDF
                </a>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Facturación del cliente: tarjetas guardadas y comprobantes de pago. */
export function Facturacion() {
  const metodos = useDatos<MetodoPago[]>('/metodos-pago')
  const comprobantes = useDatos<Comprobante[]>('/facturas')
  const formas = useDatos<FormasPago>('/formas-pago')
  const [lista, setLista] = useState<MetodoPago[] | null>(null)
  const [agregando, setAgregando] = useState(false)
  const [borrar, setBorrar] = useState<MetodoPago | null>(null)
  const [ocupado, setOcupado] = useState<string | null>(null)
  const [fallo, setFallo] = useState<string | null>(null)
  const tarjetas = lista ?? metodos.datos ?? []
  // Si ya guardó alguna, la sigue viendo para poder quitarla.
  const conTarjetas = Boolean(formas.datos?.guardarTarjeta) || tarjetas.length > 0

  async function accion(clave: string, promesa: () => Promise<MetodoPago[]>) {
    setOcupado(clave)
    setFallo(null)
    try {
      setLista(await promesa())
      setBorrar(null)
    } catch (e) {
      setFallo(mensajeAmable(e))
    } finally {
      setOcupado(null)
    }
  }

  const total = (comprobantes.datos ?? []).reduce((t, c) => t + c.monto, 0)
  const instituciones = new Set((comprobantes.datos ?? []).map(c => c.nombre_institucion)).size

  return (
    <>
      <Encabezado titulo="Facturación" descripcion={conTarjetas ? 'Tus tarjetas guardadas y los comprobantes de cada pago.' : 'Los comprobantes de cada pago.'} />
      {fallo && (
        <div className="mb-5">
          <Aviso tono="error">{fallo}</Aviso>
        </div>
      )}

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metrica titulo="Total pagado" valor={soles(total)} detalle="Pagos registrados" icono={<CircleDollarSign size={20} />} tono="violeta" />
        <Metrica titulo="Comprobantes" valor={comprobantes.datos?.length ?? 0} detalle="Documentos disponibles" icono={<Receipt size={20} />} tono="azul" />
        {conTarjetas && <Metrica titulo="Métodos de pago" valor={tarjetas.length} detalle="Tarjetas guardadas" icono={<CreditCard size={20} />} tono="naranja" />}
        <Metrica titulo="Instituciones" valor={instituciones} detalle="Con pagos registrados" icono={<Building2 size={20} />} tono="rosa" />
      </div>

      {conTarjetas && <Tarjeta
        className="mb-6"
        titulo="Métodos de pago"
        icono={<CreditCard size={18} strokeWidth={2} className="text-on-surface-variant" />}
        accion={formas.datos?.guardarTarjeta && <Boton variante="secundario" icono={<Plus size={16} />} onClick={() => setAgregando(true)}>Agregar tarjeta</Boton>}
      >
        {metodos.cargando && !metodos.datos ? (
          <Cargando />
        ) : tarjetas.length === 0 ? (
          <p className="text-sm text-on-surface-variant">No tienes tarjetas guardadas. Puedes agregar una ahora o marcar «guardar tarjeta» al pagar.</p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {tarjetas.map((m) => (
              <li key={m.id} className={unir('flex items-center gap-3 rounded-[8px] border px-4 py-3.5', m.predeterminado ? 'border-on-surface' : 'border-outline-variant')}>
                <CreditCard size={20} strokeWidth={2} className="shrink-0 text-on-surface-variant" />
                <span className="min-w-0 flex-1">
                  <TextoTarjeta m={m} />
                </span>
                {m.proveedor === 'simulado' && <Insignia>Prueba</Insignia>}
                {!m.predeterminado && (
                  <button
                    type="button"
                    title="Usar como predeterminada"
                    aria-label="Usar como predeterminada"
                    disabled={ocupado !== null}
                    onClick={() => void accion(`pre${m.id}`, () => api<MetodoPago[]>(`/metodos-pago/${m.id}/predeterminado`, 'POST'))}
                    className="rounded-[8px] p-2 text-on-surface-variant hover:bg-surface-hover hover:text-on-surface"
                  >
                    {ocupado === `pre${m.id}` ? <LoaderCircle size={16} className="animate-spin" /> : <Star size={16} strokeWidth={2} />}
                  </button>
                )}
                <button
                  type="button"
                  title="Eliminar tarjeta"
                  aria-label="Eliminar tarjeta"
                  onClick={() => setBorrar(m)}
                  className="rounded-[8px] p-2 text-on-surface-variant hover:bg-surface-hover hover:text-error"
                >
                  <Trash2 size={16} strokeWidth={2} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>}

      <Tarjeta titulo="Comprobantes" icono={<FileText size={18} className="text-on-surface-variant" />} accion={<span className="text-xs text-on-surface-variant">Uno por cada pago, en PDF</span>}>
        {comprobantes.error && <Aviso tono="error">{comprobantes.error}</Aviso>}
        {comprobantes.cargando && !comprobantes.datos ? (
          <Cargando />
        ) : !comprobantes.datos?.length ? (
          <Vacio icono={<FileText size={28} strokeWidth={1.75} />} titulo="Aún no tienes comprobantes" texto="Cuando pagues tu suscripción, el comprobante aparecerá aquí." />
        ) : (
          <TablaComprobantes lista={comprobantes.datos} />
        )}
      </Tarjeta>

      {agregando && <AgregarTarjeta onCerrar={() => setAgregando(false)} onLista={setLista} />}
      <Dialogo abierto={borrar !== null} titulo="Eliminar tarjeta" onCerrar={() => setBorrar(null)} ancho="max-w-md">
        {borrar && (
          <div className="flex flex-col gap-4">
            <p className="text-sm text-text-secondary">
              ¿Eliminar la tarjeta <span className="font-semibold text-on-surface">{borrar.marca} •••• {borrar.ultimos4}</span>? Ya no podrás usarla para pagar; los pagos hechos con ella no cambian.
            </p>
            <div className="flex justify-end gap-2">
              <Boton variante="secundario" onClick={() => setBorrar(null)}>Volver</Boton>
              <Boton variante="peligro" cargando={ocupado === 'borrar'} onClick={() => void accion('borrar', () => api<MetodoPago[]>(`/metodos-pago/${borrar.id}`, 'DELETE'))}>
                Eliminar
              </Boton>
            </div>
          </div>
        )}
      </Dialogo>
    </>
  )
}

/** Todos los comprobantes emitidos, para el equipo (contabilidad, conciliación). */
export function FacturasEquipo() {
  const { datos, cargando, error } = useDatos<Comprobante[]>('/facturas')
  const [buscar, setBuscar] = useState('')
  const q = buscar.trim().toLowerCase()
  const lista = (datos ?? []).filter((c) => !q || `${numeroComprobante(c.comprobante)} ${c.nombre_institucion} ${c.cliente_nombre} ${c.concepto}`.toLowerCase().includes(q))
  const delMes = (datos ?? []).filter((c) => c.pagado_en.slice(0, 7) === new Date().toISOString().slice(0, 7)).reduce((t, c) => t + c.monto, 0)
  const total = (datos ?? []).reduce((t, c) => t + c.monto, 0)
  const instituciones = new Set((datos ?? []).map(c => c.nombre_institucion)).size
  return (
    <>
      <Encabezado titulo="Facturas" descripcion="Comprobantes de todos los pagos recibidos." />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metrica titulo="Cobrado este mes" valor={soles(delMes)} detalle="Pagos de este periodo" icono={<CircleDollarSign size={20} />} tono="violeta" />
        <Metrica titulo="Total facturado" valor={soles(total)} detalle="Comprobantes disponibles" icono={<Receipt size={20} />} tono="azul" />
        <Metrica titulo="Comprobantes" valor={datos?.length ?? 0} detalle="Emitidos y registrados" icono={<FileText size={20} />} tono="naranja" />
        <Metrica titulo="Instituciones" valor={instituciones} detalle="Con comprobantes" icono={<Building2 size={20} />} tono="rosa" />
      </div>
      <div className="mb-5 max-w-sm">
        <Campo aria-label="Buscar" placeholder="Buscar por número, institución o cliente" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
      </div>
      {error && <Aviso tono="error">{error}</Aviso>}
      {cargando && !datos ? (
        <Cargando />
      ) : !lista.length ? (
        <Vacio icono={<FileText size={28} strokeWidth={1.75} />} titulo={q ? 'Sin resultados' : 'Todavía no hay comprobantes'} />
      ) : (
        <TablaComprobantes lista={lista} equipo />
      )}
    </>
  )
}
