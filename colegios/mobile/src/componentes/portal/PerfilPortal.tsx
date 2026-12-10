import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Mail, Pencil } from 'lucide-react-native';
import { CabeceraAlumno } from '@/componentes/alumno/CabeceraAlumno';
import { Pagina } from '@/componentes/portal/Pagina';
import { AvatarPerfil } from '@/componentes/portal/perfil/AvatarPerfil';
import { PerfilGeneral } from '@/componentes/portal/perfil/PerfilGeneral';
import { Texto } from '@/componentes/ui/Texto';
import { useCuenta } from '@/datos/comun';
import { FUENTE, useTema } from '@/tema/tema';

export function PerfilPortal({ portal }: { portal: 'alumno' | 'docente' | 'apoderado' }) {
  const cuenta = useCuenta();
  const { c } = useTema();
  const [editando, setEditando] = useState(false);
  return (
    <Pagina
      migas={{ actual: 'Mi perfil' }}
      bordeInferior
      fondo={c.surface}
      cabecera={
        <CabeceraAlumno
          inicio={`/${portal}`}
          titulo="Mi perfil"
          atras
          derecha={
            <Pressable
              accessibilityRole="button"
              onPress={() => setEditando(v => !v)}
              style={{
                minHeight: 44,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                paddingHorizontal: 8,
              }}
            >
              {!editando && <Pencil size={17} color={c.primary} />}
              <Texto style={{ color: c.primary, fontFamily: FUENTE.seminegrita }}>
                {editando ? 'Cancelar' : 'Editar'}
              </Texto>
            </Pressable>
          }
        />
      }
      contenido={{ paddingHorizontal: 20, paddingTop: 24, gap: 28 }}
    >
      <View style={{ alignItems: 'center', gap: 12, paddingBottom: 8 }}>
        <AvatarPerfil nombre={cuenta.nombreCompleto} avatarUrl={cuenta.avatar} editable={editando} bordeMarca />
        <Texto style={{ fontFamily: FUENTE.negrita, fontSize: 24, lineHeight: 32, textAlign: 'center' }}>
          {cuenta.nombreCompleto}
        </Texto>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Mail size={17} color={c.onSurfaceVariant} />
          <Texto tono="variante" style={{ flexShrink: 1 }}>
            {cuenta.email}
          </Texto>
        </View>
      </View>
      <PerfilGeneral papel={portal} editable={editando} alGuardar={() => setEditando(false)} />
    </Pagina>
  );
}
