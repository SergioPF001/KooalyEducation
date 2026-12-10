import { useMemo, type ReactNode } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EtiquetaEnVivo, PuntoLatiendo } from '@/componentes/portal/EnVivo';
import { EstadoCarga } from '@/componentes/portal/EstadoCarga';
import { EstadoVacio } from '@/componentes/portal/EstadoVacio';
import { Pagina } from '@/componentes/portal/Pagina';
import { Texto } from '@/componentes/ui/Texto';
import { useCursosInicio } from '@/datos/alumno';
import { useContextoCurso } from '@/datos/alumno/ContextoCurso';
import { recorridoDe, type Pieza } from '@/datos/alumno/curso';
import { rutaCurso, rutaItem } from '@/datos/alumno/rutas';
import { FUENTE, useTema } from '@/tema/tema';
import { CabeceraAlumno } from '@/componentes/alumno/CabeceraAlumno';

/** La clase en vivo de este curso, si el docente la abrió y sigue dentro. */
export function useEnVivo(asignacionId: string) {
  const { cursos } = useCursosInicio();
  return cursos.find((c) => c.id === asignacionId)?.enVivo ?? null;
}

/** La cabecera del curso: el nombre y, con clase en vivo, el acceso a la reunión. */
export function CabeceraCurso({ ocultarTitulo = false }: { ocultarTitulo?: boolean }) {
  const { c } = useTema();
  const { curso, asignacionId, cargando } = useContextoCurso();
  const enVivo = useEnVivo(asignacionId);
  if (ocultarTitulo && !enVivo) return null;

  return (
    <View style={estilos.cabecera}>
      {!ocultarTitulo && (
        <View style={estilos.titulo}>
          <Texto variante="seccion" accessibilityRole="header" style={{ flexShrink: 1, lineHeight: 32 }}>
            {curso.titulo || (cargando ? ' ' : 'Curso')}
          </Texto>
          {enVivo && <EtiquetaEnVivo />}
        </View>
      )}
      {enVivo && (
        <Pressable
          accessibilityRole="button"
          disabled={!enVivo.url}
          onPress={() => void Linking.openURL(enVivo.url)}
          style={({ pressed }) => [
            estilos.unirse,
            { backgroundColor: pressed ? c.actionActive : c.action, opacity: enVivo.url ? 1 : 0.5 },
          ]}
        >
          <PuntoLatiendo color={c.onAction} />
          <Texto style={{ fontFamily: FUENTE.negrita, fontSize: 13, color: c.onAction }}>Unirte a la clase</Texto>
        </Pressable>
      )}
    </View>
  );
}

/**
 * El marco de una pieza abierta (lección, tarea, evaluación o aviso): el
 * progreso del curso arriba y «Atrás»/«Siguiente» fijos abajo para recorrer
 * el material en orden sin apilar lectores en el historial.
 */
export function MarcoPieza({
  pieza,
  children,
  sinCaja = false,
}: {
  pieza: Pieza;
  children: ReactNode;
  sinCaja?: boolean;
}) {
  const { c } = useTema();
  const margenes = useSafeAreaInsets();
  const { curso, asignacionId, error, recargar, noExiste } = useContextoCurso();
  const recorrido = useMemo(() => recorridoDe(curso.plan), [curso.plan]);
  const indice = recorrido.findIndex((p) => p.tipo === pieza.tipo && p.id === pieza.id);

  /* Se reemplaza la pieza en vez de apilar otra: «atrás» del sistema vuelve
     al temario, no a la lección anterior. */
  const irA = (delta: number) => {
    const destino = recorrido[indice + delta];
    if (destino) router.replace(rutaItem(asignacionId, destino.tipo, destino.id));
  };

  if (noExiste) {
    return (
      <Pagina migas={{ grupos: ['Mis cursos'], actual: 'Curso' }} atras bordeInferior>
        <EstadoVacio
          titulo="No encontramos este curso"
          descripcion="Puede que ya no esté entre tus cursos o que el enlace no sea válido."
          accion="Ir al inicio"
          alAccion={() => router.replace('/alumno')}
        />
      </Pagina>
    );
  }

  return (
    <Pagina
      migas={{ grupos: ['Mis cursos'], actual: curso.titulo || 'Curso' }}
      atras
      cabecera={<CabeceraAlumno atras progreso={curso.progreso} />}
      fondo={c.surface}
      contenido={estilos.contenido}
      pie={
        <View
          style={[
            estilos.pie,
            { borderTopColor: c.outlineVariant, backgroundColor: c.surface, paddingBottom: 12 + margenes.bottom },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            disabled={indice <= 0}
            onPress={() => irA(-1)}
            style={({ pressed }) => [
              estilos.paso,
              {
                borderWidth: 1,
                borderColor: c.outlineVariant,
                backgroundColor: pressed ? c.surfaceContainer : c.surface,
                opacity: indice <= 0 ? 0.4 : 1,
              },
            ]}
          >
            <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 14 }}>Atrás</Texto>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={indice < 0 || indice >= recorrido.length - 1}
            onPress={() => irA(1)}
            style={({ pressed }) => [
              estilos.paso,
              {
                backgroundColor: pressed ? c.actionActive : c.action,
                opacity: indice < 0 || indice >= recorrido.length - 1 ? 0.4 : 1,
              },
            ]}
          >
            <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 14, color: c.onAction }}>Siguiente</Texto>
          </Pressable>
        </View>
      }
    >
      {error && <EstadoCarga cargando={false} error={error} recargar={recargar} que="el curso" />}
      {sinCaja ? children : <View style={estilos.lector}>{children}</View>}
    </Pagina>
  );
}

/** Lo que se ve si la dirección apunta a una pieza que el curso no tiene. */
export function PiezaNoDisponible({ que }: { que: string }) {
  const { asignacionId } = useContextoCurso();
  return (
    <EstadoVacio
      titulo={`No encontramos ${que}`}
      descripcion="Puede que el docente la haya retirado o que el enlace ya no sea válido."
      accion="Ir al inicio del curso"
      alAccion={() => router.replace(rutaCurso(asignacionId) as Href)}
    />
  );
}

const estilos = StyleSheet.create({
  contenido: { paddingTop: 12, paddingHorizontal: 20, paddingBottom: 24, gap: 16 },
  cabecera: { gap: 12 },
  titulo: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 12 },
  unirse: {
    alignSelf: 'flex-start',
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    borderRadius: 7,
  },
  lector: { gap: 20 },
  pie: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderTopWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  paso: {
    flex: 1,
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
