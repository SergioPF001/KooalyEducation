/**
 * Edición de una lección ya guardada: el título y su cuerpo.
 *
 * Aparte de `FormularioMaterial` porque no es lo mismo: aquel da de alta
 * cualquier pieza del bimestre y esta trabaja sobre una lección que ya existe,
 * con sus bloques cargados. Las dos comparten los ladrillos —cabecera, campos,
 * cuerpo por tipo—, que es lo que mantiene el aspecto igual.
 */
import { useRotuloPeriodo } from '../periodos'
import { useState } from 'react'
import { CircleCheck, Trash2 } from 'lucide-react'
import { BotonLector, CabeceraLector, Campo } from './piezas'
import { CuerpoMaterial } from './cuerpos'
import type { Bimestre, Contenido } from './tipos'
import { conHuecosDeTexto } from './util'

/**
 * El mismo panel derecho, en modo edición. Trabaja sobre un borrador propio:
 * hasta que no se guarda, el plan del curso queda intacto y «Cancelar» deja
 * todo como estaba.
 *
 * El contenido es un solo campo: el docente escribe y, donde quiera, adjunta
 * un archivo. Lo adjuntado se puede subir y bajar dentro del texto, y el
 * alumno lo lee en ese mismo orden. Por dentro sigue siendo una secuencia de
 * bloques —es lo que guarda el servidor—, pero en pantalla es un solo sitio
 * donde se escribe.
 */
export function EditorContenido({
  contenido,
  bimestre,
  guardando,
  fallo,
  guardado = null,
  onGuardar,
  onCancelar,
  onEliminar,
}: {
  contenido: Contenido
  bimestre: Bimestre
  guardando: boolean
  /** Qué salió mal al guardar; nulo si no hubo nada. */
  fallo: string | null
  /** La confirmación del último guardado, para que se vea que se guardó. */
  guardado?: string | null
  onGuardar: (editado: Contenido) => void
  onCancelar: () => void
  onEliminar: () => void
}) {
  const rotuloPeriodo = useRotuloPeriodo().singular
  const [borrador, setBorrador] = useState<Contenido>(() => ({
    ...contenido,
    /* Los huecos de texto son solo del modo Clase: un material de Video,
       PDF o Enlace guarda una única pieza, sin renglones vacíos alrededor. */
    bloques: contenido.tipo === 'clase' ? conHuecosDeTexto(contenido.bloques) : contenido.bloques,
  }))

  const cambiar = <K extends keyof Contenido>(campo: K, valor: Contenido[K]) =>
    setBorrador(prev => ({ ...prev, [campo]: valor }))

  const bloques = borrador.bloques
  const adjuntos = bloques.filter(b => b.tipo === 'archivo' || b.tipo === 'imagen')
  const subiendo = adjuntos.some(b => 'subiendo' in b && b.subiendo)
  const sinTitulo = !borrador.titulo.trim()

  return (
    <article className="flex flex-col gap-5 p-5">
      <CabeceraLector
        estado={borrador.publicado ? 'Publicado' : 'Borrador'}
        publicado={borrador.publicado}
        onAlternar={() => cambiar('publicado', !borrador.publicado)}
      >
        <button
          type="button"
          onClick={onEliminar}
          disabled={guardando}
          className="flex h-9 items-center justify-center gap-2 rounded-[7px] border border-error/40 px-4 text-sm font-semibold text-error outline-none transition-colors hover:bg-error-container focus-visible:ring-2 focus-visible:ring-error disabled:opacity-50"
        >
          <Trash2 size={16} /> Eliminar
        </button>
        <BotonLector onClick={onCancelar}>Cancelar</BotonLector>
        <BotonLector
          onClick={() => onGuardar({ ...borrador, titulo: borrador.titulo.trim() })}
          principal
          deshabilitado={sinTitulo || subiendo || guardando}
        >
          {guardando ? 'Guardando…' : 'Guardar cambios'}
        </BotonLector>
      </CabeceraLector>

      <p className="text-[13px] font-medium leading-5 text-on-surface-variant">
        Editando material del {rotuloPeriodo} {bimestre.numero} — {bimestre.titulo}
      </p>

      <Campo etiqueta="Título del material" htmlFor="titulo-material">
        <input
          id="titulo-material"
          type="text"
          value={borrador.titulo}
          onChange={e => cambiar('titulo', e.target.value)}
          placeholder={`Ej: Presentación del ${rotuloPeriodo.toLowerCase()}`}
          className="w-full rounded-2xl border border-outline-variant bg-surface-container-low px-4 py-3 text-sm text-on-surface outline-none transition-colors placeholder:text-on-surface-variant focus:border-primary"
        />
      </Campo>

      <CuerpoMaterial
        tipo={borrador.tipo}
        bloques={bloques}
        onCambiarTipo={t => cambiar('tipo', t)}
        onCambiarBloques={b => cambiar('bloques', b)}
      />

      {subiendo && (
        <p className="text-xs font-medium leading-4 text-on-surface-variant">
          Esperá a que termine la subida para guardar.
        </p>
      )}

      {fallo && (
        <p className="rounded-2xl border border-error/30 bg-error-container p-3 text-[13px] font-medium leading-5 text-on-error-container">
          {fallo}
        </p>
      )}

      {guardado && !fallo && (
        <p
          role="status"
          className="flex items-center gap-2 rounded-[7px] bg-success-container px-3 py-2.5 text-[13px] font-medium leading-5 text-on-success-container"
        >
          <CircleCheck size={16} strokeWidth={2} className="shrink-0" />
          {guardado}
        </p>
      )}
    </article>
  )
}
