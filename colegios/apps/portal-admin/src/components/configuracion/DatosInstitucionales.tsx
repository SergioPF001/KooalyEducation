import MarcaSidebarConfig from './MarcaSidebarConfig'
import LogosInstitucionales from './LogosInstitucionales'
import { useState, type FormEvent } from 'react'
import { Building2, Mail, MapPin, Phone, School, UserRound } from 'lucide-react'
import { api, Esqueleto, mensajeAmable } from '@kooaly/api'
import { Campo, Entrada, Seccion, type SeccionForm } from '../ui/formulario'
import { BOTON_FANTASMA, BOTON_PRIMARIO } from '../ui/boton'
import { useInstitucion } from '../../institucion/contexto'

/* ────────────────────────────────────────────────────────────
   Nombre y logo del colegio.

   El logo se aplica al subirlo, sin «Guardar»: se sube al
   almacén de archivos, se enlaza al colegio y se pone en el
   estado global con la misma imagen que se eligió —no se vuelve
   a bajar—. El menú contraído y la libreta abierta cambian en
   ese momento. El nombre sí lleva su botón: se escribe letra a
   letra, y guardar cada una sería rehacer cada libreta abierta.
   ──────────────────────────────────────────────────────────── */

export default function DatosInstitucionales({ seccion }: { seccion: SeccionForm }) {
  const { datos, cargando, aplicar } = useInstitucion()

  /* `null` es «sin tocar»: se ve lo del servidor, y si otra pestaña cambia el
     nombre, se ve el nuevo. Al escribir, manda lo escrito. */
  const [escrito, setEscrito] = useState<string | null>(null)
  const nombre = escrito ?? datos?.nombre ?? ''
  const [directorEscrito, setDirectorEscrito] = useState<string | null>(null)
  const director = directorEscrito ?? datos?.directorNombre ?? ''
  const [facturacionEscrita, setFacturacionEscrita] = useState<{
    codigoModular: string
    ruc: string
    direccionFiscal: string
    pais: string
    correoSoporte: string
    telefonoSoporte: string
  } | null>(null)
  const facturacion = facturacionEscrita ?? {
    codigoModular: datos?.codigoModular ?? '',
    ruc: datos?.ruc ?? '',
    direccionFiscal: datos?.direccionFiscal ?? '',
    pais: datos?.pais ?? 'Perú',
    correoSoporte: datos?.correoSoporte ?? '',
    telefonoSoporte: datos?.telefonoSoporte ?? '',
  }
  const cambioNombre = escrito !== null && escrito.replace(/\s+/g, ' ').trim() !== datos?.nombre
  const cambioDirector =
    directorEscrito !== null && directorEscrito.replace(/\s+/g, ' ').trim() !== (datos?.directorNombre ?? '')
  const cambioFacturacion = facturacionEscrita !== null && (
    facturacion.codigoModular.trim() !== (datos?.codigoModular ?? '') ||
    facturacion.ruc.trim() !== (datos?.ruc ?? '') ||
    facturacion.direccionFiscal.trim() !== (datos?.direccionFiscal ?? '') ||
    facturacion.pais.trim() !== (datos?.pais ?? 'Perú') ||
    facturacion.correoSoporte.trim() !== (datos?.correoSoporte ?? '') ||
    facturacion.telefonoSoporte.trim() !== (datos?.telefonoSoporte ?? '')
  )
  const cambiado = cambioNombre || cambioDirector || cambioFacturacion

  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<{ campo: 'nombre' | 'director' | 'facturacion'; texto: string } | null>(null)

  const cambiarFacturacion = (campo: keyof typeof facturacion, valor: string) => {
    setFacturacionEscrita(actual => ({ ...(actual ?? facturacion), [campo]: valor }))
  }

  const guardarNombre = async (e: FormEvent) => {
    e.preventDefault()
    const limpio = nombre.replace(/\s+/g, ' ').trim()
    const directorLimpio = director.replace(/\s+/g, ' ').trim()
    if (cambioNombre && limpio.length < 3) {
      setError({ campo: 'nombre', texto: 'El nombre necesita al menos tres letras' })
      return
    }
    if (cambioDirector && directorLimpio && directorLimpio.length < 3) {
      setError({ campo: 'director', texto: 'El nombre necesita al menos tres letras' })
      return
    }

    setGuardando(true)
    setError(null)
    try {
      aplicar(
        await api.editarInstitucion({
          ...(cambioNombre ? { nombre: limpio } : {}),
          ...(cambioDirector ? { directorNombre: directorLimpio || null } : {}),
          ...(cambioFacturacion ? {
            codigoModular: facturacion.codigoModular.trim() || null,
            ruc: facturacion.ruc.trim() || null,
            direccionFiscal: facturacion.direccionFiscal.trim() || null,
            pais: facturacion.pais.trim() || null,
            correoSoporte: facturacion.correoSoporte.trim() || null,
            telefonoSoporte: facturacion.telefonoSoporte.trim() || null,
          } : {}),
        })
      )
      setEscrito(null)
      setDirectorEscrito(null)
      setFacturacionEscrita(null)
    } catch (problema) {
      setError({
        campo: cambioFacturacion && !cambioNombre && !cambioDirector
          ? 'facturacion'
          : cambioDirector && !cambioNombre ? 'director' : 'nombre',
        texto: mensajeAmable(problema),
      })
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Seccion id={seccion.id} titulo={seccion.titulo} descripcion={seccion.descripcion}>
      <form onSubmit={e => void guardarNombre(e)} className="flex flex-col gap-3">
        <Campo
          etiqueta="Nombre del colegio"
          pista="Sale en la cabecera de cada libreta, en mayúsculas."
          error={error?.campo === 'nombre' ? error.texto : undefined}
        >
          {cargando ? (
            <Esqueleto className="h-11 w-full rounded-[7px]" />
          ) : (
            <Entrada
              icono={School}
              value={nombre}
              maxLength={160}
              onChange={e => setEscrito(e.target.value)}
              placeholder="ej. IEP Virgen de la Puerta"
              error={error?.campo === 'nombre'}
              aria-label="Nombre del colegio"
            />
          )}
        </Campo>

        <Campo
          etiqueta="Director/a"
          pista="Firma las boletas de notas, tanto en la previsualización como en el PDF."
          error={error?.campo === 'director' ? error.texto : undefined}
        >
          {cargando ? (
            <Esqueleto className="h-11 w-full rounded-[7px]" />
          ) : (
            <Entrada
              icono={UserRound}
              value={director}
              maxLength={160}
              onChange={e => setDirectorEscrito(e.target.value)}
              placeholder="ej. María del Carmen López"
              error={error?.campo === 'director'}
              aria-label="Nombre del director o directora"
            />
          )}
        </Campo>

        {cambiado && (
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
      setEscrito(null)
      setDirectorEscrito(null)
      setFacturacionEscrita(null)
              }}
              className={BOTON_FANTASMA}
            >
              Descartar
            </button>
            <button type="submit" disabled={guardando} className={BOTON_PRIMARIO}>
              {guardando ? 'Guardando…' : 'Guardar datos'}
            </button>
          </div>
        )}
      </form>

      <div className="h-px bg-outline-variant" />

      <LogosInstitucionales />

        <MarcaSidebarConfig />

        <Campo
          etiqueta="Datos de facturación y soporte"
          pista="Se imprimen debajo del logo y en el pie de todas las facturas y boletas de pago."
          error={error?.campo === 'facturacion' ? error.texto : undefined}
        >
          {cargando ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {Array.from({ length: 6 }, (_, i) => <Esqueleto key={i} className="h-11 w-full rounded-[7px]" />)}
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <Entrada icono={Building2} value={facturacion.codigoModular} maxLength={20} onChange={e => cambiarFacturacion('codigoModular', e.target.value)} placeholder="Código modular / registro" aria-label="Código modular o registro" />
              <Entrada inputMode="numeric" value={facturacion.ruc} maxLength={11} onChange={e => cambiarFacturacion('ruc', e.target.value.replace(/\D/g, ''))} placeholder="RUC (11 dígitos)" aria-label="RUC" />
              <Entrada icono={MapPin} value={facturacion.direccionFiscal} maxLength={200} onChange={e => cambiarFacturacion('direccionFiscal', e.target.value)} placeholder="Dirección fiscal" aria-label="Dirección fiscal" className="sm:col-span-2" />
              <Entrada value={facturacion.pais} maxLength={80} onChange={e => cambiarFacturacion('pais', e.target.value)} placeholder="País" aria-label="País" />
              <Entrada icono={Mail} type="email" value={facturacion.correoSoporte} maxLength={160} onChange={e => cambiarFacturacion('correoSoporte', e.target.value)} placeholder="Correo de soporte" aria-label="Correo de soporte" />
              <Entrada icono={Phone} type="tel" value={facturacion.telefonoSoporte} maxLength={40} onChange={e => cambiarFacturacion('telefonoSoporte', e.target.value)} placeholder="Teléfono de soporte" aria-label="Teléfono de soporte" />
            </div>
          )}
        </Campo>
    </Seccion>
  )
}
