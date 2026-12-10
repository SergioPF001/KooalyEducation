import { useState } from 'react';
import { ActivityIndicator, LayoutAnimation, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronDown, CircleCheck, Lock } from 'lucide-react-native';
import type { CriterioResena, DocenteParaResenar, PuntajesResena } from '@contrato';
import { api } from '@/api/endpoints';
import { mensajeAmable } from '@/api/errores';
import { Avatar } from '@/componentes/portal/Avatar';
import { EstadoCarga } from '@/componentes/portal/EstadoCarga';
import { Pagina } from '@/componentes/portal/Pagina';
import { Esqueleto } from '@/componentes/ui/Esqueleto';
import { Texto } from '@/componentes/ui/Texto';
import { useConsulta } from '@/consultas/useConsulta';
import { FUENTE, useTema } from '@/tema/tema';

/** Los siete aspectos de la reseña, en el orden del formulario (`CRITERIOS_RESENA`). */
const CRITERIOS: readonly { clave: CriterioResena; pregunta: string }[] = [
  { clave: 'dominio', pregunta: '¿Qué tanto domina los temas del curso?' },
  { clave: 'claridad', pregunta: '¿Explica de forma clara y se le entiende?' },
  { clave: 'metodologia', pregunta: '¿Sus clases son dinámicas y te ayudan a aprender?' },
  { clave: 'trato', pregunta: '¿Te trata con respeto y te escucha?' },
  { clave: 'organizacion', pregunta: '¿Es puntual y organiza bien sus clases y tareas?' },
  { clave: 'evaluacion', pregunta: '¿Evalúa con justicia y te explica cómo mejorar?' },
  { clave: 'general', pregunta: 'En general, ¿cómo calificas a tu docente?' },
];

const ESCALA = Array.from({ length: 10 }, (_, i) => i + 1);

/** La encuesta de fin de año a los docentes (`EvaluarDocentesPage`). Es anónima. */
export default function EvaluarDocentes() {
  const { c } = useTema();
  const estado = useConsulta((senal) => api.estadoEncuesta(senal), [], { temas: ['resenas'] });
  const docentes = useConsulta((senal) => api.docentesParaResenar(senal), [], { temas: ['resenas', 'programacion', 'matricula'] });
  const lista = docentes.datos ?? [];
  const enviadas = lista.filter((d) => d.enviada).length;
  const [abierto, setAbierto] = useState<string | null>(null);
  /* Sin elección, abre el primero que falta: es por donde se empieza. */
  const abiertoId = abierto ?? lista.find((d) => !d.enviada)?.asignacionId ?? null;
  const abierta = estado.datos?.abierta ?? false;

  return (
    <Pagina
      migas={{ actual: 'Evaluar docentes' }}
      atras
      bordeInferior
      alRecargar={() => {
        estado.recargar();
        docentes.recargar();
      }}
    >
      <View style={{ gap: 12 }}>
        <Texto variante="display" accessibilityRole="header" style={{ fontSize: 32, lineHeight: 38 }}>
          Evaluar a mis docentes
        </Texto>
        <Texto tono="variante" style={{ fontSize: 16, lineHeight: 24 }}>
          Cuéntanos cómo fue tu año con cada docente. Califica cada aspecto del 1 al 10 y, si quieres, escribe lo que piensas. Tu reseña es{' '}
          <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 16 }}>anónima</Texto>: el colegio no ve tu nombre y tus docentes no la ven.
        </Texto>
      </View>

      <EstadoCarga cargando={false} error={docentes.error ?? estado.error} recargar={docentes.recargar} que="tus docentes" />

      {estado.datos && !abierta ? (
        <View style={[estilos.cerrada, { backgroundColor: c.surface }]}>
          <Lock size={26} strokeWidth={2} color={c.onSurfaceVariant} />
          <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 15 }}>La encuesta no está abierta</Texto>
          <Texto tono="variante" style={{ textAlign: 'center' }}>
            Se abre al cierre del último periodo del año. Te avisaremos en el menú cuando puedas responderla.
          </Texto>
          <Pressable accessibilityRole="link" onPress={() => router.replace('/alumno')}>
            <Texto style={{ fontFamily: FUENTE.seminegrita, color: c.primary }}>Volver a mis cursos</Texto>
          </Pressable>
        </View>
      ) : docentes.cargando && lista.length === 0 ? (
        <View style={{ gap: 12 }}>
          {[0, 1, 2].map((i) => (
            <Esqueleto key={i} ancho="100%" alto={76} radio={16} />
          ))}
        </View>
      ) : lista.length === 0 ? (
        <View style={[estilos.cerrada, { backgroundColor: c.surface }]}>
          <Texto tono="variante" style={{ textAlign: 'center' }}>
            Todavía no tienes cursos con docente asignado para reseñar.
          </Texto>
        </View>
      ) : (
        <>
          <View style={estilos.avance}>
            <View style={[estilos.barra, { backgroundColor: c.surfaceContainerHigh }]}>
              <View style={{ width: `${(enviadas / lista.length) * 100}%`, height: '100%', borderRadius: 4, backgroundColor: c.primary }} />
            </View>
            <Texto style={{ fontFamily: FUENTE.seminegrita }}>
              {enviadas} de {lista.length} evaluados
            </Texto>
          </View>
          <View style={{ gap: 12 }}>
            {lista.map((d) => (
              <TarjetaDocente
                key={d.asignacionId}
                docente={d}
                abierta={abiertoId === d.asignacionId}
                alAlternar={() => {
                  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                  setAbierto(abiertoId === d.asignacionId ? '' : d.asignacionId);
                }}
                alGuardar={() => {
                  docentes.recargar();
                  estado.recargar();
                  const siguiente = lista.find((x) => !x.enviada && x.asignacionId !== d.asignacionId);
                  setAbierto(siguiente?.asignacionId ?? '');
                }}
              />
            ))}
          </View>
        </>
      )}
    </Pagina>
  );
}

