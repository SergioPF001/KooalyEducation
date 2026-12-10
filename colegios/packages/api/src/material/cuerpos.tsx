/**
 * El cuerpo de un material, según su tipo.
 *
 * Cada pestaña solo deja hacer lo suyo. Antes las cuatro compartían el mismo
 * campo con adjuntar-lo-que-sea, así que elegir «Video» no impedía escribir un
 * párrafo ni adjuntar un Excel: la pestaña no prometía nada que cumpliera.
 */
import { useEffect, useState } from 'react'
import { FileText, Link as LinkIcon, Paperclip, Trash2, Video } from 'lucide-react'
import { ErrorApi, mensajeAmable } from '../errores'
import { formatoPeso, subirArchivo } from '../archivos'
import { VistaPreviaArchivo } from '../VistaPreviaArchivo'
import { EditorTextoEnriquecido } from './EditorTextoEnriquecido'
import { BotonFila, Campo, CLASE_CAMPO, FilaAdjunto, SelectorTipo } from './piezas'
import { ESTILO_CONTENIDO, claveDeBloque } from './tipos'
import type { BloqueEditable, ContenidoTipo } from './tipos'
import { conHuecosDeTexto, esGuardable, esImagen, OPCIONES_CONTENIDO } from './util'

/**
 * ¿Lo que hay guardado todavía cabe en este tipo? Clase admite cualquier
 * bloque, así que nunca hay nada que perder al volver a ella; los otros tres
 * solo admiten una pieza —la suya—, así que cualquier otra cosa no encaja.
 */
export function encajaEnTipo(bloques: BloqueEditable[], tipo: ContenidoTipo): boolean {
  if (tipo === 'clase') return true
  const real = bloques.filter(esGuardable)
  if (real.length === 0) return true
  if (real.length > 1) return false
  const [unico] = real
  if (!unico) return true
  if (tipo === 'pdf') return unico.tipo === 'archivo' && unico.nombre.toLowerCase().endsWith('.pdf')
  return unico.tipo === tipo
}

/**
 * El contenido de un material, en el contenedor que le corresponde a su
 * tipo. Antes las cuatro pestañas compartían el mismo campo de texto con
 * adjuntar-lo-que-sea, así que elegir «Video» no impedía escribir un párrafo
 * ni adjuntar un Excel: la pestaña no prometía nada que de verdad cumpliera.
 * Acá cada una solo deja hacer lo suyo.
 */
export function CuerpoMaterial({
  tipo,
  bloques,
  onCambiarTipo,
  onCambiarBloques,
}: {
  tipo: ContenidoTipo
  bloques: BloqueEditable[]
  onCambiarTipo: (tipo: ContenidoTipo) => void
  onCambiarBloques: (bloques: BloqueEditable[]) => void
}) {
  const cambiarTipo = (siguiente: ContenidoTipo) => {
    if (siguiente === tipo) return

    if (siguiente === 'clase') {
      onCambiarBloques(conHuecosDeTexto(bloques))
      onCambiarTipo('clase')
      return
    }

    if (!encajaEnTipo(bloques, siguiente)) {
      const ok = window.confirm(
        `Cambiar a "${ESTILO_CONTENIDO[siguiente].label}" vacía el contenido actual. ¿Continuar?`
      )
      if (!ok) return
      onCambiarBloques([])
    } else {
      /* Ya encaja: solo se sueltan los renglones de texto vacíos que Clase
         dejó alrededor. */
      onCambiarBloques(bloques.filter(esGuardable))
    }

    onCambiarTipo(siguiente)
  }

  return (
    <>
      <Campo etiqueta="Tipo de contenido">
        <SelectorTipo opciones={OPCIONES_CONTENIDO} valor={tipo} onCambio={cambiarTipo} />
      </Campo>

      {tipo === 'clase' && <CuerpoClase bloques={bloques} onCambio={onCambiarBloques} />}
      {tipo === 'pdf' && <CuerpoPdf bloques={bloques} onCambio={onCambiarBloques} />}
      {(tipo === 'video' || tipo === 'enlace') && (
        <CuerpoEnlace tipo={tipo} bloques={bloques} onCambio={onCambiarBloques} />
      )}
    </>
  )
}

