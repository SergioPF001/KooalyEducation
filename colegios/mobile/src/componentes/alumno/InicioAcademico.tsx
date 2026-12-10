import { useEffect, useRef } from 'react';
import { Pressable, View } from 'react-native';
import { Mail } from 'lucide-react-native';
import { OrbeNexa } from '@/componentes/nexa/OrbeNexa';
import { router, useLocalSearchParams } from 'expo-router';
import type { KeyboardAwareScrollViewRef } from 'react-native-keyboard-controller';
import { CabeceraAlumno, SegmentosAcademicos } from './CabeceraAlumno';
import { CursosAlumno } from './CursosAlumno';
import { NotasAlumno } from './NotasAlumno';
import { TareasAlumno } from './TareasAlumno';
import { ContextoRefrescoAcademico } from './RefrescoAcademico';
import { Pagina } from '@/componentes/portal/Pagina';
import { Texto } from '@/componentes/ui/Texto';
import { useActividades } from '@/datos/alumno';
import { FUENTE, useTema } from '@/tema/tema';

/** Tres vistas de Inicio: cambiar la selección no abre ni apila otra pantalla. */
export function InicioAcademico() {
  const { seccion } = useLocalSearchParams<{ seccion?: string }>();
  const activa = seccion === 'tareas' ? 'Tareas' : seccion === 'notas' ? 'Notas' : 'Cursos';
  const titulo = activa === 'Cursos' ? 'Mis cursos' : activa === 'Tareas' ? 'Mis tareas' : 'Mis notas';
  const { c } = useTema();
  const recargar = useRef<() => void>(() => {});
  const desplazamiento = useRef<KeyboardAwareScrollViewRef>(null);
  useEffect(() => {
    desplazamiento.current?.scrollTo({ y: 0, animated: false });
  }, [activa]);

  return (
    <ContextoRefrescoAcademico value={recargar}>
      <Pagina
        migas={{ actual: titulo }}
        cabecera={<CabeceraAlumno titulo={titulo} derecha={<AccesosCursos />} />}
        fondo={activa === 'Notas' ? c.background : c.surface}
        alRecargar={() => recargar.current()}
        refDesplazable={desplazamiento}
        contenido={{ paddingTop: 0, paddingHorizontal: 20, gap: 0 }}
      >
        <SegmentosAcademicos
          activo={activa}
          alElegir={(elegida) => router.setParams({ seccion: elegida.toLowerCase() })}
        />
        {activa === 'Cursos' ? <CursosAlumno /> : activa === 'Tareas' ? <TareasAlumno /> : <NotasAlumno />}
      </Pagina>
    </ContextoRefrescoAcademico>
  );
}

export function AccesosCursos() {
  const { c } = useTema();
  const pendientes = usePendientesSemanales();
  return (
    <View style={{ flexDirection: 'row', gap: 0 }}>
      {([
        { titulo: 'Actividades semanales', ruta: '/alumno/actividades-semanales', Icono: Mail, aviso: pendientes },
      ] as const).map(({ titulo, ruta, Icono, aviso }) => (
        <Pressable
          key={ruta}
          accessibilityRole="button"
          accessibilityLabel={aviso > 0 ? `${titulo}, ${aviso} ${aviso === 1 ? 'pendiente' : 'pendientes'}` : titulo}
          onPress={() => router.push(ruta)}
          style={({ pressed }) => ({
            width: 44, height: 44,
            alignItems: 'center', justifyContent: 'center',
            opacity: pressed ? 0.55 : 1,
          })}
        >
          <View>
            <Icono size={23} strokeWidth={1.75} color={c.onSurface} />
            {aviso > 0 && (
              <View
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                style={{
                  position: 'absolute', top: -7, right: -9,
                  minWidth: 20, height: 20, paddingHorizontal: 4,
                  borderRadius: 10, borderWidth: 2, borderColor: c.surface,
                  backgroundColor: c.primary,
                  alignItems: 'center', justifyContent: 'center',
                }}
              >
                <Texto allowFontScaling={false} style={{ fontFamily: FUENTE.negrita, fontSize: 11, lineHeight: 14, color: c.onPrimary }}>
                  {aviso > 9 ? '9+' : aviso}
                </Texto>
              </View>
            )}
          </View>
        </Pressable>
      ))}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Nexa IA"
        onPress={() => router.push('/alumno/nexa')}
        style={({ pressed }) => ({
          width: 44, height: 44,
          alignItems: 'center', justifyContent: 'center',
          opacity: pressed ? 0.55 : 1,
        })}
      >
        <OrbeNexa tamano={28} />
      </Pressable>
    </View>
  );
}

/**
 * Lo que el panel de actividades semanales marca «Pendiente»: abierto y sin
 * entregar. Lo programado todavía no se puede hacer y lo que cerró sin
 * entregarse ya no; ninguno de los dos se cuenta en la carta.
 */
function usePendientesSemanales() {
  const { actividades } = useActividades();
  return actividades.filter((a) => a.estado === 'Pendiente' || a.estado === 'Por vencer').length;
}
