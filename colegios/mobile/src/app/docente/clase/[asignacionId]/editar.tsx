import { useMemo, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { mensajeAmable } from '@/api/errores';
import { LectorEsqueleto } from '@/componentes/docente/Lectores';
import { MarcoPieza, PiezaNoDisponible } from '@/componentes/docente/MarcoClase';
import { EditorContenido } from '@/componentes/docente/material/EditorContenido';
import { FormularioMaterial, type TipoNuevo } from '@/componentes/docente/material/FormularioMaterial';
import { actividadEnPlan, anuncioEnPlan, contenidoEnPlan, useClase } from '@/datos/docente/ContextoClase';
import { useContenidoDe, useCuestionarioDe } from '@/datos/docente/material/datos';
import {
  agregarMaterialEn,
  guardarActividadEn,
  guardarAnuncioEn,
  guardarContenidoEn,
  type MaterialNuevo,
} from '@/datos/docente/material/guardado';
import { aCamposDeEvaluacion } from '@/datos/docente/material/plan';
import { inferirTipoDeContenido } from '@/datos/docente/material/util';
import { rutaClase, rutaPieza, type TipoPieza } from '@/datos/docente/rutas';

type Parametros = {
  modo: 'editar' | 'nuevo';
  tipo?: TipoPieza;
  id?: string;
  bimestreId?: string;
  tipoNuevo?: TipoNuevo;
};

/**
 * El formulario del material, encima del temario o del lector: en la web es
 * el mismo panel derecho que cambia a modo edición. Guardar cierra el
 * formulario; si falla, queda abierto con lo escrito.
 */
export default function Editar() {
  const parametros = useLocalSearchParams<Parametros>();
  const { plan, material, asignacionId } = useClase();
  const [guardando, setGuardando] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);

  const id = parametros.id ?? '';
  const contenido = parametros.tipo === 'contenido' ? contenidoEnPlan(plan, id) : null;
  const actividad = parametros.tipo === 'actividad' ? actividadEnPlan(plan, id) : null;
  const anuncio = parametros.tipo === 'anuncio' ? anuncioEnPlan(plan, id) : null;
  const bimestreNuevo = parametros.modo === 'nuevo' ? plan.find((b) => b.id === parametros.bimestreId) : undefined;

  /* El cuerpo de la lección y las preguntas de la evaluación se piden aparte:
     sin ellos, editar partiría de un formulario en blanco y guardar borraría
     lo que ya tenía. */
  const cuerpo = useContenidoDe(contenido ? id : null, asignacionId);
  const examen = useCuestionarioDe(actividad?.actividad.tipo === 'evaluacion' ? id : null, asignacionId);

  const actividadCompleta = useMemo(() => {
    if (!actividad) return null;
    if (actividad.actividad.tipo !== 'evaluacion' || !examen.cuestionario) return actividad.actividad;
    const campos = aCamposDeEvaluacion(examen.cuestionario);
    return {
      ...actividad.actividad,
      intentos: campos.intentos ?? actividad.actividad.intentos,
      tiempoLimite: campos.limiteMinutos ?? undefined,
      preguntas: campos.preguntas,
    };
  }, [actividad, examen.cuestionario]);

  /** Corre un guardado avisando de en qué anda; si falla, el formulario sigue abierto. */
  const correr = async (accion: () => Promise<void>) => {
    setGuardando(true);
    setFallo(null);
    try {
      await accion();
    } catch (problema) {
      setFallo(mensajeAmable(problema) || 'No se pudo guardar. Probá de nuevo.');
      setGuardando(false);
    }
  };

  const eliminar = (nombre: string, accion: () => Promise<void>) =>
    Alert.alert('Eliminar', `¿Eliminar «${nombre}»? Esta acción no se puede deshacer.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: () =>
          void correr(async () => {
            await accion();
            router.dismissTo(rutaClase(asignacionId));
          }),
      },
    ]);

  if (parametros.modo === 'nuevo') {
    if (!bimestreNuevo) return <Esperando cargando={material.cargando} que="el bimestre" />;
    return (
      <FormularioMaterial
        asignacionId={asignacionId}
        key={`nuevo-${bimestreNuevo.id}`}
        bimestre={bimestreNuevo}
        tipoInicial={parametros.tipoNuevo}
        guardando={guardando}
        fallo={fallo}
        alCancelar={() => router.back()}
        alEnviar={(nuevo: MaterialNuevo) =>
          void correr(async () => {
            const creado = await agregarMaterialEn(material, bimestreNuevo.id, nuevo);
            /* Lo recién creado se abre en el acto, como en la web. */
            if (creado) router.replace(rutaPieza(asignacionId, creado.tipo, creado.id));
            else router.back();
          })
        }
      />
    );
  }

  if (contenido) {
    if (!cuerpo.datos) return <Esperando cargando que="la clase" />;
    const base = { ...contenido.contenido, tipo: inferirTipoDeContenido(cuerpo.bloques), bloques: cuerpo.bloques };
    return (
      <EditorContenido
        key={`editar-${base.id}`}
        contenido={base}
        bimestre={contenido.bimestre}
        guardando={guardando}
        fallo={fallo}
        alCancelar={() => router.back()}
        alGuardar={(editado) =>
          void correr(async () => {
            await guardarContenidoEn(material, contenido.bimestre.id, editado);
            /* Pasarla a publicada o a borrador desde el formulario también cuenta. */
            if (editado.publicado !== contenido.contenido.publicado) {
              await material.publicarContenido(editado.id, editado.publicado);
            }
            router.back();
          })
        }
        alEliminar={() => eliminar(contenido.contenido.titulo, () => material.eliminarContenido(id))}
      />
    );
  }

  if (actividad && actividadCompleta) {
    if (actividad.actividad.tipo === 'evaluacion' && examen.cargando) return <Esperando cargando que="la evaluación" />;
    return (
      <FormularioMaterial
        asignacionId={asignacionId}
        key={`editar-${actividadCompleta.id}`}
        bimestre={actividad.bimestre}
        actividad={actividadCompleta}
        guardando={guardando}
        fallo={fallo}
        alCancelar={() => router.back()}
        alEnviar={(resultado) =>
          resultado.clase === 'actividad' &&
          void correr(async () => {
            await guardarActividadEn(material, actividad.bimestre.id, resultado.actividad, actividad.actividad.publicado);
            router.back();
          })
        }
        alEliminar={() => eliminar(actividad.actividad.titulo, () => material.eliminarActividad(id))}
      />
    );
  }

  if (anuncio) {
    return (
      <FormularioMaterial
        asignacionId={asignacionId}
        key={`editar-${anuncio.anuncio.id}`}
        bimestre={anuncio.bimestre}
        anuncio={anuncio.anuncio}
        guardando={guardando}
        fallo={fallo}
        alCancelar={() => router.back()}
        alEnviar={(resultado) =>
          resultado.clase === 'anuncio' &&
          void correr(async () => {
            await guardarAnuncioEn(material, anuncio.bimestre.id, resultado.anuncio);
            router.back();
          })
        }
        alEliminar={() => eliminar(anuncio.anuncio.titulo, () => material.eliminarAnuncio(id))}
      />
    );
  }

  return <Esperando cargando={material.cargando} que="el material" />;
}

/** Mientras llega lo que se va a editar, o si ya no existe. */
function Esperando({ cargando, que }: { cargando: boolean; que: string }) {
  return (
    <MarcoPieza>
      {cargando ? (
        <View style={estilos.espera}>
          <LectorEsqueleto />
        </View>
      ) : (
        <PiezaNoDisponible que={que} />
      )}
    </MarcoPieza>
  );
}

const estilos = StyleSheet.create({
  espera: { minHeight: 200 },
});
