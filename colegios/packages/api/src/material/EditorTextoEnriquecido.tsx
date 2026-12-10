import { useEffect, useRef, useState } from 'react'
import { Bold, Italic, Underline, List, ListOrdered, Link as LinkIcon } from 'lucide-react'

/**
 * Editor de texto enriquecido, alcance básico: negrita, cursiva, subrayado,
 * listas y enlace. Nada de librería de edición — con cinco comandos fijos,
 * `contentEditable` + `document.execCommand` alcanza, y sumar una dependencia
 * para esto sería cargar todo un motor de edición para seis botones.
 *
 * Guarda HTML en el mismo campo `texto` que antes tenía texto plano: el
 * backend no distingue el campo, distingue si `formato` viene en `'html'` o
 * no. Un bloque viejo, sin ese campo, se sigue leyendo como texto plano.
 */
export function EditorTextoEnriquecido({
  valor,
  onCambio,
  placeholder = 'Escribí lo que van a leer los alumnos…',
}: {
  /** HTML del bloque —o texto plano, si es un bloque de antes de este editor—. */
  valor: string
  onCambio: (html: string) => void
  placeholder?: string
}) {
  const editable = useRef<HTMLDivElement>(null)
  const [activos, setActivos] = useState<Record<string, boolean>>({})

  /*
   * Se fija el HTML solo al montar, no en cada cambio de `valor`: el DOM
   * manda mientras se escribe. Si se reescribiera en cada tecleo —que es lo
   * que dispara `onCambio` al padre y vuelve como prop— el cursor saltaría al
   * principio en cada letra, el bug clásico de un `contentEditable`
   * controlado a pleno.
   *
   * Cada bloque tiene su propia instancia —el `key` en el `.map()` del padre
   * es la clave del bloque—, así que «montar» ya equivale a «cambié de
   * bloque»: no hace falta un efecto que compare identidades a mano.
   */
  useEffect(() => {
    if (editable.current) editable.current.innerHTML = valor
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const actualizarActivos = () => {
    setActivos({
      bold: document.queryCommandState('bold'),
      italic: document.queryCommandState('italic'),
      underline: document.queryCommandState('underline'),
      insertUnorderedList: document.queryCommandState('insertUnorderedList'),
      insertOrderedList: document.queryCommandState('insertOrderedList'),
    })
  }

  const enfocar = () => editable.current?.focus()

  const comando = (nombre: string, valorComando?: string) => {
    enfocar()
    document.execCommand(nombre, false, valorComando)
    if (editable.current) onCambio(editable.current.innerHTML)
    actualizarActivos()
  }

  const enlazar = () => {
    const seleccion = window.getSelection()
    if (!seleccion || seleccion.isCollapsed) {
      window.alert('Primero seleccioná el texto que va a llevar el enlace.')
      return
    }
    const url = window.prompt('¿A qué dirección apunta?', 'https://')
    if (!url) return
    comando('createLink', url)
  }

  return (
    <div className="flex flex-col">
      <div
        role="toolbar"
        aria-label="Formato de texto"
        className="flex items-center gap-0.5 border-b border-outline-variant bg-surface-container-low px-2 py-1"
      >
        <BotonFormato etiqueta="Negrita" activo={activos.bold} onClick={() => comando('bold')}>
          <Bold size={14} strokeWidth={2} />
        </BotonFormato>
        <BotonFormato etiqueta="Cursiva" activo={activos.italic} onClick={() => comando('italic')}>
          <Italic size={14} strokeWidth={2} />
        </BotonFormato>
        <BotonFormato
          etiqueta="Subrayado"
          activo={activos.underline}
          onClick={() => comando('underline')}
        >
          <Underline size={14} strokeWidth={2} />
        </BotonFormato>
        <span className="mx-1 h-4 w-px bg-outline-variant" />
        <BotonFormato
          etiqueta="Lista con viñetas"
          activo={activos.insertUnorderedList}
          onClick={() => comando('insertUnorderedList')}
        >
          <List size={14} strokeWidth={2} />
        </BotonFormato>
        <BotonFormato
          etiqueta="Lista numerada"
          activo={activos.insertOrderedList}
          onClick={() => comando('insertOrderedList')}
        >
          <ListOrdered size={14} strokeWidth={2} />
        </BotonFormato>
        <span className="mx-1 h-4 w-px bg-outline-variant" />
        <BotonFormato etiqueta="Enlace" onClick={enlazar}>
          <LinkIcon size={14} strokeWidth={2} />
        </BotonFormato>
      </div>

      <div
        ref={editable}
        contentEditable
        role="textbox"
        aria-multiline="true"
        aria-label={placeholder}
        data-placeholder={placeholder}
        onInput={e => onCambio(e.currentTarget.innerHTML)}
        onSelect={actualizarActivos}
        onKeyUp={actualizarActivos}
        onMouseUp={actualizarActivos}
        className="min-h-[4.5rem] w-full resize-y bg-transparent px-4 py-3 text-sm leading-6 text-on-surface outline-none empty:before:text-on-surface-variant empty:before:content-[attr(data-placeholder)] focus:bg-surface-container-low [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5"
      />
    </div>
  )
}

function BotonFormato({
  etiqueta,
  activo,
  onClick,
  children,
}: {
  etiqueta: string
  activo?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      title={etiqueta}
      aria-label={etiqueta}
      aria-pressed={activo ?? false}
      /* `onMouseDown` con `preventDefault`: un `onClick` normal deja que el
         botón robe el foco del editable antes de correr, y la selección de
         texto que el comando necesita ya se perdió para cuando llega. */
      onMouseDown={e => {
        e.preventDefault()
        onClick()
      }}
      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary ${
        activo
          ? 'bg-primary-container text-primary'
          : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
      }`}
    >
      {children}
    </button>
  )
}
