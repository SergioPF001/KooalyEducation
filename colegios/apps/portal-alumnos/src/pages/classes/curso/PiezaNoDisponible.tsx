import { useNavigate } from "react-router-dom";
import { EstadoVacio } from "@kooaly/api";
import { rutaCurso } from "../../../data/cursos";

/**
 * Lo que se ve cuando la dirección apunta a una pieza que el curso no tiene:
 * un enlace viejo, una lección que el docente retiró, un identificador ajeno.
 *
 * No redirige por su cuenta: quien llegó por un enlace tiene que enterarse de
 * que ya no está, en vez de aterrizar en otra cosa sin explicación.
 */
export default function PiezaNoDisponible({
  asignacionId,
  que,
}: {
  asignacionId: string;
  /** Con artículo: «la lección», «la tarea». */
  que: string;
}) {
  const navegar = useNavigate();

  return (
    <EstadoVacio
      titulo={`No encontramos ${que}`}
      descripcion="Puede que el docente la haya retirado o que el enlace ya no sea válido."
      accion="Ir al inicio del curso"
      onAccion={() => navegar(rutaCurso(asignacionId), { replace: true })}
    />
  );
}
