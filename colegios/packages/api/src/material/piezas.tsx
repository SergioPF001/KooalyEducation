/**
 * Las piezas sueltas del editor de material: cabecera, botones, campos y
 * adjuntos.
 *
 * Nada de esto sabe qué se está editando. Son los ladrillos con los que se
 * arman `FormularioMaterial` y las pantallas que lo rodean, y por eso están
 * separados: el panel del colegio usa los mismos sin arrastrar el formulario
 * entero.
 */
import { useEffect, useRef, useState } from 'react'
import {
  Check,
  ChevronDown,
  ChevronUp,
  Circle,
  Eye,
  EyeOff,
  FileText,
  Image as ImageIcon,
  Trash2,
  type LucideIcon,
} from 'lucide-react'
import { ErrorApi, mensajeAmable } from '../errores'
import { formatoPeso, subirArchivo } from '../archivos'
import { SelectorFecha } from '../SelectorFecha'
import { esPrevisualizable, VistaPreviaArchivo } from '../VistaPreviaArchivo'
import type { ArchivoAdjunto, BloqueEditable } from './tipos'
import { describirArchivo } from './util'

/**
 * Cabecera del lector: el estado a la izquierda y las acciones de la pieza a
 * la derecha. Vive dentro del panel —y no en la cabecera de la página— para
 * que las acciones sean siempre las de lo que se está viendo.
 */
export function CabeceraLector({
  estado,
  publicado,
  onAlternar,
  children,
}: {
  estado: string
  publicado: boolean
  /**
   * Solo en los formularios: hace que la etiqueta sea el interruptor de la
   * visibilidad. Sin esto queda como distintivo de lectura.
   */
  onAlternar?: () => void
  children: React.ReactNode
}) {
  const tono = publicado
    ? 'bg-success-container text-on-success-container'
    : 'bg-surface-container text-on-surface-variant'

  const contenido = (
    <>
      <span className="h-[7px] w-[7px] shrink-0 rounded-full bg-current" />
      {estado}
    </>
  )

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      {onAlternar ? (
        <button
          type="button"
          onClick={onAlternar}
          aria-pressed={publicado}
          title={
            publicado
              ? 'Visible para los alumnos. Pulsá para pasarlo a borrador.'
              : 'En borrador. Pulsá para publicarlo.'
          }
          className={`flex h-[26px] shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold leading-3 outline-none transition-[filter] hover:brightness-95 focus-visible:ring-2 focus-visible:ring-primary ${tono}`}
        >
          {contenido}
        </button>
      ) : (
        <span
          className={`flex h-[26px] shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold leading-3 ${tono}`}
        >
          {contenido}
        </span>
      )}

      <div className="flex shrink-0 items-center gap-2">{children}</div>
    </div>
  )
}

export function BotonLector({
  onClick,
  principal = false,
  deshabilitado = false,
  children,
}: {
  onClick: () => void
  principal?: boolean
  deshabilitado?: boolean
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={deshabilitado}
      className={`flex h-9 shrink-0 items-center justify-center gap-2 rounded-[7px] px-4 text-[13px] font-semibold leading-5 shadow-xs outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-40 ${
        principal
          ? 'bg-action text-on-action hover:bg-action-hover'
          : 'border border-outline-variant bg-surface text-on-surface hover:bg-surface-container'
      }`}
    >
      {children}
    </button>
  )
}

/**
 * Un adjunto dentro del contenido: su ficha y los controles para moverlo por
 * el texto o quitarlo.
 */