/**
 * Clase: la secuencia libre de siempre —un párrafo, una separata, otro
 * párrafo, una imagen— más cualquier video o enlace suelto que ya tuviera la
 * lección. Es el único contenedor que admite mezclar piezas, y por eso es el
 * único que mantiene los huecos de texto entre adjuntos.
 */
export function CuerpoClase({
  bloques,
  onCambio,
}: {
  bloques: BloqueEditable[]
  onCambio: (bloques: BloqueEditable[]) => void
}) {
  const ponerBloques = (siguientes: BloqueEditable[]) => onCambio(conHuecosDeTexto(siguientes))

  const editarBloque = (clave: string, parche: Partial<BloqueEditable>) =>
    onCambio(bloques.map(b => (b.clave === clave ? ({ ...b, ...parche } as BloqueEditable) : b)))

  const quitar = (clave: string) => ponerBloques(bloques.filter(b => b.clave !== clave))

  /** Mueve un adjunto un puesto arriba o abajo dentro del texto. */
  const mover = (clave: string, delta: number) => {
    const indice = bloques.findIndex(b => b.clave === clave)
    const destino = indice + delta * 2 // por encima o por debajo del renglón vecino
    if (indice < 0 || destino < 0 || destino >= bloques.length) return

    const siguientes = [...bloques]
    const [pieza] = siguientes.splice(indice, 1)
    if (pieza) siguientes.splice(destino, 0, pieza)
    ponerBloques(siguientes)
  }

  /**
   * Adjunta archivos al final del contenido.
   *
   * Suben en cuanto se eligen y cada uno completa su propia ficha al terminar:
   * lo que se guarda después es el identificador del almacén, así que guardar
   * una clase con tres separatas es instantáneo aunque pesen treinta megas.
   */
  const adjuntar = (lista: FileList | null) => {
    const elegidos = Array.from(lista ?? [])
    if (!elegidos.length) return

    const nuevos: BloqueEditable[] = elegidos.map(archivo => ({
      clave: claveDeBloque(),
      tipo: esImagen(archivo.name) ? 'imagen' : 'archivo',
      archivoId: '',
      nombre: archivo.name,
      peso: formatoPeso(archivo.size),
      subiendo: true,
    }))

    ponerBloques([...bloques, ...nuevos])

    elegidos.forEach((archivo, i) => {
      const clave = nuevos[i]?.clave
      if (!clave) return

      void subirArchivo('contenido', archivo)
        .then(guardado =>
          editarBloque(clave, {
            archivoId: guardado.id,
            peso: formatoPeso(guardado.bytes),
            subiendo: false,
          })
        )
        .catch((problema: unknown) =>
          editarBloque(clave, {
            subiendo: false,
            fallo:
              problema instanceof ErrorApi
                ? mensajeAmable(problema)
                : problema instanceof Error
                  ? problema.message
                  : `No se pudo subir ${archivo.name}`,
          })
        )
    })
  }

  return (
    <div className="flex flex-col gap-2">
      <span className="text-[13px] font-semibold leading-5 text-on-surface">Contenido</span>
      <p className="text-xs font-normal leading-4 text-on-surface-variant">
        Escribí acá y adjuntá lo que haga falta donde corresponda. Los alumnos lo leen en este
        mismo orden.
      </p>

      <div className="flex flex-col overflow-hidden rounded-2xl border border-outline-variant bg-surface">
        {bloques.map(bloque => {
          if (bloque.tipo === 'texto') {
            return (
              <EditorTextoEnriquecido
                key={bloque.clave}
                valor={bloque.texto}
                onCambio={texto => editarBloque(bloque.clave, { texto, html: true })}
              />
            )
          }

          if (bloque.tipo === 'archivo' || bloque.tipo === 'imagen') {
            return (
              <FilaAdjunto
                key={bloque.clave}
                bloque={bloque}
                onSubir={() => mover(bloque.clave, -1)}
                onBajar={() => mover(bloque.clave, 1)}
                onQuitar={() => quitar(bloque.clave)}
              />
            )
          }

          if (!('url' in bloque)) return null

          /* Un video o enlace suelto dentro de Clase —de una lección armada
             antes de que estos tipos tuvieran su propia pestaña— se muestra
             en vez de perderse. */
          const Icono = bloque.tipo === 'video' ? Video : LinkIcon
          return (
            <div
              key={bloque.clave}
              className="flex items-center gap-2 border-y border-outline-variant bg-surface-container-low px-4 py-2.5"
            >
              <Icono size={16} strokeWidth={1.75} className="shrink-0 text-on-surface-variant" />
              <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-on-surface">
                {bloque.titulo || bloque.url}
              </span>
              <BotonFila etiqueta="Quitar" onClick={() => quitar(bloque.clave)} peligro>
                <Trash2 size={15} strokeWidth={2} />
              </BotonFila>
            </div>
          )
        })}

        <label className="flex cursor-pointer items-center gap-2 border-t border-outline-variant px-4 py-2.5 text-xs font-semibold text-on-surface-variant outline-none transition-colors hover:bg-surface-container">
          <input
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip"
            onChange={e => {
              adjuntar(e.target.files)
              e.target.value = ''
            }}
            className="sr-only"
          />
          <Paperclip size={14} strokeWidth={1.75} className="shrink-0" />
          Adjuntar archivo
        </label>
      </div>
    </div>
  )
}