function TarjetaDocente({
  docente,
  abierta,
  alAlternar,
  alGuardar,
}: {
  docente: DocenteParaResenar;
  abierta: boolean;
  alAlternar: () => void;
  alGuardar: () => void;
}) {
  const { c, oscuro, sombra } = useTema();
  return (
    <View style={[estilos.tarjeta, { backgroundColor: oscuro ? c.surfaceContainerLow : c.surface, boxShadow: oscuro ? undefined : sombra.sm }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: abierta }}
        onPress={alAlternar}
        style={({ pressed }) => [estilos.cabecera, pressed && { backgroundColor: c.surfaceContainerLow }]}
      >
        <Avatar nombre={docente.docente} url={docente.avatarUrl} tamano={44} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Texto numberOfLines={1} style={{ fontFamily: FUENTE.seminegrita, fontSize: 15 }}>
            {docente.docente}
          </Texto>
          <Texto numberOfLines={1} tono="variante" style={{ fontSize: 13 }}>
            {docente.curso}
          </Texto>
        </View>
        {docente.enviada ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <CircleCheck size={16} strokeWidth={2} color={c.tertiary} />
            <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 13, color: c.tertiary }}>Enviada</Texto>
          </View>
        ) : (
          <Texto tono="variante" style={{ fontFamily: FUENTE.seminegrita, fontSize: 13 }}>
            Pendiente
          </Texto>
        )}
        <ChevronDown size={18} strokeWidth={2} color={c.onSurfaceVariant} style={{ transform: [{ rotate: abierta ? '180deg' : '0deg' }] }} />
      </Pressable>
      {abierta && <FormularioResena docente={docente} alGuardar={alGuardar} />}
    </View>
  );
}

