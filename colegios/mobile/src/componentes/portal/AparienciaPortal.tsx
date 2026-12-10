import { Pressable, View } from 'react-native';
import { Circle, CircleCheck, Moon, Sun } from 'lucide-react-native';
import { CabeceraAlumno } from '@/componentes/alumno/CabeceraAlumno';
import { FilaCuenta, GrupoCuenta } from '@/componentes/alumno/AjustesCuenta';
import { Pagina } from '@/componentes/portal/Pagina';
import { Texto } from '@/componentes/ui/Texto';
import { elegirTema, usePreferenciaTema } from '@/tema/preferencia';
import { FUENTE, useTema } from '@/tema/tema';

const OPCIONES = [
  { valor: 'claro', titulo: 'Claro', fondo: '#ffffff', texto: '#111318', Icono: Sun },
  { valor: 'oscuro', titulo: 'Oscuro', fondo: '#0b0d11', texto: '#ffffff', Icono: Moon },
] as const;
export function AparienciaPortal({ portal }: { portal: 'alumno' | 'docente' | 'apoderado' }) {
  const { c } = useTema();
  const tema = usePreferenciaTema();
  return (
    <Pagina
      migas={{ actual: 'Apariencia' }}
      fondo={c.surface}
      bordeInferior
      cabecera={<CabeceraAlumno inicio={`/${portal}`} titulo="Apariencia" atras />}
      contenido={{ paddingTop: 24, paddingHorizontal: 20, gap: 24 }}
    >
      <Texto tono="variante" style={{ fontSize: 17, lineHeight: 27 }}>
        Elige cómo se ve la app. Tu preferencia se guarda en este dispositivo.
      </Texto>
      <Texto
        style={{
          color: c.onSurfaceVariant,
          fontFamily: FUENTE.seminegrita,
          fontSize: 12,
          letterSpacing: 1.5,
        }}
      >
        VISTA PREVIA
      </Texto>
      <View style={{ flexDirection: 'row', gap: 14 }}>
        {OPCIONES.map(o => (
          <Pressable
            key={o.valor}
            accessibilityRole="radio"
            accessibilityLabel={`Vista previa ${o.titulo}`}
            accessibilityState={{ checked: tema === o.valor }}
            onPress={() => elegirTema(o.valor)}
            style={{
              flex: 1,
              aspectRatio: 0.78,
              borderWidth: 2,
              borderColor: tema === o.valor ? c.primary : c.outlineVariant,
              borderRadius: 18,
              backgroundColor: o.fondo,
              padding: 16,
              justifyContent: 'flex-end',
            }}
          >
            <Texto
              style={{
                color: o.texto,
                fontFamily: tema === o.valor ? FUENTE.negrita : FUENTE.media,
                fontSize: 18,
              }}
            >
              {o.titulo}
            </Texto>
          </Pressable>
        ))}
      </View>
      <GrupoCuenta titulo="Tema">
        {OPCIONES.map((o, i) => (
          <FilaCuenta
            key={o.valor}
            titulo={o.titulo}
            Icono={o.Icono}
            seleccionado={tema === o.valor}
            alPulsar={() => elegirTema(o.valor)}
            ultimo={i === 1}
            final={
              tema === o.valor ? (
                <CircleCheck size={26} color={c.primary} />
              ) : (
                <Circle size={26} color={c.outlineVariant} />
              )
            }
          />
        ))}
      </GrupoCuenta>
    </Pagina>
  );
}
