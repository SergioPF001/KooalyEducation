import { useState, type FormEvent } from 'react'
import {
  Building2,
  Check,
  Copy,
  CreditCard,
  Hash,
  KeyRound,
  Plus,
  Smartphone,
  Store,
  Trash2,
  UserRound,
} from 'lucide-react'
import {
  BASE_API,
  Esqueleto,
  mensajeAmable,
  type AjustesCobro,
  type CuentaBancaria,
  type ModoIzipay,
} from '@kooaly/api'
import { Campo, Casilla, Entrada, Radio, Seccion, type SeccionForm } from '../ui/formulario'
import SelectMenu from '../ui/SelectMenu'
import { BOTON_FANTASMA, BOTON_PRIMARIO, BOTON_SECUNDARIO } from '../ui/boton'
import { useAjustesCobro } from '../../datos'

/* ────────────────────────────────────────────────────────────
   A dónde pagan las familias y el pago en línea.

   Las cuentas, Yape y Plin salen tal cual en el portal de padres,
   junto a cada pensión. Las credenciales de Izipay se guardan
   cifradas en el servidor: la contraseña y la clave HMAC nunca
   vuelven a esta pantalla, solo se dice si están cargadas, y se
   escriben únicamente para reemplazarlas.
   ──────────────────────────────────────────────────────────── */

/** URL que Izipay llama al final de cada pago; se pega en su Back Office. */
const URL_IPN = `${BASE_API}/tesoreria/pasarela/izipay/ipn`

const CUENTA_NUEVA: CuentaBancaria = {
  banco: '',
  tipo: 'ahorros',
  moneda: 'PEN',
  numero: '',
  cci: null,
  titular: '',
}

type Borrador = {
  cuentas: CuentaBancaria[]
  yapeNumero: string
  yapeTitular: string
  plinNumero: string
  plinTitular: string
  instrucciones: string
  activo: boolean
  modo: ModoIzipay
  usuario: string
  clavePublica: string
  /** Vacías: no se tocan. Escritas: reemplazan la guardada. */
  contrasena: string
  claveHmac: string
}

function desdeServidor(a: AjustesCobro | null | undefined): Borrador {
  return {
    cuentas: a?.cuentasBancarias ?? [],
    yapeNumero: a?.yape?.numero ?? '',
    yapeTitular: a?.yape?.titular ?? '',
    plinNumero: a?.plin?.numero ?? '',
    plinTitular: a?.plin?.titular ?? '',
    instrucciones: a?.instrucciones ?? '',
    activo: a?.izipay.activo ?? false,
    modo: a?.izipay.modo ?? 'prueba',
    usuario: a?.izipay.usuario ?? '',
    clavePublica: a?.izipay.clavePublica ?? '',
    contrasena: '',
    claveHmac: '',
  }
}

const CELULAR = /^9\d{8}$/

