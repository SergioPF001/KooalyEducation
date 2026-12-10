import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { PantallaNotas } from '@/componentes/notas/PantallaNotas';
import { useHorario, useNotas, useNotasDetalle } from '@/datos/alumno';
import { rutaCurso } from '@/datos/alumno/rutas';
import { useSalaUsuario } from '@/tiempo-real/ProveedorTiempoReal';
import { useRefrescoAcademico } from './RefrescoAcademico';

/** «Mis notas» (`NotasPage`): curso por curso, cada competencia y sus criterios. */
export function NotasAlumno() {
  const [periodoElegido, setPeriodoElegido] = useState<string | undefined>(undefined);
  const detalle = useNotasDetalle(periodoElegido);
  const { notas: oficiales, recargar: recargarOficiales } = useNotas(periodoElegido);
  const { asignaciones, cursos, cargando: cargandoCursos } = useHorario();

  const recargar = () => {
    detalle.recargar();
    recargarOficiales();
  };

  useRefrescoAcademico(recargar);

  /* Que el docente guarde una nota del periodo que se mira refresca sola. */
  useSalaUsuario((cambio) => {
    if (!periodoElegido || cambio.periodoId === detalle.periodoActivo) recargar();
  });

  return (
    <View style={{ gap: 24, paddingTop: 24 }}>
      <PantallaNotas
        mostrarEncabezado={false}
        titulo="Mis notas"
        bajada="Cada curso se evalúa por competencias, y cada competencia por criterios. Acá vas a ver la nota de cada criterio y el promedio que llevás en cada competencia y en el curso."
        persona="propia"
        cursos={detalle.cursos}
        oficiales={oficiales}
        periodos={detalle.periodos}
        periodoActivo={detalle.periodoActivo}
        alElegirPeriodo={setPeriodoElegido}
        cargando={detalle.cargando}
        refrescando={detalle.refrescando}
        error={detalle.error}
        recargar={detalle.recargar}
        cinta={cursos}
        cargandoCinta={cargandoCursos}
        abrirCurso={(nombreCurso) => {
          /* El enlace a la clase sale de los cursos del alumno, por el nombre. */
          const curso = asignaciones.find((a) => a.curso === nombreCurso);
          router.push(curso ? rutaCurso(curso.id) : '/alumno');
        }}
      />
    </View>
  );
}