/** PDF: una sola pieza, y tiene que ser un PDF. Nada de Word ni imágenes acá. */
export function CuerpoPdf({
  bloques,
  onCambio,
}: {
  bloques: BloqueEditable[]
  onCambio: (bloques: BloqueEditable[]) => void
}) {
  const [fallo, setFallo] = useState<string | null>(null)
  /* El PDF recién elegido ya está en el navegador: con su URL local se ve al
     instante, sin esperar a que termine de subir —un PDF de varios megas
     tarda—. Se suelta al cambiarlo o al salir, para no retenerlo en memoria. */
  const [local, setLocal] = useState<{ clave: string; url: string } | null>(null)
  useEffect(() => () => {
    if (local) URL.revokeObjectURL(local.url)
  }, [local])
  const actual = bloques.find((b): b is Extract<BloqueEditable, { archivoId: string }> =>
    'archivoId' in b
  )

  const elegir = (lista: FileList | null) => {
    const archivo = lista?.[0]
    if (!archivo) return

    const esPdf = archivo.type === 'application/pdf' || archivo.name.toLowerCase().endsWith('.pdf')
    if (!esPdf) {
      setFallo('Acá solo se puede adjuntar un PDF.')
      return
    }
    setFallo(null)

    const clave = claveDeBloque()
    setLocal({ clave, url: URL.createObjectURL(archivo) })
    onCambio([
      {
        clave,
        tipo: 'archivo',
        archivoId: '',
        nombre: archivo.name,
        peso: formatoPeso(archivo.size),
        subiendo: true,
      },
    ])

    void subirArchivo('contenido', archivo)
      .then(guardado =>
        onCambio([
          {
            clave,
            tipo: 'archivo',
            archivoId: guardado.id,
            nombre: archivo.name,
            peso: formatoPeso(guardado.bytes),
          },
        ])
      )
      .catch((problema: unknown) => {
        setFallo(
          problema instanceof ErrorApi
            ? mensajeAmable(problema)
            : problema instanceof Error
              ? problema.message
              : `No se pudo subir ${archivo.name}`
        )
        onCambio([])
      })
  }

  return (
    <Campo etiqueta="Archivo PDF">
      {fallo && (
        <p role="alert" className="text-xs font-medium leading-[18px] text-error">
          {fallo}
        </p>
      )}

      {actual ? (
        <div className="flex items-center gap-2 rounded-2xl border border-outline-variant bg-surface-container-low px-4 py-3">
          <FileText size={16} strokeWidth={1.75} className="shrink-0 text-on-surface-variant" />
          <span className="min-w-0 flex-1 truncate text-sm font-medium text-on-surface">
            {actual.nombre}
          </span>
          <span className="shrink-0 text-xs font-normal text-on-surface-variant">
            {actual.subiendo ? 'Subiendo…' : actual.peso}
          </span>
          <BotonFila etiqueta="Quitar" onClick={() => onCambio([])} peligro>
            <Trash2 size={15} strokeWidth={2} />
          </BotonFila>
        </div>
      ) : null}

      {actual && (actual.archivoId || local?.clave === actual.clave) && (
        <VistaPreviaArchivo
          archivo={{
            id: actual.clave,
            nombre: actual.nombre,
            peso: actual.peso,
            ...(actual.archivoId ? { archivoId: actual.archivoId } : {}),
            ...(local?.clave === actual.clave ? { url: local.url } : {}),
          }}
          alto="h-[min(70vh,720px)]"
        />
      )}

      {!actual && (
        <label className="flex h-24 w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-outline-variant text-sm font-semibold text-primary outline-none transition-colors hover:border-primary hover:bg-surface-container">
          <input
            type="file"
            accept="application/pdf,.pdf"
            className="sr-only"
            onChange={e => {
              elegir(e.target.files)
              e.target.value = ''
            }}
          />
          <FileText size={20} strokeWidth={1.75} />
          Subir PDF
        </label>
      )}
    </Campo>
  )
}

