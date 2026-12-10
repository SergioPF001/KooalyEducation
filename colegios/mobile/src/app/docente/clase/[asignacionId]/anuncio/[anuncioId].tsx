import { useEffect, useRef } from 'react';
import { Alert } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { api } from '@/api/endpoints';
import { mensajeAmable } from '@/api/errores';
import { LectorAnuncio, LectorEsqueleto } from '@/componentes/docente/Lectores';
import { MarcoPieza, PiezaNoDisponible } from '@/componentes/docente/MarcoClase';
import { useCuenta } from '@/datos/docente';
import { anuncioEnPlan, useClase } from '@/datos/docente/ContextoClase';
import { rutaEditor } from '@/datos/docente/rutas';

/** Un aviso de la clase (`LectorAnuncio`), firmado por el docente en sesión. */
export default function VerAnuncio() {
  const { anuncioId } = useLocalSearchParams<{ anuncioId: string }>();
  const { plan, material, asignacionId } = useClase();
  const cuenta = useCuenta();
  const hallado = anuncioEnPlan(plan, anuncioId);

  /* Como en la web, abrirlo lo marca leído: el «Nuevo» del temario se apaga. */
  const marcado = useRef(false);
  const { recargar } = material;
  const sinLeer = hallado ? hallado.anuncio.visible && !hallado.anuncio.leido : false;
  useEffect(() => {
    if (!sinLeer || marcado.current) return;
    marcado.current = true;
    void api.marcarAnuncioLeido(anuncioId).then(recargar, () => {
      marcado.current = false;
    });
  }, [sinLeer, anuncioId, recargar]);

  const cambiarEstado = (visible: boolean) =>
    void material
      .publicarAnuncio(anuncioId, visible)
      .catch((error: unknown) => Alert.alert('No se pudo cambiar la visibilidad', mensajeAmable(error)));

  return (
    <MarcoPieza>
      {hallado ? (
        <LectorAnuncio
          key={hallado.anuncio.id}
          anuncio={hallado.anuncio}
          bimestre={hallado.bimestre}
          autor={cuenta.nombreCompleto || 'Docente'}
          alEditar={() => router.push(rutaEditor(asignacionId, { modo: 'editar', tipo: 'anuncio', id: anuncioId }))}
          alCambiarEstado={cambiarEstado}
        />
      ) : material.cargando ? (
        <LectorEsqueleto />
      ) : (
        <PiezaNoDisponible que="el anuncio" />
      )}
    </MarcoPieza>
  );
}
