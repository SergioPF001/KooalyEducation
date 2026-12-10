import { useEffect, useRef } from 'react';
import { Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Mail } from 'lucide-react-native';
import type { KeyboardAwareScrollViewRef } from 'react-native-keyboard-controller';
import { CabeceraPortal, SegmentosPortal } from './CabeceraPortal';
import { Pagina } from './Pagina';
import { ContextoIntegrado } from './contextoDiseno';
import { ContextoRefrescoAcademico } from '@/componentes/alumno/RefrescoAcademico';
import { CursosDocente } from '@/componentes/docente/CursosDocente';
import { ActividadesDocente } from '@/componentes/docente/ActividadesDocente';
import { CalificacionesDocente } from '@/componentes/docente/CalificacionesDocente';
import { CursosApoderado } from '@/componentes/apoderado/CursosApoderado';
import { NotasApoderado } from '@/componentes/apoderado/NotasApoderado';
import { PagosApoderado } from '@/componentes/apoderado/PagosApoderado';
import { SelectorHijo } from '@/componentes/apoderado/SelectorHijo';
import { OrbeNexa } from '@/componentes/nexa/OrbeNexa';
import { useTema } from '@/tema/tema';

const DOCENTE = ['Cursos', 'Actividades', 'Notas'] as const;
const APODERADO = ['Cursos', 'Notas', 'Pagos'] as const;

export function InicioPortal({ portal }: { portal: 'docente' | 'apoderado' }) {
  const { seccion } = useLocalSearchParams<{ seccion?: string }>();
  const opciones = portal === 'docente' ? DOCENTE : APODERADO;
  const activa = opciones.find(s => s.toLowerCase() === seccion) ?? 'Cursos';
  const titulo =
    activa === 'Cursos'
      ? portal === 'docente'
        ? 'Mis clases'
        : 'Cursos'
      : activa === 'Actividades'
        ? 'Mis actividades'
        : activa === 'Notas'
          ? portal === 'docente'
            ? 'Mis notas'
            : 'Notas'
          : 'Pagos';
  const { c } = useTema();
  const recargarRef = useRef<() => void>(() => {});
  const desplazamiento = useRef<KeyboardAwareScrollViewRef>(null);
  useEffect(() => {
    desplazamiento.current?.scrollTo({ y: 0, animated: false });
  }, [activa]);
  const acceso = (
    <View style={{ flexDirection: 'row' }}>
      {/* El escáner de asistencia vive solo en «Mi horario». */}
      {portal === 'docente' && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Actividades semanales"
          onPress={() => router.push('/docente/actividades-semanales')}
          style={boton}
        >
          <Mail size={23} color={c.onSurface} strokeWidth={1.75} />
        </Pressable>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Nexa IA"
        onPress={() => router.push(`/${portal}/nexa`)}
        style={boton}
      >
        <OrbeNexa tamano={28} />
      </Pressable>
    </View>
  );
  return (
    <ContextoRefrescoAcademico value={recargarRef}>
      <ContextoIntegrado value>
        <Pagina
          migas={{ actual: titulo }}
          fondo={activa === 'Notas' ? c.background : c.surface}
          cabecera={
            <CabeceraPortal inicio={`/${portal}`} titulo={titulo} derecha={acceso}>
              {portal === 'apoderado' && (
                <View style={{ paddingHorizontal: 20, paddingBottom: 12 }}>
                  <SelectorHijo extendido />
                </View>
              )}
            </CabeceraPortal>
          }
          alRecargar={() => recargarRef.current()}
          refDesplazable={desplazamiento}
          contenido={{ paddingHorizontal: 20, paddingTop: 0, gap: 0 }}
        >
          <SegmentosPortal
            opciones={opciones}
            activo={activa}
            alElegir={s => router.setParams({ seccion: s.toLowerCase() })}
          />
          {portal === 'docente' ? (
            activa === 'Cursos' ? (
              <CursosDocente />
            ) : activa === 'Actividades' ? (
              <ActividadesDocente />
            ) : (
              <CalificacionesDocente />
            )
          ) : activa === 'Cursos' ? (
            <CursosApoderado />
          ) : activa === 'Notas' ? (
            <NotasApoderado />
          ) : (
            <PagosApoderado />
          )}
        </Pagina>
      </ContextoIntegrado>
    </ContextoRefrescoAcademico>
  );
}
const boton = { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' } as const;
