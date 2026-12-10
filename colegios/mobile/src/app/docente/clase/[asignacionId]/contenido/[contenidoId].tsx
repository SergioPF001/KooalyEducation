import { useMemo } from 'react';
import { Alert } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { mensajeAmable } from '@/api/errores';
import { AccionesContenido, LectorContenido, LectorEsqueleto } from '@/componentes/docente/Lectores';
import { MarcoPieza, PiezaNoDisponible } from '@/componentes/docente/MarcoClase';
import { contenidoEnPlan, useClase } from '@/datos/docente/ContextoClase';
import { useContenidoDe } from '@/datos/docente/material/datos';
import { inferirTipoDeContenido } from '@/datos/docente/material/util';
import { rutaEditor } from '@/datos/docente/rutas';

/** Una clase del temario (`LectorContenido`): su cuerpo, como lo va a leer el alumno. */
export default function VerContenido() {
  const { contenidoId } = useLocalSearchParams<{ contenidoId: string }>();
  const { plan, material, asignacionId } = useClase();
  const hallado = contenidoEnPlan(plan, contenidoId);
  const cuerpo = useContenidoDe(hallado ? contenidoId : null, asignacionId);

  /* El tipo real solo se sabe con el cuerpo: el temario no lo trae. */
  const contenido = useMemo(
    () =>
      hallado
        ? {
            ...hallado.contenido,
            tipo: cuerpo.datos ? inferirTipoDeContenido(cuerpo.bloques) : hallado.contenido.tipo,
            bloques: cuerpo.bloques,
          }
        : null,
    [hallado, cuerpo.datos, cuerpo.bloques]
  );

  const cambiarEstado = (publicado: boolean) =>
    void material
      .publicarContenido(contenidoId, publicado)
      .catch((error: unknown) => Alert.alert('No se pudo cambiar la visibilidad', mensajeAmable(error)));

  return (
    <MarcoPieza
      pie={
        hallado && contenido ? (
          <AccionesContenido
            publicado={contenido.publicado}
            alEditar={() =>
              router.push(rutaEditor(asignacionId, { modo: 'editar', tipo: 'contenido', id: contenidoId }))
            }
            alCambiarEstado={cambiarEstado}
          />
        ) : undefined
      }
    >
      {hallado && contenido ? (
        <LectorContenido
          key={contenido.id}
          contenido={contenido}
          bimestre={hallado.bimestre}
          cargando={cuerpo.cargando}
        />
      ) : material.cargando ? (
        <LectorEsqueleto />
      ) : (
        <PiezaNoDisponible que="la clase" />
      )}
    </MarcoPieza>
  );
}