export function FilaAdjunto({
  bloque,
  onSubir,
  onBajar,
  onQuitar,
}: {
  bloque: Extract<BloqueEditable, { tipo: 'archivo' | 'imagen' }>
  onSubir: () => void
  onBajar: () => void
  onQuitar: () => void
}) {
  const Icono = bloque.tipo === 'imagen' ? ImageIcon : FileText
  /* La vista previa se despliega a pedido: una clase puede llevar varios
     adjuntos y abrirlos todos a la vez haría interminable el editor. Se ofrece
     cuando el archivo ya está guardado, que es cuando hay qué leer. */
  const [viendo, setViendo] = useState(false)
  const previsualizable = esPrevisualizable(bloque.nombre) && Boolean(bloque.archivoId) && !bloque.subiendo

  return (
    <div className="border-y border-outline-variant bg-surface-container-low">
      <div className="flex items-center gap-2 px-4 py-2.5">
        <Icono size={16} strokeWidth={1.75} className="shrink-0 text-on-surface-variant" />

        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-semibold leading-5 text-on-surface">
            {bloque.nombre}
          </span>
          <span
            className={`block truncate text-[11px] font-normal leading-4 ${
              bloque.fallo ? 'text-error' : 'text-on-surface-variant'
            }`}
          >
            {bloque.fallo ?? (bloque.subiendo ? 'Subiendo…' : bloque.peso)}
          </span>
        </span>

        {previsualizable && (
          <BotonFila
            etiqueta={viendo ? 'Ocultar vista previa' : 'Vista previa'}
            onClick={() => setViendo(v => !v)}
            activo={viendo}
          >
            {viendo ? <EyeOff size={15} strokeWidth={2} /> : <Eye size={15} strokeWidth={2} />}
          </BotonFila>
        )}
        <BotonFila etiqueta="Subir" onClick={onSubir}>
          <ChevronUp size={15} strokeWidth={2} />
        </BotonFila>
        <BotonFila etiqueta="Bajar" onClick={onBajar}>
          <ChevronDown size={15} strokeWidth={2} />
        </BotonFila>
        <BotonFila etiqueta="Quitar" onClick={onQuitar} peligro>
          <Trash2 size={15} strokeWidth={2} />
        </BotonFila>
      </div>

      {previsualizable && viendo && (
        <div className="px-4 pb-4">
          <VistaPreviaArchivo
            archivo={{ id: bloque.clave, archivoId: bloque.archivoId, nombre: bloque.nombre, peso: bloque.peso }}
            alto={bloque.tipo === 'imagen' ? 'h-[min(52vh,480px)]' : 'h-[min(64vh,640px)]'}
          />
        </div>
      )}
    </div>
  )
}

