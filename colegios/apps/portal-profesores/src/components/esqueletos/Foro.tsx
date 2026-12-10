import { Esqueleto, LineasEsqueleto, ZonaEsqueleto } from '@kooaly/api'

/**
 * Esqueletos del foro: el listado de publicaciones y el hilo de una.
 *
 * Gemelos de `TarjetaPost` en pages/forum/ForoPage.tsx y del detalle en
 * pages/forum/PostPage.tsx. Cada publicación es una fila separada por su
 * borde inferior, con el autor arriba, el título, las etiquetas, el adelanto
 * y las dos píldoras de acción al pie.
 */
function PostEsqueleto() {
  return (
    <div className="flex flex-col gap-1.5 rounded-lg border-b border-outline-variant px-4 py-3">
      {/* Quién y cuándo */}
      <div className="flex flex-wrap items-center gap-[7px]">
        <Esqueleto className="h-6 w-6 rounded-full" />
        <Esqueleto className="h-3 w-32" />
        <Esqueleto className="h-3 w-16" />
      </div>

      {/* Título */}
      <Esqueleto className="h-[19px] w-[70%]" />

      {/* Etiquetas de categoría */}
      <div className="flex flex-wrap items-center gap-1.5 py-0.5">
        <Esqueleto className="h-5 w-20 rounded-full" />
        <Esqueleto className="h-5 w-16 rounded-full" />
      </div>

      {/* Adelanto: dos renglones, que es lo que deja ver el `line-clamp-2` */}
      <LineasEsqueleto lineas={2} />

      {/* Votos y respuestas */}
      <div className="flex w-fit items-center gap-2 pt-1.5">
        <Esqueleto className="h-7 w-16 rounded-full" />
        <Esqueleto className="h-7 w-20 rounded-full" />
      </div>
    </div>
  )
}

/** El listado de publicaciones. */
export function ForoEsqueleto({ posts = 4 }: { posts?: number }) {
  return (
    <ZonaEsqueleto que="el foro" className="flex flex-col">
      {Array.from({ length: posts }, (_, i) => (
        <PostEsqueleto key={i} />
      ))}
    </ZonaEsqueleto>
  )
}

/**
 * El hilo abierto: la publicación entera arriba y sus respuestas debajo.
 *
 * Aquí el cuerpo va con más renglones que en el listado porque no está
 * recortado: se lee completo.
 */
export function HiloEsqueleto({ respuestas = 3 }: { respuestas?: number }) {
  return (
    <ZonaEsqueleto que="el hilo" className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-[7px]">
          <Esqueleto className="h-8 w-8 rounded-full" />
          <Esqueleto className="h-3.5 w-36" />
          <Esqueleto className="h-3 w-16" />
        </div>

        <Esqueleto className="h-7 w-[80%]" />

        <div className="flex flex-wrap items-center gap-1.5">
          <Esqueleto className="h-5 w-20 rounded-full" />
          <Esqueleto className="h-5 w-16 rounded-full" />
        </div>

        <LineasEsqueleto lineas={5} />
      </div>

      <div className="flex flex-col gap-4 border-t border-outline-variant pt-4">
        {Array.from({ length: respuestas }, (_, i) => (
          <div key={i} className="flex gap-3">
            <Esqueleto className="h-8 w-8 rounded-full" />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <Esqueleto className="h-3 w-28" />
              <LineasEsqueleto lineas={2} />
            </div>
          </div>
        ))}
      </div>
    </ZonaEsqueleto>
  )
}