function FormularioResena({ docente, alGuardar }: { docente: DocenteParaResenar; alGuardar: () => void }) {
  const { c } = useTema();
  const previa = docente.resena;
  const [puntajes, setPuntajes] = useState<Partial<PuntajesResena>>(() =>
    previa ? (Object.fromEntries(CRITERIOS.map((cr) => [cr.clave, previa[cr.clave]])) as Partial<PuntajesResena>) : {},
  );
  const [fortalezas, setFortalezas] = useState(previa?.fortalezas ?? '');
  const [mejoras, setMejoras] = useState(previa?.mejoras ?? '');
  const [comentario, setComentario] = useState(previa?.comentario ?? '');
  const [guardando, setGuardando] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);
  const faltan = CRITERIOS.filter((cr) => !puntajes[cr.clave]).length;

  async function enviar() {
    if (faltan > 0 || guardando) return;
    setGuardando(true);
    setFallo(null);
    try {
      await api.guardarResena({
        asignacionId: docente.asignacionId,
        ...(puntajes as PuntajesResena),
        fortalezas: fortalezas.trim() || undefined,
        mejoras: mejoras.trim() || undefined,
        comentario: comentario.trim() || undefined,
      });
      alGuardar();
    } catch (problema) {
      setFallo(mensajeAmable(problema));
    } finally {
      setGuardando(false);
    }
  }

  const campo = (etiqueta: string, valor: string, alCambiar: (v: string) => void) => (
    <View style={{ gap: 8 }}>
      <Texto variante="etiqueta">{etiqueta}</Texto>
      <TextInput
        value={valor}
        onChangeText={alCambiar}
        multiline
        maxLength={2000}
        style={[estilos.campo, { borderColor: c.outlineVariant, backgroundColor: c.surfaceContainerLow, color: c.onSurface }]}
      />
    </View>
  );

  return (
    <View style={[estilos.formulario, { borderTopColor: c.outlineVariant }]}>
      {CRITERIOS.map((cr) => (
        <View key={cr.clave} accessibilityRole="radiogroup" accessibilityLabel={cr.pregunta} style={{ gap: 8 }}>
          <Texto variante="etiqueta">{cr.pregunta}</Texto>
          <View style={estilos.escala}>
            {ESCALA.map((n) => {
              const elegido = puntajes[cr.clave] === n;
              return (
                <Pressable
                  key={n}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: elegido }}
                  onPress={() => setPuntajes((p) => ({ ...p, [cr.clave]: n }))}
                  style={[
                    estilos.numero,
                    elegido ? { borderColor: c.primary, backgroundColor: c.primary } : { borderColor: c.outlineVariant, backgroundColor: c.surface },
                  ]}
                >
                  <Texto style={{ fontFamily: FUENTE.seminegrita, color: elegido ? c.onPrimary : c.onSurface }}>{n}</Texto>
                </Pressable>
              );
            })}
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Texto tono="variante" style={{ fontSize: 11 }}>
              1 · Muy malo
            </Texto>
            <Texto tono="variante" style={{ fontSize: 11 }}>
              10 · Excelente
            </Texto>
          </View>
        </View>
      ))}

      {campo('¿Qué es lo que más valoras de su enseñanza?', fortalezas, setFortalezas)}
      {campo('¿Qué podría mejorar?', mejoras, setMejoras)}
      {campo('¿Algo más que quieras decir? (opcional)', comentario, setComentario)}

      {fallo && (
        <View style={{ borderRadius: 7, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: c.errorContainer }}>
          <Texto style={{ color: c.error }}>{fallo}</Texto>
        </View>
      )}

      <View style={estilos.pie}>
        {faltan > 0 && (
          <Texto tono="variante" style={{ fontSize: 13 }}>
            {faltan === 1 ? 'Falta calificar 1 aspecto' : `Faltan calificar ${faltan} aspectos`}
          </Texto>
        )}
        <Pressable
          accessibilityRole="button"
          disabled={faltan > 0 || guardando}
          onPress={() => void enviar()}
          style={({ pressed }) => [estilos.enviar, { backgroundColor: pressed ? c.actionActive : c.action, opacity: faltan > 0 || guardando ? 0.4 : 1 }]}
        >
          {guardando && <ActivityIndicator size="small" color={c.onAction} />}
          <Texto style={{ fontFamily: FUENTE.seminegrita, color: c.onAction }}>
            {guardando ? 'Enviando…' : docente.enviada ? 'Guardar cambios' : 'Enviar reseña'}
          </Texto>
        </Pressable>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  cerrada: { alignItems: 'center', gap: 12, borderRadius: 16, paddingHorizontal: 24, paddingVertical: 40 },
  avance: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  barra: { flex: 1, height: 8, borderRadius: 4, overflow: 'hidden' },
  tarjeta: { borderRadius: 16, overflow: 'hidden' },
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 18, paddingVertical: 14 },
  formulario: { borderTopWidth: 1, padding: 18, gap: 22 },
  escala: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  numero: { width: 40, height: 40, borderRadius: 7, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  campo: { minHeight: 84, borderWidth: 1, borderRadius: 7, paddingHorizontal: 12, paddingTop: 8, paddingBottom: 8, fontFamily: FUENTE.normal, fontSize: 14, lineHeight: 22, textAlignVertical: 'top' },
  pie: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: 12 },
  enviar: { height: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 20, borderRadius: 7 },
});
