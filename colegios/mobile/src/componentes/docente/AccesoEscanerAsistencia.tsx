import { Pressable } from 'react-native';
import { router } from 'expo-router';
import { ScanLine } from 'lucide-react-native';
import { useSesion } from '@/sesion/ProveedorSesion';
import { useTema } from '@/tema/tema';

export function AccesoEscanerAsistencia() {
  const { actor } = useSesion();
  const { c } = useTema();
  if (!actor?.docenteId || !actor.roles.includes('admin_asistencia')) return null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Escanear asistencia"
      onPress={() => router.push('/docente/escanear-asistencia')}
      style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
    >
      <ScanLine size={24} color={c.onSurface} strokeWidth={1.8} />
    </Pressable>
  );
}