export default function CobrosEnLinea({ seccion }: { seccion: SeccionForm }) {
  const { ajustes, cargando, guardar } = useAjustesCobro()

  /* `null` es «sin tocar»: se ve lo del servidor y, si otra pestaña lo cambia,
     se ve lo nuevo. Al escribir, manda lo escrito. */
  const [escrito, setEscrito] = useState<Borrador | null>(null)
  const b = escrito ?? desdeServidor(ajustes)
  const cambiar = (cambios: Partial<Borrador>) => {
    setEscrito(actual => ({ ...(actual ?? b), ...cambios }))
    setError('')
    setHecho(false)
  }
  const cambiarCuenta = (i: number, cambios: Partial<CuentaBancaria>) =>
    cambiar({ cuentas: b.cuentas.map((c, j) => (j === i ? { ...c, ...cambios } : c)) })

  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const [hecho, setHecho] = useState(false)
  const [copiado, setCopiado] = useState(false)

  function validar(): string | null {
    for (const [i, c] of b.cuentas.entries()) {
      if (!c.banco.trim() || !c.numero.trim() || !c.titular.trim()) {
        return `A la cuenta ${i + 1} le falta el banco, el número o el titular.`
      }
      if (c.cci && c.cci.replace(/-/g, '').length !== 20) {
        return `El CCI de la cuenta ${i + 1} tiene que tener 20 dígitos.`
      }
    }
    for (const [nombre, numero, titular] of [
      ['Yape', b.yapeNumero, b.yapeTitular],
      ['Plin', b.plinNumero, b.plinTitular],
    ] as const) {
      if (numero && !CELULAR.test(numero)) return `El número de ${nombre} tiene que ser un celular de 9 dígitos.`
      if (numero && titular.trim().length < 2) return `Poné el titular del ${nombre}.`
    }
    if (b.activo) {
      if (!b.usuario.trim() || !b.clavePublica.trim()) {
        return 'Para activar el pago en línea, completá el usuario y la clave pública de Izipay.'
      }
      if (!b.contrasena && !ajustes?.izipay.contrasenaGuardada) return 'Falta la contraseña de Izipay.'
      if (!b.claveHmac && !ajustes?.izipay.claveHmacGuardada) return 'Falta la clave HMAC-SHA-256 de Izipay.'
    }
    return null
  }

  async function enviar(e: FormEvent) {
    e.preventDefault()
    const problema = validar()
    if (problema) return setError(problema)

    setGuardando(true)
    try {
      await guardar({
        cuentasBancarias: b.cuentas.map(c => ({
          banco: c.banco.trim(),
          tipo: c.tipo,
          moneda: c.moneda,
          numero: c.numero.trim(),
          cci: c.cci?.trim() || null,
          titular: c.titular.trim(),
        })),
        yape: b.yapeNumero ? { numero: b.yapeNumero, titular: b.yapeTitular.trim() } : null,
        plin: b.plinNumero ? { numero: b.plinNumero, titular: b.plinTitular.trim() } : null,
        instrucciones: b.instrucciones.trim() || null,
        izipay: {
          activo: b.activo,
          modo: b.modo,
          usuario: b.usuario.trim() || null,
          clavePublica: b.clavePublica.trim() || null,
          ...(b.contrasena ? { contrasena: b.contrasena.trim() } : {}),
          ...(b.claveHmac ? { claveHmac: b.claveHmac.trim() } : {}),
        },
      })
      setEscrito(null)
      setHecho(true)
    } catch (problema) {
      setError(mensajeAmable(problema))
    } finally {
      setGuardando(false)
    }
  }

  async function copiarIpn() {
    try {
      await navigator.clipboard.writeText(URL_IPN)
      setCopiado(true)
      window.setTimeout(() => setCopiado(false), 1600)
    } catch {
      /* Sin permiso del portapapeles: la URL sigue a la vista para copiarla a mano. */
    }
  }

  if (cargando && !ajustes) {
    return (
      <Seccion id={seccion.id} titulo={seccion.titulo} descripcion={seccion.descripcion}>
        <Esqueleto className="h-40 w-full rounded-[10px]" />
      </Seccion>
    )
  }

  return (
    <Seccion id={seccion.id} titulo={seccion.titulo} descripcion={seccion.descripcion}>
      <form onSubmit={e => void enviar(e)} className="flex flex-col gap-6">
        {/* ── Cuentas bancarias ───────────────────────────── */}
        <div className="flex flex-col gap-3">
          <Subtitulo
            titulo="Cuentas bancarias"
            texto="Para transferencias y depósitos. Las familias las ven junto a cada pensión."
          />

          {b.cuentas.length === 0 && (
            <p className="text-[11px] font-medium text-on-surface-variant">Todavía no hay cuentas.</p>
          )}

          {b.cuentas.map((c, i) => (
            <div key={i} className="flex flex-col gap-3 rounded-[10px] bg-surface-container-low p-3">
              <div className="flex items-center justify-between gap-3">
                <p className="text-[11px] font-semibold text-on-surface">Cuenta {i + 1}</p>
                <button
                  type="button"
                  onClick={() => cambiar({ cuentas: b.cuentas.filter((_, j) => j !== i) })}
                  aria-label={`Quitar la cuenta ${i + 1}`}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-[7px] text-on-surface-variant transition-colors hover:bg-error-container hover:text-error"
                >
                  <Trash2 size={14} strokeWidth={1.75} />
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <Campo etiqueta="Banco">
                  <Entrada
                    icono={Building2}
                    value={c.banco}
                    onChange={e => cambiarCuenta(i, { banco: e.target.value.slice(0, 60) })}
                    placeholder="BCP, BBVA, Interbank…"
                  />
                </Campo>
                <Campo etiqueta="Tipo">
                  <SelectMenu
                    etiqueta="Tipo de cuenta"
                    valor={c.tipo}
                    onCambio={v => cambiarCuenta(i, { tipo: v as CuentaBancaria['tipo'] })}
                    opciones={[
                      { valor: 'ahorros', etiqueta: 'Ahorros' },
                      { valor: 'corriente', etiqueta: 'Corriente' },
                    ]}
                  />
                </Campo>
                <Campo etiqueta="Moneda">
                  <SelectMenu
                    etiqueta="Moneda"
                    valor={c.moneda}
                    onCambio={v => cambiarCuenta(i, { moneda: v as CuentaBancaria['moneda'] })}
                    opciones={[
                      { valor: 'PEN', etiqueta: 'Soles (S/)' },
                      { valor: 'USD', etiqueta: 'Dólares (US$)' },
                    ]}
                  />
                </Campo>
                <Campo etiqueta="Número de cuenta">
                  <Entrada
                    icono={CreditCard}
                    value={c.numero}
                    onChange={e => cambiarCuenta(i, { numero: e.target.value.replace(/[^\d-]/g, '').slice(0, 30) })}
                    inputMode="numeric"
                    placeholder="191-12345678-0-12"
                  />
                </Campo>
                <Campo etiqueta="CCI" pista="Código de cuenta interbancario, 20 dígitos. Para transferir desde otro banco.">
                  <Entrada
                    icono={Hash}
                    value={c.cci ?? ''}
                    onChange={e => cambiarCuenta(i, { cci: e.target.value.replace(/[^\d-]/g, '').slice(0, 24) || null })}
                    inputMode="numeric"
                    placeholder="002-191-112345678012-55"
                  />
                </Campo>
                <Campo etiqueta="Titular">
                  <Entrada
                    icono={UserRound}
                    value={c.titular}
                    onChange={e => cambiarCuenta(i, { titular: e.target.value.slice(0, 120) })}
                    placeholder="Razón social del colegio"
                  />
                </Campo>
              </div>
            </div>
          ))}

          {b.cuentas.length < 10 && (
            <button
              type="button"
              onClick={() => cambiar({ cuentas: [...b.cuentas, { ...CUENTA_NUEVA }] })}
              className={`${BOTON_FANTASMA} self-start`}
            >
              <Plus size={14} strokeWidth={2.25} />
              Agregar cuenta
            </button>
          )}
        </div>

        <div className="h-px bg-outline-variant" />

        {/* ── Billeteras ──────────────────────────────────── */}
        <div className="flex flex-col gap-3">
          <Subtitulo
            titulo="Yape y Plin"
            texto="El celular al que las familias pueden yapear o plinear. Déjalo vacío si no se usa."
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo etiqueta="Número de Yape">
              <Entrada
                icono={Smartphone}
                value={b.yapeNumero}
                onChange={e => cambiar({ yapeNumero: e.target.value.replace(/\D/g, '').slice(0, 9) })}
                inputMode="tel"
                placeholder="987654321"
              />
            </Campo>
            <Campo etiqueta="Titular del Yape">
              <Entrada
                icono={UserRound}
                value={b.yapeTitular}
                onChange={e => cambiar({ yapeTitular: e.target.value.slice(0, 120) })}
                placeholder="Como aparece en la app"
              />
            </Campo>
            <Campo etiqueta="Número de Plin">
              <Entrada
                icono={Smartphone}
                value={b.plinNumero}
                onChange={e => cambiar({ plinNumero: e.target.value.replace(/\D/g, '').slice(0, 9) })}
                inputMode="tel"
                placeholder="987654321"
              />
            </Campo>
            <Campo etiqueta="Titular del Plin">
              <Entrada
                icono={UserRound}
                value={b.plinTitular}
                onChange={e => cambiar({ plinTitular: e.target.value.slice(0, 120) })}
                placeholder="Como aparece en la app"
              />
            </Campo>
          </div>

          <Campo etiqueta="Indicaciones para las familias" pista="Sale debajo de las cuentas en el portal de padres.">
            <textarea
              value={b.instrucciones}
              onChange={e => cambiar({ instrucciones: e.target.value.slice(0, 500) })}
              rows={3}
              placeholder="Ej. Después de transferir, enviá la constancia a tesorería indicando el nombre del alumno."
              className="w-full resize-none rounded-[7px] border border-outline-variant bg-surface px-4 py-3 text-xs text-on-surface outline-none transition-colors placeholder:text-on-surface-variant focus:border-primary"
            />
          </Campo>
        </div>

        <div className="h-px bg-outline-variant" />

        {/* ── Izipay ──────────────────────────────────────── */}
        <div className="flex flex-col gap-3">
          <Subtitulo
            titulo="Pago en línea con Izipay"
            texto="Con esto las familias pagan las pensiones desde su portal con tarjeta, Yape o Plin, y el pago se registra solo, con su boleta."
          />

          <Casilla
            marcada={b.activo}
            onCambio={() => cambiar({ activo: !b.activo })}
            titulo="Activar el pago en línea"
            descripcion="Muestra el botón «Pagar ahora» en el portal de padres. Para activarlo hacen falta las cuatro credenciales."
          />

          <div className="flex flex-wrap gap-x-6">
            <Radio nombre="modo-izipay" marcado={b.modo === 'prueba'} onCambio={() => cambiar({ modo: 'prueba' })} titulo="Modo de prueba" />
            <Radio nombre="modo-izipay" marcado={b.modo === 'produccion'} onCambio={() => cambiar({ modo: 'produccion' })} titulo="Producción (cobros reales)" />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Campo etiqueta="Usuario (ID de tienda)" pista="Back Office de Izipay → Configuración → Tienda → Claves de API REST.">
              <Entrada
                icono={Store}
                value={b.usuario}
                onChange={e => cambiar({ usuario: e.target.value.trim().slice(0, 40) })}
                placeholder="12345678"
                autoComplete="off"
              />
            </Campo>
            <Campo etiqueta="Clave pública">
              <Entrada
                icono={KeyRound}
                value={b.clavePublica}
                onChange={e => cambiar({ clavePublica: e.target.value.trim().slice(0, 200) })}
                placeholder={b.modo === 'prueba' ? '12345678:testpublickey_…' : '12345678:publickey_…'}
                autoComplete="off"
              />
            </Campo>
            <Campo etiqueta="Contraseña" pista="Se guarda cifrada y no se vuelve a mostrar.">
              <Entrada
                icono={KeyRound}
                type="password"
                value={b.contrasena}
                onChange={e => cambiar({ contrasena: e.target.value.slice(0, 200) })}
                placeholder={
                  ajustes?.izipay.contrasenaGuardada
                    ? 'Guardada · escribí una para reemplazarla'
                    : b.modo === 'prueba'
                      ? 'testpassword_…'
                      : 'prodpassword_…'
                }
                autoComplete="new-password"
              />
            </Campo>
            <Campo etiqueta="Clave HMAC-SHA-256" pista="Firma los resultados que llegan al navegador. Se guarda cifrada.">
              <Entrada
                icono={KeyRound}
                type="password"
                value={b.claveHmac}
                onChange={e => cambiar({ claveHmac: e.target.value.slice(0, 200) })}
                placeholder={ajustes?.izipay.claveHmacGuardada ? 'Guardada · escribí una para reemplazarla' : 'Clave HMAC-SHA-256'}
                autoComplete="new-password"
              />
            </Campo>
          </div>

          <Campo
            etiqueta="URL de notificación (IPN)"
            pista="Pegala en el Back Office de Izipay: Configuración → Reglas de notificación → URL de notificación al final del pago."
          >
            <div className="flex h-11 items-center gap-2.5 rounded-[7px] border border-outline-variant bg-surface-container-low px-4">
              <code className="min-w-0 flex-1 truncate text-[11px] text-on-surface">{URL_IPN}</code>
              <button
                type="button"
                onClick={() => void copiarIpn()}
                aria-label="Copiar la URL de notificación"
                className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-primary"
              >
                {copiado ? <Check size={13} strokeWidth={2} /> : <Copy size={13} strokeWidth={1.75} />}
                {copiado ? 'Copiada' : 'Copiar'}
              </button>
            </div>
          </Campo>

          <p className="text-[11px] leading-4 text-on-surface-variant">
            Las credenciales se obtienen en el Back Office de Izipay, en las claves de la API REST. También es obligatorio
            configurar la URL de notificación anterior y probar un pago aprobado y uno rechazado antes de cobrar de verdad.
            Al pasar a producción, cambiá el modo y las cuatro claves.
          </p>
        </div>

        {/* ── Guardar ─────────────────────────────────────── */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="min-w-0 text-[11px] font-medium">
            {error ? (
              <span className="text-error">{error}</span>
            ) : hecho ? (
              <span className="text-tertiary">Guardado. Las familias ya lo ven en su portal.</span>
            ) : null}
          </p>
          <div className="flex gap-2">
            {escrito && (
              <button type="button" onClick={() => setEscrito(null)} className={BOTON_SECUNDARIO}>
                Descartar
              </button>
            )}
            <button type="submit" disabled={!escrito || guardando} className={BOTON_PRIMARIO}>
              <Check size={14} strokeWidth={2.25} />
              {guardando ? 'Guardando…' : 'Guardar'}
            </button>
          </div>
        </div>
      </form>
    </Seccion>
  )
}

function Subtitulo({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <div>
      <h3 className="text-xs font-bold text-on-surface">{titulo}</h3>
      <p className="mt-0.5 text-[11px] leading-4 text-on-surface-variant">{texto}</p>
    </div>
  )
}
