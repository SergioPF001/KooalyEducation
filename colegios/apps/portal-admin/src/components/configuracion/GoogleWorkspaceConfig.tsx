import { useState, type FormEvent, type ReactNode } from 'react'
import { Check, CircleAlert, Copy, ExternalLink, Globe, Mail, PlugZap, ShieldCheck } from 'lucide-react'
import {
  api,
  Esqueleto,
  mensajeAmable,
  useConsulta,
  type EstadoGoogleWorkspace,
  type ResultadoPruebaGoogle,
} from '@kooaly/api'
import { Campo, Entrada, Seccion, type SeccionForm } from '../ui/formulario'
import { BOTON_FANTASMA, BOTON_PELIGRO, BOTON_PRIMARIO, BOTON_SECUNDARIO } from '../ui/boton'

/* ────────────────────────────────────────────────────────────
   Clases en vivo con el Google Workspace del colegio.

   El superadministrador de Google del colegio autoriza la cuenta
   de servicio de Kooaly en su consola —delegación de todo el
   dominio—; acá escribe su dominio y prueba la conexión. Desde
   ahí, cada clase en vivo se crea en el calendario del docente,
   que queda como anfitrión, con la licencia de Meet del colegio.
   Sin conectar, las clases siguen con la cuenta de Kooaly.
   ──────────────────────────────────────────────────────────── */

/** La página de delegación de todo el dominio en la consola de Google. */
const CONSOLA_DELEGACION = 'https://admin.google.com/ac/owl/domainwidedelegation'

const FECHA = new Intl.DateTimeFormat('es-PE', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'America/Lima',
})

const fecha = (iso: string) => FECHA.format(new Date(iso)).replace('.', '')