/** Video y Enlace: la misma forma, una sola dirección y un título opcional. */
export function CuerpoEnlace({
  tipo,
  bloques,
  onCambio,
}: {
  tipo: 'video' | 'enlace'
  bloques: BloqueEditable[]
  onCambio: (bloques: BloqueEditable[]) => void
}) {
  const actual = bloques.find(
    (b): b is Extract<BloqueEditable, { tipo: 'video' | 'enlace' }> => b.tipo === tipo
  )
  const url = actual?.url ?? ''
  const titulo = actual?.titulo ?? ''

  const escribir = (parche: { url?: string; titulo?: string }) => {
    const siguienteUrl = parche.url ?? url
    const siguienteTitulo = parche.titulo ?? titulo

    if (!siguienteUrl.trim() && !siguienteTitulo.trim()) {
      onCambio([])
      return
    }

    onCambio([
      {
        clave: actual?.clave ?? claveDeBloque(),
        tipo,
        url: siguienteUrl,
        ...(siguienteTitulo ? { titulo: siguienteTitulo } : {}),
      },
    ])
  }

  return (
    <>
      <Campo etiqueta={tipo === 'video' ? 'Enlace del video' : 'Enlace'} htmlFor={`url-${tipo}`}>
        <input
          id={`url-${tipo}`}
          type="url"
          value={url}
          onChange={e => escribir({ url: e.target.value })}
          placeholder={tipo === 'video' ? 'https://youtube.com/...' : 'https://...'}
          className={CLASE_CAMPO}
        />
      </Campo>
      <Campo etiqueta="Título (opcional)" htmlFor={`titulo-${tipo}`}>
        <input
          id={`titulo-${tipo}`}
          type="text"
          value={titulo}
          onChange={e => escribir({ titulo: e.target.value })}
          placeholder="Cómo lo ve el alumno en la lista"
          className={CLASE_CAMPO}
        />
      </Campo>
    </>
  )
}
