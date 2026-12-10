import AvatarPersona from '../ui/AvatarPersona'

/* ────────────────────────────────────────────────────────────
   Piezas comunes de las tablas académicas —Notas y Asistencia—:
   la nómina fija a la izquierda, las dos filas de cabecera y
   las líneas que separan grupos y columnas, para que las dos
   secciones no se separen con el uso.
   ──────────────────────────────────────────────────────────── */

/** Ancho de la columna fija con la ficha del alumno. */
export const ANCHO_ALUMNO = 232
/** Altos de las dos filas de cabecera; el `top` de la segunda depende de esto. */
export const ALTO_GRUPO = 38
export const ALTO_COLUMNA = 34
/** Alto de las filas de alumno. */
export const altoFila = 'h-[52px]'

export const thBase =
  'border-b border-outline-variant text-[11px] font-semibold text-on-surface-variant'

/** Línea entre grupos —una competencia, un mes—, a tono entero. */
export const lineaGrupo = 'border-l border-outline-variant'
/** Línea entre columnas de un mismo grupo, más tenue. */
export const lineaColumna = 'border-l border-outline-variant/60'
/** Columnas de resumen: mismo tono en la cabecera y en el cuerpo. */
export const tonoResumen = 'bg-surface-container-low group-hover:bg-surface-container'

/** Esquina de la tabla: se queda fija en las dos direcciones. */
export function CabeceraAlumno() {
  return (
    <th
      scope="col"
      rowSpan={2}
      style={{ width: ANCHO_ALUMNO, minWidth: ANCHO_ALUMNO }}
      className={`sticky left-0 top-0 z-40 border-r bg-surface px-4 text-left ${thBase}`}
    >
      Estudiante
    </th>
  )
}

/** Ficha del alumno; queda fija al recorrer las columnas. */
export function CeldaAlumno({
  alumno,
}: {
  /* Solo lo que la celda pinta: así la comparten la tabla de notas, que trae
     la nómina entera, y la de asistencia, que trae lo que devuelve su propia
     consulta. */
  alumno: { nombre: string; codigo: string; avatarUrl?: string | null }
}) {
  return (
    <th
      scope="row"
      style={{ width: ANCHO_ALUMNO, minWidth: ANCHO_ALUMNO }}
      className={`sticky left-0 z-10 border-b border-r border-outline-variant/60 bg-surface px-4 text-left transition-colors group-hover:bg-surface-container-low ${altoFila}`}
    >
      <span className="flex min-w-0 items-center gap-2.5">
        <AvatarPersona nombre={alumno.nombre} avatarUrl={alumno.avatarUrl} tam={32} />
        <span className="min-w-0">
          <span className="block truncate text-xs font-semibold text-on-surface">
            {alumno.nombre}
          </span>
          <span className="block truncate text-[10px] font-medium tabular-nums text-on-surface-variant">
            {alumno.codigo}
          </span>
        </span>
      </span>
    </th>
  )
}

/** Dato del resumen de la sección: píldora de borde tenue. */
export function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span className="flex h-[26px] items-center gap-1.5 whitespace-nowrap rounded-full border border-outline-variant px-3 text-[11px] font-medium text-on-surface-variant">
      {children}
    </span>
  )
}
