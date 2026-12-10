import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Eye,
  CircleCheck,
  CircleX,
  Clock3,
  Hourglass,
  ListChecks,
  type LucideIcon,
} from 'lucide-react-native';
import { Texto } from '@/componentes/ui/Texto';
import type { Evaluacion } from '@/datos/alumno/curso';
import { FUENTE, useTema } from '@/tema/tema';
import { IndicadorNota } from './Nota';
import { api } from '@/api/endpoints';
import { useConsulta } from '@/consultas/useConsulta';
import { EstadoCarga } from '@/componentes/portal/EstadoCarga';
import { Hoja } from '@/componentes/portal/Hoja';

/**
 * Portada de la evaluación y puntajes del docente. Consultar los criterios
 * no inicia un intento; solo «Comenzar» abre la pantalla para rendir.
 */
export function LectorEvaluacion({
  evaluacion,
  alComenzar,
  descripcion = [],
}: {
  evaluacion: Evaluacion;
  alComenzar: () => void;
  descripcion?: string[];
}) {
  const { c } = useTema();
  const [rubricas, setRubricas] = useState(false);
  const criterios = useConsulta(
    (senal) => (rubricas ? api.cuestionario(evaluacion.id, senal) : Promise.resolve(null)),
    [evaluacion.id, rubricas],
  );
  const aprobada = evaluacion.estado === 'Aprobada';
  const rendida = evaluacion.estado === 'Rendida';
  const cerrada = evaluacion.estado === 'No habilitada';
  const puedeReintentar =
    evaluacion.disponible && evaluacion.intentosMax > 1 && evaluacion.intentosUsados < evaluacion.intentosMax;

  return (
    <View style={estilos.portada}>
      <Texto accessibilityRole="header" style={{ fontFamily: FUENTE.negrita, fontSize: 26, lineHeight: 36 }}>
        {evaluacion.titulo}
      </Texto>
      <View
        style={{
          alignSelf: 'flex-start',
          backgroundColor: c.surfaceContainer,
          borderRadius: 99,
          paddingHorizontal: 12,
          paddingVertical: 6,
        }}
      >
        <Texto>{evaluacion.estado}</Texto>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <CalendarDays size={18} color={c.onSurfaceVariant} />
        <Texto tono="variante" style={{ flex: 1 }}>
          {evaluacion.detalle}
        </Texto>
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={() => setRubricas(true)}
        style={{ flexDirection: 'row', gap: 8, minHeight: 44, alignItems: 'center', alignSelf: 'flex-start' }}
      >
        <Eye size={18} color={c.primary} />
        <Texto style={{ color: c.primary, fontFamily: FUENTE.seminegrita }}>Ver rúbricas</Texto>
      </Pressable>
      <View style={{ height: 1, backgroundColor: c.outlineVariant }} />
      <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 20, lineHeight: 28 }}>
        {aprobada ? 'Tu evaluación ha sido calificada' : rendida ? 'Ya rendiste esta evaluación' : 'Evaluación'}
      </Texto>
      {descripcion.map((texto, i) => (
        <Texto key={i} style={{ fontSize: 16, lineHeight: 27 }}>
          {texto}
        </Texto>
      ))}
      <Hoja visible={rubricas} alCerrar={() => setRubricas(false)} titulo="Rúbricas de evaluación" alto="80%">
        <EstadoCarga
          cargando={criterios.cargando}
          error={criterios.error}
          recargar={criterios.recargar}
          que="los criterios de evaluación"
        />
        {criterios.datos && (
          <View style={{ gap: 16 }}>
            <Texto>
              La evaluación suma {criterios.datos.puntajeTotal} puntos. Cada pregunta aporta el puntaje indicado por tu
              docente.
            </Texto>
            {criterios.datos.preguntas.map((p, i) => (
              <View
                key={p.id}
                style={{ paddingVertical: 12, gap: 6, borderBottomWidth: 1, borderBottomColor: c.outlineVariant }}
              >
                <Texto style={{ fontFamily: FUENTE.seminegrita }}>
                  Pregunta {i + 1} · {p.puntaje} puntos
                </Texto>
                <Texto>{p.enunciado}</Texto>
              </View>
            ))}
          </View>
        )}
      </Hoja>
      <Texto tono="variante" style={{ fontSize: 16, lineHeight: 27 }}>
        {cerrada
          ? evaluacion.detalle
          : aprobada
            ? `${evaluacion.detalle}. Podés repasarla cuando quieras.`
            : rendida
              ? 'Espera a que tu profesor la califique. Cuando lo haga, vas a ver tu nota acá.'
              : 'Cuando estés listo, comienza la evaluación.'}
      </Texto>
      {aprobada && evaluacion.nota !== null && <IndicadorNota nota={evaluacion.nota} grande />}
      {(!aprobada && !rendida) || puedeReintentar ? (
        <Pressable
          accessibilityRole="button"
          disabled={cerrada}
          onPress={alComenzar}
          style={({ pressed }) => [
            estilos.accion,
            { backgroundColor: pressed ? c.actionActive : c.action, opacity: cerrada ? 0.5 : 1 },
          ]}
        >
          <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 14, color: c.onAction }}>
            {aprobada || rendida ? 'Volver a rendirla' : 'Comenzar ahora'}
          </Texto>
          <ArrowRight size={16} strokeWidth={2} color={c.onAction} />
        </Pressable>
      ) : null}
    </View>
  );
}

