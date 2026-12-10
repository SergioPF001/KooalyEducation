import { SeccionAcademica } from '@/componentes/portal/SeccionAcademica';
import { useState } from 'react';
import { router } from 'expo-router';
import { PantallaNotas } from '@/componentes/notas/PantallaNotas';
import { useCursosDelHijo, useNotasDe, useNotasDetalleDe } from '@/datos/apoderado';
import { useHijo } from '@/datos/apoderado/ContextoHijo';
import { rutaCursoHijo } from '@/datos/apoderado/rutas';

/**
 * «Notas» (`NotasPage` de padres): la misma lectura que el alumno
 * —curso, competencias y criterios, el promedio y lo que falta corregir—,
 * contada en tercera persona.
 */
export function NotasApoderado() {
  const { hijoId, cargando: cargandoHijos } = useHijo();
  const [periodoElegido, setPeriodoElegido] = useState<string | undefined>(undefined);
  const detalle = useNotasDetalleDe(hijoId, periodoElegido);
  const { notas: oficiales, recargar: recargarOficiales } = useNotasDe(hijoId, periodoElegido);
  const { cursos, cargando: cargandoCursos } = useCursosDelHijo(hijoId);

  const recargar = () => {
    detalle.recargar();
    recargarOficiales();
  };

  return (
    <SeccionAcademica migas={{ grupos: ['Académico'], actual: 'Notas' }} alRecargar={recargar}>
      <PantallaNotas
        mostrarEncabezado={false}
        /* Al cambiar de hijo se vuelve a montar: no se reciclan la búsqueda
           ni el filtro del anterior. */
        key={hijoId ?? 'sin-hijo'}
        titulo="Notas"
        bajada="Cada curso se evalúa por competencias, y cada competencia por criterios. Acá podés ver la nota de cada criterio y el promedio del estudiante en cada competencia y curso."
        persona="tercera"
        cursos={detalle.cursos}
        oficiales={oficiales}
        periodos={detalle.periodos}
        periodoActivo={detalle.periodoActivo}
        alElegirPeriodo={setPeriodoElegido}
        cargando={cargandoHijos || detalle.cargando}
        refrescando={detalle.refrescando}
        error={detalle.error}
        recargar={detalle.recargar}
        cinta={cursos}
        cargandoCinta={cargandoHijos || cargandoCursos}
        abrirCurso={(nombreCurso) => {
          const curso = cursos.find((c) => c.titulo === nombreCurso);
          router.push(curso ? rutaCursoHijo(curso.id) : '/apoderado');
        }}
      />
    </SeccionAcademica>
  );
}
