/**
 * Rótulo que distingue lo que escribe un docente en el foro del aula.
 *
 * Vive aquí y no en cada portal porque lo pintan los dos —el alumno lo ve en
 * lo que responde su tutor, y el docente, en lo suyo— y tiene que verse igual.
 * La mensajería de padres la reusa con otro texto para marcar al tutor.
 */
export function EtiquetaDocente({
  texto = 'Docente',
  sobreAcento = false,
}: {
  texto?: string
  /**
   * Va sobre un fondo azul pastel —un tema fijado del foro—. Ahí el pastel
   * propio de la etiqueta se fundía con el de la tarjeta; sobre ese fondo
   * lleva el claro de la superficie con el texto en azul.
   */
  sobreAcento?: boolean
}) {
  return (
    <span
      className={`inline-flex h-[18px] shrink-0 items-center rounded-[5px] px-1.5 text-[11px] font-semibold uppercase leading-none tracking-wide ${
        sobreAcento ? 'bg-surface text-primary' : 'bg-primary-container text-on-primary-container'
      }`}
    >
      {texto}
    </span>
  )
}