export default function GoogleWorkspaceConfig({ seccion }: { seccion: SeccionForm }) {
  const consulta = useConsulta(senal => api.googleWorkspace(senal), [], { temas: ['institucion'] })
  /* Lo que devuelven guardar, quitar y probar reemplaza a lo cargado. */
  const [propio, setPropio] = useState<EstadoGoogleWorkspace | null>(null)
  const estado = propio ?? consulta.datos

  const [dominioEscrito, setDominioEscrito] = useState<string | null>(null)
  const dominio = dominioEscrito ?? estado?.dominio ?? ''
  const [guardando, setGuardando] = useState(false)
  const [errorDominio, setErrorDominio] = useState('')

  const [correoPrueba, setCorreoPrueba] = useState('')
  const [probando, setProbando] = useState(false)
  const [prueba, setPrueba] = useState<ResultadoPruebaGoogle | null>(null)
  const [errorPrueba, setErrorPrueba] = useState('')

  const [confirmandoQuitar, setConfirmandoQuitar] = useState(false)
  const [quitando, setQuitando] = useState(false)

  if (!estado) {
    return (
      <Seccion id={seccion.id} titulo={seccion.titulo} descripcion={seccion.descripcion}>
        {consulta.error ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-on-surface-variant">
              No se pudo cargar la conexión con Google. {mensajeAmable(consulta.error)}
            </p>
            <button type="button" onClick={consulta.recargar} className={BOTON_SECUNDARIO}>
              Reintentar
            </button>
          </div>
        ) : (
          <Esqueleto className="h-40 w-full rounded-[10px]" />
        )}
      </Seccion>
    )
  }

  const verificado = Boolean(estado.dominio && estado.verificadoEn)
  const cambioDominio = dominioEscrito !== null && dominioEscrito.trim().toLowerCase() !== (estado.dominio ?? '')

  async function guardarDominio(e: FormEvent) {
    e.preventDefault()
    if (!dominio.trim()) return setErrorDominio('Escribe el dominio del correo institucional.')
    setGuardando(true)
    setErrorDominio('')
    try {
      const nuevo = await api.guardarDominioGoogle(dominio.trim())
      setPropio(nuevo)
      setDominioEscrito(null)
      setPrueba(null)
    } catch (problema) {
      setErrorDominio(mensajeAmable(problema))
    } finally {
      setGuardando(false)
    }
  }

  async function probar() {
    setProbando(true)
    setPrueba(null)
    setErrorPrueba('')
    try {
      const resultado = await api.probarGoogleWorkspace(correoPrueba.trim() || undefined)
      setPrueba(resultado)
      setPropio(await api.googleWorkspace())
    } catch (problema) {
      setErrorPrueba(mensajeAmable(problema))
    } finally {
      setProbando(false)
    }
  }

  async function quitar() {
    setQuitando(true)
    try {
      setPropio(await api.quitarGoogleWorkspace())
      setDominioEscrito(null)
      setPrueba(null)
      setConfirmandoQuitar(false)
    } catch (problema) {
      setErrorDominio(mensajeAmable(problema))
    } finally {
      setQuitando(false)
    }
  }

  return (
    <Seccion id={seccion.id} titulo={seccion.titulo} descripcion={seccion.descripcion}>
      {/* ── Estado ──────────────────────────────────────── */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {verificado ? (
            <Pastilla tono="exito">Conectado</Pastilla>
          ) : estado.dominio ? (
            <Pastilla tono="aviso">Falta probar la conexión</Pastilla>
          ) : (
            <Pastilla tono="neutro">Sin conectar</Pastilla>
          )}
          {estado.dominio && <span className="text-xs font-semibold text-on-surface">@{estado.dominio}</span>}
        </div>
        <p className="text-[11px] leading-4 text-on-surface-variant">
          {verificado
            ? `Las clases en vivo de los docentes con correo @${estado.dominio} se crean en su propia cuenta, y ellos son los anfitriones. Última prueba correcta: ${fecha(estado.verificadoEn!)}.`
            : 'Mientras no esté conectado, las clases en vivo se crean con la cuenta de Kooaly, que es la anfitriona de cada reunión.'}
        </p>
        {estado.ultimoError && (
          <Aviso tono="error">
            La última clase no pudo crearse con tu Google Workspace y se creó con la cuenta de Kooaly
            {estado.ultimoErrorEn ? ` (${fecha(estado.ultimoErrorEn)})` : ''}: {estado.ultimoError}
          </Aviso>
        )}
        {!estado.disponible && (
          <Aviso tono="aviso">
            Kooaly todavía no activó esta conexión en su servidor. Escríbenos a soporte para habilitarla; mientras tanto,
            las clases se crean con la cuenta de Kooaly.
          </Aviso>
        )}
      </div>

      <div className="h-px bg-outline-variant" />

      {/* ── Paso 1 · Autorizar en Google ────────────────── */}
      <Paso numero={1} titulo="Autoriza a Kooaly en la consola de Google del colegio">
        <p className="text-[11px] leading-4 text-on-surface-variant">
          Lo hace una sola vez un superadministrador del Google Workspace del colegio. No compartas con Kooaly ninguna
          contraseña: la autorización se da desde tu consola.
        </p>
        <ol className="flex list-decimal flex-col gap-1.5 pl-4 text-[11px] leading-4 text-on-surface">
          <li>
            Entra a <strong>admin.google.com</strong> → Seguridad → Acceso y control de datos → Controles de API.
          </li>
          <li>
            En <strong>Delegación de todo el dominio</strong>, pulsa «Administrar delegación de todo el dominio» y luego
            «Añadir nuevo».
          </li>
          <li>
            Pega el <strong>ID de cliente</strong> y los <strong>permisos</strong> de abajo, y pulsa «Autorizar». Puede
            tardar unos minutos en aplicarse.
          </li>
        </ol>
        <div className="grid gap-3">
          <Copiable etiqueta="ID de cliente" valor={estado.clienteId} />
          <Copiable etiqueta="Permisos (alcances de OAuth)" valor={estado.permisos.join(',')} />
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <a
            href={CONSOLA_DELEGACION}
            target="_blank"
            rel="noopener noreferrer"
            className={`${BOTON_SECUNDARIO} self-start`}
          >
            <ExternalLink size={14} strokeWidth={2} aria-hidden />
            Abrir la consola de Google
          </a>
          <p className="flex min-w-0 flex-1 items-start gap-1.5 text-[11px] leading-4 text-on-surface-variant">
            <ShieldCheck size={14} strokeWidth={2} aria-hidden className="mt-px shrink-0" />
            Kooaly solo podrá crear y borrar los eventos de las clases y ver quién entra a sus reuniones. Puedes quitar el
            permiso cuando quieras, desde el mismo lugar.
          </p>
        </div>
      </Paso>

      <div className="h-px bg-outline-variant" />

      {/* ── Paso 2 · Dominio ────────────────────────────── */}
      <Paso numero={2} titulo="Escribe el dominio del correo institucional">
        <form onSubmit={e => void guardarDominio(e)} className="flex flex-col gap-3">
          <Campo
            etiqueta="Dominio"
            pista="El que va después de la @ en los correos de los docentes, por ejemplo colegio.edu.pe."
            error={errorDominio || undefined}
          >
            <Entrada
              icono={Globe}
              value={dominio}
              onChange={e => {
                setDominioEscrito(e.target.value.slice(0, 260))
                setErrorDominio('')
              }}
              placeholder="colegio.edu.pe"
              autoComplete="off"
              spellCheck={false}
              disabled={!estado.disponible}
            />
          </Campo>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[11px] leading-4 text-on-surface-variant">
              {estado.dominio
                ? `${estado.docentes.conDominio} de ${estado.docentes.total} docentes usan un correo @${estado.dominio} en Kooaly.${
                    estado.docentes.conDominio < estado.docentes.total
                      ? ' Los demás siguen con la cuenta de Kooaly hasta que su cuenta use el correo institucional.'
                      : ''
                  }`
                : 'Cada docente tiene que estar en Kooaly con su correo institucional para ser anfitrión de su clase.'}
            </p>
            <button
              type="submit"
              disabled={!estado.disponible || guardando || (!cambioDominio && Boolean(estado.dominio))}
              className={BOTON_PRIMARIO}
            >
              <Check size={14} strokeWidth={2.25} />
              {guardando ? 'Guardando…' : 'Guardar dominio'}
            </button>
          </div>
        </form>
      </Paso>

      <div className="h-px bg-outline-variant" />

      {/* ── Paso 3 · Probar ─────────────────────────────── */}
      <Paso numero={3} titulo="Prueba la conexión">
        <p className="text-[11px] leading-4 text-on-surface-variant">
          Kooaly crea una reunión de prueba en el calendario de una cuenta del colegio y la borra en el acto. Si no
          escribes un correo, prueba con el tuyo —si es del dominio— o con el de un docente.
        </p>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <Campo etiqueta="Probar con el correo de (opcional)">
              <Entrada
                icono={Mail}
                type="email"
                value={correoPrueba}
                onChange={e => setCorreoPrueba(e.target.value.slice(0, 254))}
                placeholder={estado.dominio ? `docente@${estado.dominio}` : 'docente@colegio.edu.pe'}
                autoComplete="off"
                disabled={!estado.disponible || !estado.dominio}
              />
            </Campo>
          </div>
          <button
            type="button"
            onClick={() => void probar()}
            disabled={!estado.disponible || !estado.dominio || probando || cambioDominio}
            className={BOTON_PRIMARIO}
          >
            <PlugZap size={14} strokeWidth={2.25} />
            {probando ? 'Probando…' : 'Probar conexión'}
          </button>
        </div>
        {cambioDominio && (
          <p className="text-[11px] text-on-surface-variant">Guarda el dominio nuevo antes de probar.</p>
        )}
        {prueba && (
          <Aviso tono={prueba.ok ? 'exito' : 'error'}>
            {prueba.ok ? prueba.mensaje : `No se pudo conectar con ${prueba.correo}. ${prueba.mensaje}`}
          </Aviso>
        )}
        {errorPrueba && <Aviso tono="error">{errorPrueba}</Aviso>}
      </Paso>

      {/* ── Desconectar ─────────────────────────────────── */}
      {estado.dominio && (
        <>
          <div className="h-px bg-outline-variant" />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="min-w-0 flex-1 text-[11px] leading-4 text-on-surface-variant">
              Al desconectar, las clases nuevas vuelven a crearse con la cuenta de Kooaly. Para quitarle el permiso a
              Kooaly, bórralo también en tu consola de Google.
            </p>
            {confirmandoQuitar ? (
              <div className="flex gap-2">
                <button type="button" onClick={() => setConfirmandoQuitar(false)} className={BOTON_FANTASMA}>
                  Cancelar
                </button>
                <button type="button" onClick={() => void quitar()} disabled={quitando} className={BOTON_PELIGRO}>
                  {quitando ? 'Desconectando…' : 'Sí, desconectar'}
                </button>
              </div>
            ) : (
              <button type="button" onClick={() => setConfirmandoQuitar(true)} className={BOTON_PELIGRO}>
                Desconectar
              </button>
            )}
          </div>
        </>
      )}
    </Seccion>
  )
}

