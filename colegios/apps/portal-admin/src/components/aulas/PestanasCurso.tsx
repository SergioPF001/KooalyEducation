import { Pestana } from '../ui/explorador'

/**
 * Barra de pestañas de las secciones del aula que trabajan un curso por vez
 * —Notas y Actividades—. Los márgenes negativos la estiran hasta los bordes
 * del panel, así la línea inferior lo cruza de lado a lado.
 */
export default function PestanasCurso({
  cursos,
  activo,
  onElegir,
}: {
  cursos: string[]
  activo: string
  onElegir: (curso: string) => void
}) {
  return (
    <div className="-mx-[18px] shrink-0 border-b border-outline-variant px-[18px]">
      <div className="flex items-center gap-1 overflow-x-auto">
        {cursos.map(nombre => (
          <Pestana key={nombre} activa={nombre === activo} onClick={() => onElegir(nombre)}>
            {nombre}
          </Pestana>
        ))}
      </div>
    </div>
  )
}
