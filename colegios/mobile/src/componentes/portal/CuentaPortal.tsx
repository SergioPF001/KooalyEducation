import { useMiAulaForo } from '@/datos/docente';
import { useEstadoTutoria } from '@/datos/docente/tutoria';
import { Alert, Linking, View } from 'react-native';
import { router, type Href } from 'expo-router';
import {
  HelpCircle,
  Info,
  Lock,
  LogOut,
  Mail,
  MessageSquare,
  Palette,
  ShieldCheck,
  User,
  Wallet,
  Users,
  MessagesSquare,
} from 'lucide-react-native';
import { ORIGEN_API } from '@/api/config';
import { CabeceraAlumno } from '@/componentes/alumno/CabeceraAlumno';
import { FilaCuenta, GrupoCuenta } from '@/componentes/alumno/AjustesCuenta';
import { Avatar } from '@/componentes/portal/Avatar';
import { Pagina } from '@/componentes/portal/Pagina';
import { Texto } from '@/componentes/ui/Texto';
import { useCuenta } from '@/datos/comun';
import { useSesion } from '@/sesion/ProveedorSesion';
import { FUENTE, useTema } from '@/tema/tema';
import { usePreferenciaTema } from '@/tema/preferencia';

export function CuentaPortal({ portal }: { portal: 'alumno' | 'docente' | 'apoderado' }) {
  const cuenta = useCuenta();
  const { salir } = useSesion();
  const { c } = useTema();
  const tema = usePreferenciaTema();
  const web = process.env.EXPO_PUBLIC_WEB_URL ?? (__DEV__ ? ORIGEN_API.replace(/:\d+$/, ':5177') : ORIGEN_API);
  const abrir = (url: string) =>
    void Linking.openURL(url).catch(() =>
      Alert.alert('No se pudo abrir el enlace', 'Vuelve a intentarlo en unos momentos.')
    );
  return (
    <Pagina
      migas={{ actual: 'Cuenta' }}
      fondo={c.surface}
      cabecera={<CabeceraAlumno inicio={`/${portal}`} titulo="Cuenta" />}
      contenido={{ paddingTop: 24, paddingHorizontal: 20, gap: 26 }}
    >
      <View style={{ alignItems: 'center', gap: 12, paddingBottom: 14 }}>
        <View style={{ borderWidth: 2, borderColor: c.primary, borderRadius: 99, padding: 2 }}>
          <Avatar nombre={cuenta.nombreCompleto} url={cuenta.avatar} tamano={84} />
        </View>
        <Texto style={{ fontFamily: FUENTE.negrita, fontSize: 23, lineHeight: 32, textAlign: 'center' }}>
          {cuenta.nombreCompleto}
        </Texto>
        <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
          <Mail size={17} color={c.onSurfaceVariant} />
          <Texto tono="variante" style={{ flexShrink: 1 }}>
            {cuenta.email}
          </Texto>
        </View>
      </View>
      <GrupoCuenta titulo="Mi cuenta">
        <FilaCuenta titulo="Mi perfil" Icono={User} alPulsar={() => router.push(`/${portal}/perfil` as Href)} />
        <FilaCuenta
          titulo="Seguridad y acceso"
          detalle="Contraseña y sesiones"
          Icono={ShieldCheck}
          alPulsar={() => router.push(`/${portal}/seguridad` as Href)}
          ultimo
        />
      </GrupoCuenta>
      {portal === 'docente' && <HerramientasDocente />}
      {portal === 'apoderado' && (
        <GrupoCuenta titulo="Estudiantes a cargo">
          <FilaCuenta
            titulo="Pensiones y pagos"
            Icono={Wallet}
            alPulsar={() => router.push('/apoderado/pagos')}
            ultimo
          />
        </GrupoCuenta>
      )}
      <GrupoCuenta titulo="Preferencias">
        <FilaCuenta
          titulo="Apariencia"
          detalle={tema === 'claro' ? 'Claro' : 'Oscuro'}
          Icono={Palette}
          alPulsar={() => router.push(`/${portal}/apariencia` as Href)}
          ultimo
        />
      </GrupoCuenta>
      <GrupoCuenta titulo="Soporte">
        <FilaCuenta
          titulo="Atención al cliente"
          detalle="Envíanos un mensaje"
          Icono={MessageSquare}
          marca
          alPulsar={() => abrir('https://wa.me/51955248473?text=Hola%2C%20necesito%20ayuda%20con%20Kooaly.')}
        />
        <FilaCuenta
          titulo="Centro de ayuda"
          detalle="Pregunta a Nexa IA"
          Icono={HelpCircle}
          alPulsar={() => router.push(`/${portal}/nexa` as Href)}
          ultimo
        />
      </GrupoCuenta>
      <GrupoCuenta titulo="Información legal">
        <FilaCuenta
          titulo="Términos y condiciones"
          Icono={Info}
          alPulsar={() => abrir(`${web}/terminos-y-condiciones`)}
        />
        <FilaCuenta titulo="Privacidad" Icono={Lock} alPulsar={() => abrir(`${web}/politica-de-privacidad`)} ultimo />
      </GrupoCuenta>
      <GrupoCuenta titulo="Sesión">
        <FilaCuenta
          titulo="Cerrar sesión"
          Icono={LogOut}
          peligro
          alPulsar={() => void salir().catch(() => Alert.alert('No se pudo cerrar la sesión', 'Vuelve a intentarlo.'))}
          ultimo
        />
      </GrupoCuenta>
    </Pagina>
  );
}

function HerramientasDocente() {
  const { aulas } = useMiAulaForo();
  const { estado } = useEstadoTutoria();
  /* El escáner de asistencia no se repite aquí: vive solo en «Mi horario». */
  const opciones = [
    ...(estado?.tutor ? [{ titulo: 'Mi tutoría', Icono: Users, ruta: '/docente/tutoria' as const }] : []),
    ...(aulas.length ? [{ titulo: 'Foro del aula', Icono: MessagesSquare, ruta: '/docente/foro' as const }] : []),
  ];
  return opciones.length ? (
    <GrupoCuenta titulo="Mis herramientas">
      {opciones.map((o, i) => (
        <FilaCuenta
          key={o.ruta}
          titulo={o.titulo}
          Icono={o.Icono}
          alPulsar={() => router.push(o.ruta)}
          ultimo={i === opciones.length - 1}
        />
      ))}
    </GrupoCuenta>
  ) : null;
}