function Paso({ numero, titulo, children }: { numero: number; titulo: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-xs font-bold text-on-surface">
        <span className="text-on-surface-variant">Paso {numero} · </span>
        {titulo}
      </h3>
      {children}
    </div>
  )
}

/** Un valor para pegar en la consola de Google, con su botón de copiar. */
function Copiable({ etiqueta, valor }: { etiqueta: string; valor: string | null }) {
  const [copiado, setCopiado] = useState(false)
  async function copiar() {
    if (!valor) return
    try {
      await navigator.clipboard.writeText(valor)
      setCopiado(true)
      window.setTimeout(() => setCopiado(false), 1600)
    } catch {
      /* Sin permiso del portapapeles: el valor sigue a la vista para copiarlo a mano. */
    }
  }
  return (
    <Campo etiqueta={etiqueta}>
      <div className="flex min-h-11 items-center gap-2.5 rounded-[7px] border border-outline-variant bg-surface-container-low px-4 py-2">
        <code className="min-w-0 flex-1 break-all text-[11px] text-on-surface">
          {valor ?? 'Pendiente: Kooaly todavía no lo configuró'}
        </code>
        {valor && (
          <button
            type="button"
            onClick={() => void copiar()}
            aria-label={`Copiar ${etiqueta.toLowerCase()}`}
            className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-primary"
          >
            {copiado ? <Check size={13} strokeWidth={2} /> : <Copy size={13} strokeWidth={1.75} />}
            {copiado ? 'Copiado' : 'Copiar'}
          </button>
        )}
      </div>
    </Campo>
  )
}

function Pastilla({ tono, children }: { tono: 'exito' | 'aviso' | 'neutro'; children: ReactNode }) {
  const clases = {
    exito: 'bg-success-container text-on-success-container',
    aviso: 'bg-warning-container text-warning',
    neutro: 'bg-surface-container text-on-surface-variant',
  }[tono]
  return (
    <span className={`inline-flex h-[22px] items-center rounded-full px-2.5 text-[10px] font-semibold ${clases}`}>
      {children}
    </span>
  )
}

function Aviso({ tono, children }: { tono: 'exito' | 'aviso' | 'error'; children: ReactNode }) {
  const clases = {
    exito: 'bg-success-container text-on-success-container',
    aviso: 'bg-warning-container text-on-warning-container',
    error: 'bg-error-container text-error',
  }[tono]
  const Icono = tono === 'exito' ? Check : CircleAlert
  return (
    <p role={tono === 'error' ? 'alert' : undefined} className={`flex items-start gap-2 rounded-[7px] px-3 py-2 text-[11px] leading-4 ${clases}`}>
      <Icono size={14} strokeWidth={2} aria-hidden className="mt-px shrink-0" />
      <span>{children}</span>
    </p>
  )
}