/**
 * El cierre de una evaluación (`ResultadoEvaluacion`): recién enviada, «en
 * calificación»; con nota, aprobada o no.
 */
export function ResultadoEvaluacion({
  nota,
  respondidas,
  total,
  duracionSegundos,
  alReintentar,
  alTeoria,
}: {
  nota?: number;
  respondidas?: number;
  total?: number;
  duracionSegundos?: number;
  alReintentar?: () => void;
  alTeoria?: () => void;
}) {
  const { c } = useTema();
  const calificada = typeof nota === 'number';
  const aprobada = calificada && nota >= 11;
  const sello = !calificada
    ? { fondo: c.primaryContainer, Icono: Hourglass, color: c.primary }
    : aprobada
      ? { fondo: c.successContainer, Icono: CircleCheck, color: c.success }
      : { fondo: c.errorContainer, Icono: CircleX, color: c.error };

  return (
    <View style={estilos.resultado}>
      <View style={[estilos.sello, { backgroundColor: sello.fondo }]}>
        <sello.Icono size={28} strokeWidth={1.75} color={sello.color} />
      </View>
      <Texto accessibilityRole="header" style={estilos.tituloResultado}>
        {calificada
          ? aprobada
            ? '¡Ya aprobaste la evaluación!'
            : 'Tu evaluación ya fue calificada'
          : '¡Ya rendiste la evaluación!'}
      </Texto>
      <Texto tono="variante" style={{ textAlign: 'center' }}>
        {calificada
          ? aprobada
            ? 'Tu esfuerzo dio resultado. Ya puedes continuar con la siguiente actividad.'
            : 'Revisa tu resultado y sigue practicando para mejorar en el próximo intento.'
          : 'Espera a que tu profesor te califique. Cuando lo haga, podrás ver tu nota aquí.'}
      </Texto>

      <View style={[estilos.detalle, { borderColor: c.outlineVariant }]}>
        <View style={{ alignItems: 'center' }}>{calificada ? <IndicadorNota nota={nota} grande /> : <Anillo />}</View>
        <View style={[estilos.separador, { backgroundColor: c.outlineVariant }]} />
        <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 16 }}>
          {calificada ? 'Resultados' : 'En calificación'}
        </Texto>
        {calificada ? (
          <Texto tono="variante" style={{ fontSize: 13, lineHeight: 20 }}>
            {aprobada
              ? 'Superaste la nota mínima de 11. Sigue avanzando con el curso.'
              : 'La nota mínima para aprobar es 11. Puedes repasar el contenido antes de intentarlo otra vez.'}
          </Texto>
        ) : (
          <View style={{ gap: 8 }}>
            <DatoIntento Icono={Clock3} rotulo="Tiempo empleado" valor={formatearDuracion(duracionSegundos)} />
            <DatoIntento
              Icono={ListChecks}
              rotulo="Preguntas respondidas"
              valor={typeof respondidas === 'number' && typeof total === 'number' ? `${respondidas} de ${total}` : '—'}
            />
          </View>
        )}
        <View style={estilos.botones}>
          {alReintentar && (
            <Pressable
              accessibilityRole="button"
              onPress={alReintentar}
              style={({ pressed }) => [estilos.accion, { backgroundColor: pressed ? c.actionActive : c.action }]}
            >
              <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 14, color: c.onAction }}>
                Volver a rendirla
              </Texto>
              <ArrowRight size={16} strokeWidth={1.75} color={c.onAction} />
            </Pressable>
          )}
          {alTeoria && (
            <Pressable accessibilityRole="button" onPress={alTeoria} style={estilos.teoria}>
              <BookOpen size={16} strokeWidth={1.75} color={c.onSurfaceVariant} />
              <Texto>Ir a la teoría</Texto>
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

/** Sin calificar: un cuarto de vuelta en azul con el reloj de arena. */
function Anillo() {
  const { c } = useTema();
  const radio = 58;
  const circunferencia = 2 * Math.PI * radio;
  return (
    <View style={{ width: 132, height: 132, alignItems: 'center', justifyContent: 'center' }}>
      <View style={[StyleSheet.absoluteFill, { transform: [{ rotate: '-90deg' }] }]}>
        <Svg width={132} height={132} viewBox="0 0 132 132">
          <Circle cx={66} cy={66} r={radio} fill="none" strokeWidth={9} stroke={c.surfaceContainer} />
          <Circle
            cx={66}
            cy={66}
            r={radio}
            fill="none"
            strokeWidth={9}
            strokeLinecap="round"
            stroke={c.action}
            strokeDasharray={`${circunferencia}`}
            strokeDashoffset={circunferencia * 0.75}
          />
        </Svg>
      </View>
      <Hourglass size={24} strokeWidth={1.75} color={c.primary} />
      <Texto variante="detalle" tono="variante" style={{ marginTop: 4, fontFamily: FUENTE.media }}>
        En revisión
      </Texto>
    </View>
  );
}

function DatoIntento({ Icono, rotulo, valor }: { Icono: LucideIcon; rotulo: string; valor: string }) {
  const { c } = useTema();
  return (
    <View style={[estilos.dato, { backgroundColor: c.surfaceContainerLow }]}>
      <View style={[estilos.iconoDato, { backgroundColor: c.surface }]}>
        <Icono size={17} strokeWidth={1.75} color={c.primary} />
      </View>
      <View>
        <Texto tono="variante" style={{ fontFamily: FUENTE.media, fontSize: 11 }}>
          {rotulo}
        </Texto>
        <Texto style={{ fontFamily: FUENTE.seminegrita }}>{valor}</Texto>
      </View>
    </View>
  );
}

function formatearDuracion(segundos?: number): string {
  if (segundos === undefined) return '—';
  const minutos = Math.floor(segundos / 60);
  const resto = segundos % 60;
  if (minutos === 0) return `${resto} s`;
  return `${minutos} min ${String(resto).padStart(2, '0')} s`;
}

const estilos = StyleSheet.create({
  portada: { gap: 16, paddingVertical: 4 },
  accion: {
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 20,
    borderRadius: 7,
  },
  resultado: { alignItems: 'center', gap: 8, paddingHorizontal: 20, paddingVertical: 32 },
  sello: { width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center' },
  tituloResultado: { paddingTop: 12, textAlign: 'center', fontFamily: FUENTE.normal, fontSize: 28, lineHeight: 36 },
  detalle: { alignSelf: 'stretch', marginTop: 24, borderWidth: 1, borderRadius: 16, padding: 20, gap: 12 },
  separador: { height: 1 },
  dato: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  iconoDato: { width: 36, height: 36, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  botones: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, paddingTop: 4 },
  teoria: { height: 40, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8 },
});