/** Botón cuadrado de los controles de un adjunto. */
export function BotonFila({
  etiqueta,
  onClick,
  peligro,
  activo,
  children,
}: {
  etiqueta: string
  onClick: () => void
  peligro?: boolean
  /** Botón de alternar encendido: queda con el color de marca. */
  activo?: boolean
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={etiqueta}
      title={etiqueta}
      aria-pressed={activo}
      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-[7px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary ${
        peligro
          ? 'text-on-surface-variant hover:bg-error-container hover:text-error'
          : activo
            ? 'bg-primary-container text-primary'
            : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
      }`}
    >
      {children}
    </button>
  )
}

/** Etiqueta y control, con el espaciado que comparten todos los campos. */
export function Campo({
  etiqueta,
  htmlFor,
  children,
}: {
  etiqueta: string
  htmlFor?: string
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={htmlFor} className="text-[13px] font-semibold leading-5 text-on-surface">
        {etiqueta}
      </label>
      {children}
    </div>
  )
}

/**
 * Lista de adjuntos con sus dos gestos: reemplazar uno y sumar más. Un solo
 * diálogo sirve para ambos — un id guardado decide si lo elegido ocupa el
 * lugar de un archivo o se agrega al final.
 */
export function CamposArchivos({
  archivos,
  onCambio,
  etiqueta,
  accept = 'image/jpeg,image/png,image/webp,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip',
  textoVacio = 'Subir archivo (imagen, PDF, Office o ZIP)',
}: {
  archivos: ArchivoAdjunto[]
  onCambio: (archivos: ArchivoAdjunto[]) => void
  /** Rótulo del campo; por defecto sigue a la cantidad de adjuntos. */
  etiqueta?: string
  accept?: string
  textoVacio?: string
}) {
  const input = useRef<HTMLInputElement>(null)
  const [reemplazandoId, setReemplazandoId] = useState<string | null>(null)
  const [fallo, setFallo] = useState<string | null>(null)
  const [vistaPreviaId, setVistaPreviaId] = useState<string | null>(null)

  /** Soltar la URL evita que el archivo quede retenido en memoria. */
  const olvidar = (a: ArchivoAdjunto) => {
    if (a.url) URL.revokeObjectURL(a.url)
  }

  /* La lista en curso se lee por referencia: entre que arranca una subida y
     termina, el docente puede haber elegido otro archivo, y con la lista
     capturada en la clausura el segundo borraría al primero.

     La referencia se actualiza en un efecto y no durante el render: escribir
     en una referencia mientras se pinta es justo lo que React no garantiza, y
     las subidas resuelven después, cuando el efecto ya corrió. */
  const enCurso = useRef(archivos)
  useEffect(() => {
    enCurso.current = archivos
  }, [archivos])

  /* La selección no puede quedar apuntando a un archivo quitado o reemplazado.
     Al llegar el primer adjunto que el navegador sí sabe dibujar lo abrimos
     automáticamente: el docente ve de inmediato lo mismo que verá el alumno. */
  useEffect(() => {
    setVistaPreviaId(anterior => {
      if (anterior && archivos.some(a => a.id === anterior)) return anterior
      return archivos.find(a => esPrevisualizable(a.nombre))?.id ?? null
    })
  }, [archivos])

  const tomar = (lista: FileList | null) => {
    const elegidos = Array.from(lista ?? [])
    if (elegidos.length === 0) return

    setFallo(null)
    const fichas = elegidos.map(describirArchivo)

    const primera = fichas[0]
    if (reemplazandoId && primera) {
      const anterior = enCurso.current.find(a => a.id === reemplazandoId)
      if (anterior) olvidar(anterior)
      onCambio(enCurso.current.map(a => (a.id === reemplazandoId ? primera : a)))
    } else {
      onCambio([...enCurso.current, ...fichas])
    }
    /* Aunque aún esté subiendo, las imágenes y PDF elegidos ya tienen URL
       local; seleccionarlos enseña su resultado sin esperar al servidor. */
    if (primera && esPrevisualizable(primera.nombre)) setVistaPreviaId(primera.id)
    setReemplazandoId(null)

    /* Cada archivo sube por su cuenta y su ficha se completa al terminar: así
       el primero queda listo aunque el segundo siga en camino. */
    elegidos.forEach((archivo, i) => {
      const ficha = fichas[i]
      if (!ficha) return
      const local = ficha.id

      void subirArchivo('contenido', archivo)
        .then(guardado => {
          onCambio(
            enCurso.current.map(a =>
              a.id === local
                ? {
                    ...a,
                    archivoId: guardado.id,
                    peso: formatoPeso(guardado.bytes),
                  }
                : a
            )
          )
        })
        .catch((problema: unknown) => {
          setFallo(
            problema instanceof ErrorApi
              ? mensajeAmable(problema)
              : problema instanceof Error
                ? problema.message
                : `No se pudo subir ${archivo.name}`
          )
          /* Se retira la ficha: dejarla puesta haría creer que el archivo
             quedó adjunto cuando no llegó a guardarse. */
          onCambio(enCurso.current.filter(a => a.id !== local))
        })
    })
  }

  const abrirDialogo = (idAReemplazar: string | null) => {
    setReemplazandoId(idAReemplazar)
    input.current?.click()
  }

  return (
    <Campo etiqueta={etiqueta ?? (archivos.length > 1 ? 'Archivos adjuntos' : 'Archivo adjunto')}>
      {fallo && (
        <p role="alert" className="text-xs font-medium leading-[18px] text-error">
          {fallo}
        </p>
      )}
      {/* El input real queda oculto: quien abre el diálogo es el botón, que sí
          entra en el lenguaje del sistema. */}
      <input
        ref={input}
        type="file"
        multiple
        accept={accept}
        className="hidden"
        onChange={e => {
          tomar(e.target.files)
          e.target.value = ''
        }}
      />

      {archivos.length > 0 && (
        <>
          <ul className="flex flex-col gap-2">
            {archivos.map(a => {
              const previsualizable = esPrevisualizable(a.nombre)
              const vistaActiva = vistaPreviaId === a.id
              return (
                <li
                  key={a.id}
                  className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-outline-variant bg-surface-container-low px-4 py-3"
                >
                  <FileText size={16} strokeWidth={1.5} className="shrink-0 text-on-surface-variant" />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-on-surface">
                    {a.nombre}
                  </span>
                  <span className="shrink-0 text-xs font-normal text-on-surface-variant">{a.peso}</span>
                  {previsualizable && (
                    <button
                      type="button"
                      onClick={() => setVistaPreviaId(a.id)}
                      aria-pressed={vistaActiva}
                      className={`flex h-8 shrink-0 items-center gap-1.5 rounded-[7px] border px-3 text-xs font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary ${
                        vistaActiva
                          ? 'border-primary bg-primary-container text-primary'
                          : 'border-outline-variant bg-surface text-on-surface hover:bg-surface-container'
                      }`}
                    >
                      <Eye size={14} strokeWidth={1.75} />
                      Vista previa
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => abrirDialogo(a.id)}
                    className="flex h-8 shrink-0 items-center gap-1.5 rounded-[7px] border border-outline-variant bg-surface px-3 text-xs font-semibold text-on-surface outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    Reemplazar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      olvidar(a)
                      onCambio(archivos.filter(x => x.id !== a.id))
                    }}
                    aria-label={`Quitar ${a.nombre}`}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[7px] text-on-surface-variant outline-none transition-colors hover:bg-error-container hover:text-error focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <Trash2 size={14} strokeWidth={1.75} />
                  </button>
                </li>
              )
            })}
          </ul>

          {(() => {
            const archivo = archivos.find(a => a.id === vistaPreviaId)
            return archivo && esPrevisualizable(archivo.nombre) ? (
              <VistaPreviaArchivo
                archivo={archivo}
                alto="h-[min(52vh,480px)]"
              />
            ) : null
          })()}
        </>
      )}

      <button
        type="button"
        onClick={() => abrirDialogo(null)}
        className="flex h-9 w-full items-center justify-center gap-2 rounded-[7px] border border-dashed border-outline-variant px-4 text-sm font-semibold leading-5 text-primary outline-none transition-colors hover:border-primary hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
      >
        {archivos.length > 0 ? 'Añadir otro archivo' : textoVacio}
      </button>
    </Campo>
  )
}

/**
 * Selector de tipo: una pastilla por opción, con su glifo. La elegida se
 * rellena con el contenedor de marca; el resto queda con borde de 1px, que es
 * el gesto de selección que usa el resto del portal.
 */
export function SelectorTipo<T extends string>({
  opciones,
  valor,
  onCambio,
}: {
  opciones: readonly { id: T; rotulo: string; Icono: LucideIcon }[]
  valor: T
  /* `NoInfer` deja fuera este parámetro al deducir T: si no, pasar un
     `setState` —cuyo argumento es `T | ((prev: T) => T)`— ensancha T hasta
     `string` y el resto de las props dejan de encajar. */
  onCambio: (valor: NoInfer<T>) => void
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {opciones.map(({ id, rotulo, Icono }) => {
        const activo = id === valor
        return (
          <button
            key={id}
            type="button"
            onClick={() => onCambio(id)}
            aria-pressed={activo}
            className={`flex h-9 items-center gap-2 rounded-[7px] border px-3 text-[13px] font-semibold leading-5 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary ${
              activo
                ? 'border-primary bg-primary-container text-primary'
                : 'border-outline-variant bg-surface text-on-surface hover:bg-surface-container'
            }`}
          >
            <Icono size={16} strokeWidth={1.75} className="shrink-0" />
            {rotulo}
          </button>
        )
      })}
    </div>
  )
}

/** Casilla con glifo suelto, sin contenedor: el mismo gesto del temario. */
export function Interruptor({
  activo,
  onCambio,
  children,
}: {
  activo: boolean
  onCambio: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onCambio}
      aria-pressed={activo}
      className="flex w-full items-center gap-2.5 rounded-2xl border border-outline-variant bg-surface-container-low px-4 py-3 text-left outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
    >
      {activo ? (
        <Check size={16} strokeWidth={2.5} className="shrink-0 text-success" />
      ) : (
        <Circle size={16} strokeWidth={2} className="shrink-0 text-on-surface-variant" />
      )}
      <span className="min-w-0 flex-1 text-sm font-medium text-on-surface">{children}</span>
    </button>
  )
}

export const CLASE_CAMPO =
  'w-full rounded-2xl border border-outline-variant bg-surface-container-low px-4 py-3 text-sm text-on-surface outline-none transition-colors placeholder:text-on-surface-variant focus:border-primary'

/** Aspecto del campo de fecha y hora: el mismo que el resto del formulario. */
export const CLASE_SELECTOR = `${CLASE_CAMPO} flex items-center justify-between gap-3 text-left hover:border-primary`

/** Fecha y hora de una publicación programada: dos campos, cada uno abre su panel. */
export function SelectorProgramacion({
  fecha,
  hora,
  onFecha,
  onHora,
}: {
  fecha: string
  hora: string
  onFecha: (valor: string) => void
  onHora: (valor: string) => void
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <SelectorFecha
        modo="fecha"
        valor={fecha}
        onCambio={onFecha}
        etiqueta="Fecha de publicación"
        placeholder="Elegir fecha"
        className={CLASE_SELECTOR}
      />
      <SelectorFecha
        modo="hora"
        valor={hora}
        onCambio={onHora}
        etiqueta="Hora de publicación"
        placeholder="Elegir hora"
        className={CLASE_SELECTOR}
      />
    </div>
  )
}

