import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, StyleSheet, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { Video } from 'lucide-react-native';
import { api } from '@/api/endpoints';
import { mensajeAmable } from '@/api/errores';
import { PuntoLatiendo } from '@/componentes/portal/EnVivo';
import { EstadoCarga } from '@/componentes/portal/EstadoCarga';
import { EstadoVacio } from '@/componentes/portal/EstadoVacio';
import { Pagina } from '@/componentes/portal/Pagina';
import { Texto } from '@/componentes/ui/Texto';
import { useAhora, useClasesEnVivo } from '@/datos/docente';
import { useClase } from '@/datos/docente/ContextoClase';
import { rutaClase } from '@/datos/docente/rutas';
import { FUENTE, useTema } from '@/tema/tema';

/**
 * La cabecera de la clase (`CursoMaterialPage`): el nombre del curso y su
 * único acceso suelto, el equivalente docente del «Unirte a la clase» del
 * alumno. Crea la reunión de Meet y deja al docente dentro; mientras sigue
 * en vivo, el distintivo la vuelve a abrir.
 */
export function CabeceraClase({
  ocultarTitulo = false,
  enCabecera = false,
}: {
  ocultarTitulo?: boolean;
  enCabecera?: boolean;
}) {
  const { c } = useTema();
  const { asignacionId, titulo } = useClase();
  const ahora = useAhora();
  const clases = useClasesEnVivo();
  const abierta = clases.datos?.find(
    x => x.asignacionId === asignacionId && new Date(x.terminaEn).getTime() > ahora.getTime()
  );
  const [creando, setCreando] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);

  const crear = async () => {
    if (abierta || creando) return;
    setCreando(true);
    setFallo(null);
    try {
      const clase = await api.crearClaseEnVivo(asignacionId);
      await Linking.openURL(clase.meetUrl);
      clases.recargar();
    } catch (problema) {
      if (enCabecera) Alert.alert('No se pudo crear la clase', mensajeAmable(problema));
      else setFallo(mensajeAmable(problema));
    } finally {
      setCreando(false);
    }
  };

  return (
    <View style={[estilos.cabecera, enCabecera && { flexWrap: 'nowrap', flexShrink: 0 }]}>
      {!ocultarTitulo && (
        <Texto variante="seccion" accessibilityRole="header" style={estilos.titulo}>
          {titulo || ' '}
        </Texto>
      )}
      {abierta ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Clase en vivo. Volver a la reunión de Google Meet"
          onPress={() => void Linking.openURL(abierta.meetUrl)}
          style={({ pressed }) => [
            estilos.enVivo,
            enCabecera && { paddingHorizontal: 10, gap: 6 },
            { backgroundColor: c.primaryContainer, opacity: pressed ? 0.8 : 1 },
          ]}
        >
          <PuntoLatiendo color={c.primary} />
          <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 13, color: c.onPrimaryContainer }}>
            Clase en vivo
          </Texto>
        </Pressable>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityHint="Crea la clase en vivo de este curso en Google Meet"
          disabled={creando}
          onPress={() => void crear()}
          style={({ pressed }) => [
            estilos.crear,
            enCabecera && { paddingHorizontal: 10, gap: 6 },
            { backgroundColor: pressed ? c.actionActive : c.action, opacity: creando ? 0.7 : 1 },
          ]}
        >
          {creando ? (
            <ActivityIndicator size="small" color={c.onAction} />
          ) : (
            <Video size={15} strokeWidth={2.25} color={c.onAction} />
          )}
          <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 13, color: c.onAction }}>
            {creando ? 'Creando…' : 'Crear clase'}
          </Texto>
        </Pressable>
      )}
      {fallo && (
        <Texto
          accessibilityRole="alert"
          style={{ width: '100%', fontFamily: FUENTE.media, fontSize: 12, color: c.error }}
        >
          {fallo}
        </Texto>
      )}
    </View>
  );
}

/** Lo que se ve si la clase ya no está entre las del docente. */
export function ClaseNoEncontrada() {
  return (
    <Pagina migas={{ grupos: ['Mis clases'], actual: 'Clase' }} atras bordeInferior>
      <EstadoVacio
        titulo="No encontramos esta clase"
        descripcion="Puede que ya no esté entre tus clases o que el enlace no sea válido."
        accion="Ir a mis clases"
        alAccion={() => router.replace('/docente')}
      />
    </Pagina>
  );
}

/**
 * El marco de una pieza abierta —lección, actividad o aviso—: la cabecera
 * de la clase y el lector en su caja, como el panel derecho de la web.
 */
export function MarcoPieza({ children, pie }: { children: ReactNode; pie?: ReactNode }) {
  const { titulo, noExiste, material } = useClase();
  if (noExiste) return <ClaseNoEncontrada />;
  return (
    <Pagina
      migas={{ grupos: ['Mis clases'], actual: titulo || 'Clase' }}
      atras
      bordeInferior={!pie}
      alRecargar={material.recargar}
      contenido={estilos.contenido}
      pie={pie}
    >
      {material.error && (
        <EstadoCarga
          cargando={false}
          error={material.error}
          recargar={material.recargar}
          que="el material de la clase"
        />
      )}
      <View>{children}</View>
    </Pagina>
  );
}

/** La dirección apunta a una pieza que la clase ya no tiene. */
export function PiezaNoDisponible({ que }: { que: string }) {
  const { asignacionId } = useClase();
  return (
    <EstadoVacio
      titulo={`No encontramos ${que}`}
      descripcion="Puede que se haya eliminado o que el enlace ya no sea válido."
      accion="Ir al temario"
      alAccion={() => router.replace(rutaClase(asignacionId) as Href)}
    />
  );
}

const estilos = StyleSheet.create({
  contenido: { paddingTop: 16, gap: 16 },
  cabecera: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  titulo: { flex: 1, minWidth: 160, lineHeight: 32 },
  crear: { height: 38, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, borderRadius: 7 },
  enVivo: { height: 38, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, borderRadius: 7 },
  lector: { borderRadius: 20, overflow: 'hidden' },
});
