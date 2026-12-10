import type { ReactNode } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { Texto } from '@/componentes/ui/Texto';
import { FUENTE, useTema } from '@/tema/tema';
import { AvatarPerfil } from './AvatarPerfil';

/**
 * La cabecera de «Mi perfil» (`PerfilPage`), igual en los dos portales:
 * portada, retrato, nombre, las pastillas de datos y las dos pestañas. Lo que
 * cambia de un portal a otro son las pastillas —el aula del alumno, el cargo
 * del docente— y lo que va debajo.
 */
export function CabeceraPerfil<T extends string>({
  nombre,
  avatar,
  metas,
  pestanas,
  pestana,
  alElegir,
}: {
  nombre: string;
  avatar: string | null;
  metas: ReactNode;
  pestanas: readonly T[];
  pestana: T;
  alElegir: (pestana: T) => void;
}) {
  const { c } = useTema();
  return (
    <>
      <View style={[estilos.portada, { backgroundColor: c.surfaceContainer }]}>
        <Image source={require('../../../../assets/portal/perfil-fondo.png')} style={estilos.imagenPortada} resizeMode="cover" />
      </View>

      <View style={estilos.cabecera}>
        <AvatarPerfil avatarUrl={avatar} nombre={nombre} />
        <Texto style={estilos.nombre}>{nombre}</Texto>
        <View style={estilos.metas}>{metas}</View>
      </View>

      <View style={[estilos.pestanas, { borderBottomColor: c.outlineVariant }]}>
        {pestanas.map((p) => {
          const activa = p === pestana;
          return (
            <Pressable
              key={p}
              accessibilityRole="tab"
              accessibilityState={{ selected: activa }}
              onPress={() => alElegir(p)}
              style={[estilos.pestana, { borderBottomColor: activa ? c.primary : 'transparent' }]}
            >
              <Texto
                style={{
                  fontFamily: activa ? FUENTE.seminegrita : FUENTE.media,
                  fontSize: 14,
                  color: activa ? c.primary : c.onSurfaceVariant,
                }}
              >
                {p}
              </Texto>
            </Pressable>
          );
        })}
      </View>
    </>
  );
}

/** Una pastilla de dato bajo el nombre: el correo, el aula, el cargo. */
export function MetaPerfil({ icono: Icono, children }: { icono: LucideIcon; children: ReactNode }) {
  const { c } = useTema();
  return (
    <View style={[estilos.meta, { borderColor: c.outlineVariant, backgroundColor: c.surfaceContainer }]}>
      <Icono size={14} strokeWidth={1.75} color={c.onSurfaceVariant} />
      {typeof children === 'string' ? (
        <Texto numberOfLines={1} tono="variante" style={{ flexShrink: 1 }}>
          {children}
        </Texto>
      ) : (
        children
      )}
    </View>
  );
}

/* La portada mide 2171×724 con franjas negras arriba y abajo: su parte útil
   ronda 3,75:1. Con un marco algo más apaisado, `cover` la muestra entera de
   ancho —el logo y el lema— y solo recorta las franjas. A la altura fija de la
   web (208) en un teléfono se veía ampliada y sin sus extremos. */
const PROPORCION_PORTADA = 3.9;

const estilos = StyleSheet.create({
  portada: { width: '100%', aspectRatio: PROPORCION_PORTADA, borderRadius: 16, overflow: 'hidden' },
  /* Ancho y alto explícitos: una imagen local sin ellos toma su tamaño propio
     (2171×724) y el marco mostraba solo su esquina, como ampliada. */
  imagenPortada: { width: '100%', height: '100%' },
  /* El retrato asoma sobre la portada sin tapar el lema, que va a media altura. */
  cabecera: { marginTop: -40, alignItems: 'center' },
  nombre: { marginTop: 16, textAlign: 'center', fontFamily: FUENTE.negrita, fontSize: 30, lineHeight: 36 },
  metas: { marginTop: 12, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  meta: {
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  pestanas: { marginTop: 24, flexDirection: 'row', gap: 32, borderBottomWidth: 1 },
  pestana: { paddingBottom: 10, borderBottomWidth: 2, marginBottom: -1 },
});
