import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { ArrowRight } from 'lucide-react-native';
import { Texto } from '@/componentes/ui/Texto';
import { useEstadoTutoria } from '@/datos/docente/tutoria';
import { FUENTE, useTema } from '@/tema/tema';

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/**
 * El aviso de comentarios de tutoría, arriba de Calificaciones
 * (`AvisoTutoria`): solo si el docente es tutor y faltan siete días o menos
 * para el cierre del periodo. Tiene la forma de las tarjetas de actividad,
 * porque es eso: una tarea con fecha de cierre.
 */
export function AvisoTutoria() {
  const { c, oscuro, sombra } = useTema();
  const { estado } = useEstadoTutoria();
  if (!estado?.tutor || !estado.ventana) return null;

  const { ventana, aulas } = estado;
  const [, mes = 1, dia = 1] = ventana.terminaEn.split('-').map(Number);
  const alumnos = aulas.reduce((s, a) => s + a.alumnos, 0);
  const escritos = aulas.reduce((s, a) => s + a.escritos, 0);
  const avance = alumnos ? Math.round((escritos / alumnos) * 100) : 0;
  const completo = alumnos > 0 && escritos >= alumnos;
  const faltan =
    ventana.diasRestantes === 0 ? 'Cierra hoy' : ventana.diasRestantes === 1 ? 'Falta 1 día' : `Faltan ${ventana.diasRestantes} días`;
  const tono = completo
    ? { fondo: c.successContainer, texto: c.onSuccessContainer }
    : { fondo: c.warningContainer, texto: c.onWarningContainer };

  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => router.push('/docente/tutoria')}
      style={({ pressed }) => [
        estilos.tarjeta,
        {
          backgroundColor: pressed ? c.surfaceContainerLow : oscuro ? c.surfaceContainerLowest : c.surface,
          boxShadow: oscuro ? undefined : sombra.sm,
        },
      ]}
    >
      <View style={estilos.arriba}>
        <View style={[estilos.fecha, { backgroundColor: c.warningContainer }]}>
          <Texto style={{ fontFamily: FUENTE.negrita, fontSize: 18, lineHeight: 20, color: c.onWarningContainer }}>{dia}</Texto>
          <Texto style={{ fontFamily: FUENTE.negrita, fontSize: 9, lineHeight: 12, letterSpacing: 0.4, color: c.onWarningContainer }}>
            {(MESES[mes - 1] ?? '').toUpperCase()}
          </Texto>
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
          <View style={estilos.titulo}>
            <Texto style={{ flexShrink: 1, fontFamily: FUENTE.negrita, fontSize: 15, lineHeight: 20 }}>
              Comentarios de tutoría · {ventana.nombre}
            </Texto>
            <View style={[estilos.etiqueta, { backgroundColor: tono.fondo }]}>
              <Texto style={{ fontFamily: FUENTE.negrita, fontSize: 10, lineHeight: 16, color: tono.texto }}>
                {completo ? 'Completo' : faltan}
              </Texto>
            </View>
          </View>
          <Texto tono="variante" style={{ fontFamily: FUENTE.media, fontSize: 13, lineHeight: 20 }}>
            Escribí la retroalimentación de cada alumno de {aulas.map((a) => a.nombre).join(' y ')} para su libreta del {ventana.nombre}.
          </Texto>
        </View>
      </View>

      <View style={estilos.abajo}>
        <View style={{ flex: 1, gap: 6 }}>
          <Texto tono="variante" style={{ fontFamily: FUENTE.seminegrita, fontSize: 11 }}>
            {escritos} de {alumnos} escritos
          </Texto>
          <View style={[estilos.barra, { backgroundColor: c.surfaceContainer }]}>
            <View style={[estilos.relleno, { width: `${avance}%`, backgroundColor: completo ? c.success : c.primary }]} />
          </View>
        </View>
        <View style={[estilos.accion, { backgroundColor: c.action }]}>
          <Texto style={{ fontFamily: FUENTE.seminegrita, color: c.onAction }}>{completo ? 'Revisar' : 'Escribir comentarios'}</Texto>
          <ArrowRight size={16} strokeWidth={2} color={c.onAction} />
        </View>
      </View>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  tarjeta: { borderRadius: 16, padding: 16, gap: 16 },
  arriba: { flexDirection: 'row', gap: 14 },
  fecha: { width: 48, height: 48, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  titulo: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  etiqueta: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2 },
  abajo: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  barra: { height: 6, borderRadius: 3, overflow: 'hidden' },
  relleno: { height: '100%', borderRadius: 3 },
  accion: { height: 38, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, borderRadius: 7 },
});
