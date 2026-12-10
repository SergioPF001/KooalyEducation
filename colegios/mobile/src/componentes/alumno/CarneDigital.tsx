import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { ShieldAlert } from 'lucide-react-native';
import { CabeceraAlumno } from './CabeceraAlumno';
import { Avatar } from '@/componentes/portal/Avatar';
import { EstadoVacio } from '@/componentes/portal/EstadoVacio';
import { Pagina } from '@/componentes/portal/Pagina';
import { Texto } from '@/componentes/ui/Texto';
import { useCuenta } from '@/datos/comun';
import { matrizCredencial } from '@/datos/alumno/credencial';
import { useSesion } from '@/sesion/ProveedorSesion';
import { FUENTE, useTema } from '@/tema/tema';

export function CarneDigital() {
  const { c, oscuro } = useTema();
  const { actor } = useSesion();
  const cuenta = useCuenta();
  const alumnoId = actor?.alumnoId;
  const qr = useMemo(() => {
    if (!alumnoId) return null;
    try { return matrizCredencial(alumnoId); }
    catch { return null; }
  }, [alumnoId]);

  return (
    <Pagina
      migas={{ actual: 'Carné digital' }}
      cabecera={<CabeceraAlumno titulo="Carné digital" atras />}
      bordeInferior
      fondo={c.surface}
      contenido={s.contenido}
    >
      <View style={s.identidad}>
        <Avatar nombre={cuenta.nombreCompleto} url={cuenta.avatar} tamano={80} />
        <Texto accessibilityRole="header" style={s.nombre}>{cuenta.nombreCompleto}</Texto>
        <Texto tono="variante" style={s.centrado}>Credencial de estudiante</Texto>
      </View>

      {qr ? (
        <View style={s.codigo}>
          <View
            accessible
            accessibilityRole="image"
            accessibilityLabel="Código QR personal de asistencia del alumno"
            style={[s.marcoQr, { borderColor: c.outlineVariant }]}
          >
            <Svg width="100%" height="100%" viewBox={`0 0 ${qr.lado} ${qr.lado}`}>
              <Rect width={qr.lado} height={qr.lado} fill="#FFFFFF" />
              <Path d={qr.trazado} fill="#000000" />
            </Svg>
          </View>
          <Texto tono="variante" style={s.instruccion}>
            Presenta tu QR al personal autorizado para registrar tu entrada o salida.
          </Texto>
        </View>
      ) : (
        <EstadoVacio titulo="No se pudo generar tu carné" descripcion="Vuelve a iniciar sesión. Si el problema continúa, comunícate con la administración de tu colegio." compacto />
      )}

      <View accessibilityRole="alert" style={[s.aviso, {
        backgroundColor: oscuro ? '#30280E' : '#FFF8D9',
        borderColor: oscuro ? '#66541B' : '#F1D57A',
      }]}>
        <ShieldAlert size={23} color={oscuro ? '#F5CF66' : '#815B09'} />
        <View style={{ flex: 1, gap: 6 }}>
          <Texto style={{ fontFamily: FUENTE.seminegrita, color: oscuro ? '#F5CF66' : '#684900' }}>Tu carné es personal e intransferible</Texto>
          <Texto style={{ fontSize: 13, lineHeight: 21, color: oscuro ? '#F2DFA7' : '#684900' }}>
            Compartir tus credenciales de identificación o tu código QR es una infracción grave. No los envíes a otras personas ni permitas que registren asistencia en tu nombre. Su uso indebido está sujeto a las normas de tu institución.
          </Texto>
        </View>
      </View>
    </Pagina>
  );
}

const s = StyleSheet.create({
  contenido: { paddingHorizontal: 24, paddingTop: 20, gap: 24 },
  identidad: { alignItems: 'center', gap: 10 },
  nombre: { fontFamily: FUENTE.negrita, fontSize: 22, lineHeight: 30, textAlign: 'center', marginTop: 6 },
  centrado: { textAlign: 'center', fontSize: 13 },
  codigo: { alignItems: 'center', gap: 18 },
  marcoQr: { width: '100%', maxWidth: 264, aspectRatio: 1, borderWidth: 1, borderRadius: 20, padding: 12, backgroundColor: '#FFFFFF', overflow: 'hidden' },
  instruccion: { textAlign: 'center', fontSize: 13, lineHeight: 21, maxWidth: 310 },
  aviso: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 18, borderRadius: 16, borderWidth: 1 },
});
