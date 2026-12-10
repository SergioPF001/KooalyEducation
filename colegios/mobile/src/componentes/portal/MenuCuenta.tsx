import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, type Href } from 'expo-router';
import {
  LogOut,
  MessageSquareText,
  Notebook,
  Sparkles,
  Star,
  User,
  Wallet,
  type LucideIcon,
} from 'lucide-react-native';
import IconoForo from '@/componentes/iconos/IconoForo';
import IconoTareas from '@/componentes/iconos/IconoTareas';
import { useSesion } from '@/sesion/ProveedorSesion';
import { FUENTE, useTema } from '@/tema/tema';
import { Texto } from '@/componentes/ui/Texto';
import { SelectorTema } from './SelectorTema';

export interface EntradaCuenta {
  href: Href;
  icono: LucideIcon;
  rotulo: string;
}

/** Lo que ofrece el menú de cuenta del alumno; la encuesta solo mientras está abierta. */
export function entradasAlumno(encuestaAbierta: boolean): EntradaCuenta[] {
  return [
    { href: '/alumno/perfil', icono: User, rotulo: 'Mi perfil' },
    { href: '/alumno/notas', icono: Notebook, rotulo: 'Mis notas' },
    { href: '/alumno/foro', icono: IconoForo, rotulo: 'Foro' },
    { href: '/alumno/nexa', icono: Sparkles, rotulo: 'Nexa IA' },
    ...(encuestaAbierta
      ? [{ href: '/alumno/evaluar-docentes' as Href, icono: Star, rotulo: 'Evaluar docentes' }]
      : []),
  ];
}

/**
 * Lo que ofrece el menú de cuenta del docente: lo del rail que no entra en
 * las pestañas. El foro es del aula y los comentarios de tutoría también, así
 * que los dos solo aparecen para quien tutela una.
 */
export function entradasDocente({ tieneForo, esTutor }: { tieneForo: boolean; esTutor: boolean }): EntradaCuenta[] {
  return [
    { href: '/docente/perfil', icono: User, rotulo: 'Mi perfil' },
    { href: '/docente/tareas', icono: IconoTareas, rotulo: 'Actividades' },
    ...(tieneForo ? [{ href: '/docente/foro' as Href, icono: IconoForo, rotulo: 'Foro' }] : []),
    ...(esTutor
      ? [{ href: '/docente/tutoria' as Href, icono: MessageSquareText, rotulo: 'Comentarios de tutoría' }]
      : []),
    { href: '/docente/nexa', icono: Sparkles, rotulo: 'Nexa IA' },
  ];
}

/**
 * Lo que ofrece el menú de cuenta del apoderado (`AccountMenu` de padres):
 * su perfil y sus pagos, y Nexa, que en la web vive al pie del rail.
 */
export function entradasApoderado(): EntradaCuenta[] {
  return [
    { href: '/apoderado/perfil', icono: User, rotulo: 'Mi perfil' },
    { href: '/apoderado/pagos', icono: Wallet, rotulo: 'Mis pagos' },
    { href: '/apoderado/nexa', icono: Sparkles, rotulo: 'Nexa IA' },
  ];
}

/**
 * El menú del avatar (`AccountMenu` de la web): identidad, accesos, tema y
 * «Cerrar sesión». Se abre anclado bajo el avatar, a la derecha de la barra,
 * como en la web. En el teléfono suma el tema —en la web vive en el rail, que
 * aquí no existe— y las secciones que no entran en las pestañas.
 */
export function MenuCuenta({
  visible,
  alCerrar,
  entradas,
  arriba,
}: {
  visible: boolean;
  alCerrar: () => void;
  entradas: EntradaCuenta[];
  /** Dónde termina la barra superior, para colgar el panel debajo. */
  arriba: number;
}) {
  const { c, oscuro } = useTema();
  const { usuario, salir } = useSesion();
  const margenes = useSafeAreaInsets();
  const nombre = usuario ? `${usuario.nombres} ${usuario.apellidos}`.trim() : '';

  const ir = (href: Href) => {
    alCerrar();
    router.push(href);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={alCerrar} statusBarTranslucent>
      <Pressable accessibilityLabel="Cerrar menú" style={StyleSheet.absoluteFill} onPress={alCerrar} />
      <View
        accessibilityRole="menu"
        style={[
          estilos.panel,
          {
            top: arriba + 8,
            right: Math.max(margenes.right, 16),
            backgroundColor: c.surface,
            borderColor: c.outlineVariant,
            boxShadow: oscuro
              ? '0 16px 48px -12px rgba(0,0,0,0.9)'
              : '0 16px 48px -12px rgba(0,0,0,0.35)',
          },
        ]}
      >
        <View style={estilos.identidad}>
          <Texto numberOfLines={1} style={estilos.nombre}>
            {nombre}
          </Texto>
          <Texto numberOfLines={1} tono="variante" style={estilos.email}>
            {usuario?.email ?? ''}
          </Texto>
        </View>

        <Separador />

        <View style={estilos.bloque}>
          {entradas.map((e) => (
            <Fila key={e.rotulo} icono={e.icono} onPress={() => ir(e.href)}>
              {e.rotulo}
            </Fila>
          ))}
        </View>

        <Separador />

        <SelectorTema />

        <Separador />

        <View style={estilos.bloque}>
          <Fila
            icono={LogOut}
            peligro
            onPress={() => {
              alCerrar();
              void salir();
            }}
          >
            Cerrar sesión
          </Fila>
        </View>
      </View>
    </Modal>
  );
}

function Separador() {
  const { c } = useTema();
  return <View style={{ height: StyleSheet.hairlineWidth * 2, backgroundColor: c.outlineVariant }} />;
}

function Fila({
  icono: Icono,
  peligro = false,
  onPress,
  children,
}: {
  icono: LucideIcon;
  peligro?: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  const { c } = useTema();
  const color = peligro ? c.error : c.onSurface;
  return (
    <Pressable
      accessibilityRole="menuitem"
      onPress={onPress}
      style={({ pressed }) => [
        estilos.fila,
        pressed && { backgroundColor: peligro ? c.errorContainer : c.surfaceContainer },
      ]}
    >
      <Icono size={18} strokeWidth={1.75} color={color} />
      <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 14, color }}>{children}</Texto>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  panel: {
    position: 'absolute',
    width: 280,
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
  },
  identidad: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 10 },
  nombre: { fontFamily: FUENTE.negrita, fontSize: 15, lineHeight: 20 },
  email: { fontSize: 13, lineHeight: 16, marginTop: 4 },
  bloque: { padding: 6, gap: 2 },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 40,
    paddingHorizontal: 10,
    borderRadius: 10,
  },
});
