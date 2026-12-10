import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { usePreventRemove } from 'expo-router';
import { AlertCircle, Check, Lock } from 'lucide-react-native';
import type { ComentarioDeAlumno } from '@contrato';
import { api } from '@/api/endpoints';
import { Avatar } from '@/componentes/portal/Avatar';
import { Buscador } from '@/componentes/portal/Buscador';
import { EstadoCarga } from '@/componentes/portal/EstadoCarga';
import { Encabezado, Pagina } from '@/componentes/portal/Pagina';
import { Esqueleto, ZonaEsqueleto } from '@/componentes/ui/Esqueleto';
import { Texto } from '@/componentes/ui/Texto';
import { useAutoguardado, useComentariosTutoria, type EstadoGuardado } from '@/datos/docente/tutoria';
import { FUENTE, useTema } from '@/tema/tema';

/** Lo que admite la celda de la libreta: dos renglones generosos. */
const MAXIMO = 400;

const fechaLarga = (texto: string) =>
  new Date(`${texto}T12:00:00`).toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' });

/**
 * Comentarios de tutoría (`ComentariosTutoriaPage`): uno por alumno, para su
 * libreta. Cada comentario se guarda solo —un momento después de dejar de
 * escribir, o al salir del campo—, así el tutor no tiene un botón que
 * recordar. Lo escrito cuenta en el avance en el acto.
 */
export default function ComentariosTutoria() {
  const { comentarios, cargando, error, recargar } = useComentariosTutoria();
  const [busqueda, setBusqueda] = useState('');

  /* Qué alumnos ya tienen algo escrito —lo local— y cuáles tienen cambios
     que todavía no llegaron al servidor. */
  const [escritos, setEscritos] = useState<Record<string, boolean>>({});
  const [pendientes, setPendientes] = useState<Record<string, boolean>>({});
  const informar = useCallback((alumnoId: string, escrito: boolean, pendiente: boolean) => {
    setEscritos((e) => (e[alumnoId] === escrito ? e : { ...e, [alumnoId]: escrito }));
    setPendientes((p) => (p[alumnoId] === pendiente ? p : { ...p, [alumnoId]: pendiente }));
  }, []);

  /* Salir con algo sin guardar pregunta, como el navegador en la web. Al
     confirmar se apaga el bloqueo antes de repetir la salida; si no, el
     mismo bloqueo la vuelve a frenar. */
  const hayPendientes = Object.values(pendientes).some(Boolean);
  const [saliendo, setSaliendo] = useState(false);
  usePreventRemove(hayPendientes && !saliendo, ({ repeat }) => {
    Alert.alert('Hay comentarios sin guardar', 'Si salís ahora, el último cambio puede perderse.', [
      { text: 'Quedarme', style: 'cancel' },
      {
        text: 'Salir',
        style: 'destructive',
        onPress: () => {
          setSaliendo(true);
          repeat();
        },
      },
    ]);
  });

  const alumnos = useMemo(() => comentarios?.aulas.flatMap((a) => a.alumnos) ?? [], [comentarios]);
  const total = alumnos.length;
  const hechos = alumnos.filter((a) => escritos[a.alumnoId] ?? a.comentario.trim() !== '').length;
  const texto = busqueda.trim().toLowerCase();
  const coincide = (a: ComentarioDeAlumno) => !texto || `${a.nombres} ${a.apellidos} ${a.codigo}`.toLowerCase().includes(texto);

  return (
    <Pagina migas={{ grupos: ['Calificaciones'], actual: 'Comentarios de tutoría' }} atras bordeInferior alRecargar={recargar}>
      <Encabezado
        titulo="Comentarios de tutoría"
        bajada={
          comentarios
            ? `La retroalimentación de cada alumno para su libreta del ${comentarios.periodo.nombre}. ${
                comentarios.abierta
                  ? `Se puede escribir hasta el ${fechaLarga(comentarios.periodo.terminaEn)}; cada comentario se guarda solo.`
                  : 'El plazo para escribirlos ya cerró.'
              }`
            : 'La retroalimentación de cada alumno para su libreta.'
        }
      />

      <EstadoCarga cargando={false} error={error} recargar={recargar} que="los comentarios" />

      {cargando && !comentarios ? (
        <ListaEsqueleto />
      ) : comentarios ? (
        <>
          <Avance hechos={hechos} total={total} />
          {total > 6 && <Buscador valor={busqueda} alCambiar={setBusqueda} placeholder="Buscar alumno" />}
          {!comentarios.abierta && <SoloLecturaAviso />}

          {comentarios.aulas.map((aula) => (
            <View key={aula.id} style={estilos.aula}>
              {comentarios.aulas.length > 1 && (
                <Texto accessibilityRole="header" style={{ fontFamily: FUENTE.negrita, fontSize: 15 }}>
                  {aula.nombre}
                </Texto>
              )}
              {aula.alumnos.length === 0 ? (
                <Texto tono="variante" style={{ fontFamily: FUENTE.media, fontSize: 13 }}>
                  {aula.nombre} todavía no tiene alumnos matriculados.
                </Texto>
              ) : (
                aula.alumnos
                  .filter(coincide)
                  .map((alumno) => (
                    <TarjetaComentario
                      key={alumno.alumnoId}
                      alumno={alumno}
                      periodoId={comentarios.periodo.id}
                      editable={comentarios.abierta}
                      alInformar={informar}
                    />
                  ))
              )}
            </View>
          ))}
        </>
      ) : null}
    </Pagina>
  );
}

function Avance({ hechos, total }: { hechos: number; total: number }) {
  const { c } = useTema();
  const completo = total > 0 && hechos >= total;
  return (
    <View style={estilos.avance}>
      <View style={[estilos.barra, { backgroundColor: c.surfaceContainer }]}>
        <View style={[estilos.relleno, { width: `${total ? (hechos / total) * 100 : 0}%`, backgroundColor: completo ? c.success : c.primary }]} />
      </View>
      <Texto tono="variante" style={{ fontFamily: FUENTE.seminegrita, fontSize: 13 }}>
        {hechos} de {total} escritos
      </Texto>
    </View>
  );
}

function SoloLecturaAviso() {
  const { c } = useTema();
  return (
    <View style={[estilos.soloLectura, { backgroundColor: c.surfaceContainerLow }]}>
      <Lock size={15} strokeWidth={2.25} color={c.onSurfaceVariant} />
      <Texto tono="variante" style={{ flex: 1, fontFamily: FUENTE.media, fontSize: 13, lineHeight: 20 }}>
        Solo lectura: los comentarios se escriben en los siete días previos al cierre del periodo.
      </Texto>
    </View>
  );
}

/** Sin tarjeta: el campo ya marca dónde va cada alumno. */
function TarjetaComentario({
  alumno,
  periodoId,
  editable,
  alInformar,
}: {
  alumno: ComentarioDeAlumno;
  periodoId: string;
  editable: boolean;
  alInformar: (alumnoId: string, escrito: boolean, pendiente: boolean) => void;
}) {
  const { c, oscuro } = useTema();
  const [foco, setFoco] = useState(false);
  const guardar = useCallback(
    (comentario: string) => api.guardarComentarioTutoria({ alumnoId: alumno.alumnoId, periodoId, comentario }),
    [alumno.alumnoId, periodoId],
  );
  const { texto, estado, cambiar, guardarYa, pendiente } = useAutoguardado(guardar, alumno.comentario);

  useEffect(() => {
    alInformar(alumno.alumnoId, texto.trim() !== '', pendiente);
  }, [alInformar, alumno.alumnoId, texto, pendiente]);

  return (
    <View style={estilos.tarjeta}>
      <Avatar nombre={`${alumno.nombres} ${alumno.apellidos}`} url={alumno.avatarUrl} tamano={36} />
      <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
        <View style={estilos.cabeceraTarjeta}>
          <Texto numberOfLines={2} style={{ flexShrink: 1, fontFamily: FUENTE.seminegrita }}>
            {alumno.apellidos}, {alumno.nombres}{' '}
            <Texto tono="variante" style={{ fontFamily: FUENTE.media, fontSize: 11 }}>
              {alumno.codigo}
            </Texto>
          </Texto>
          <Estado estado={estado} alReintentar={guardarYa} />
        </View>

        {editable ? (
          <>
            <TextInput
              value={texto}
              onChangeText={cambiar}
              onFocus={() => setFoco(true)}
              onBlur={() => {
                setFoco(false);
                guardarYa();
              }}
              multiline
              maxLength={MAXIMO}
              placeholder={`Cómo le fue a ${alumno.nombres} este periodo: logros, actitud y qué reforzar.`}
              placeholderTextColor={c.onSurfaceVariant}
              accessibilityLabel={`Comentario para ${alumno.nombres} ${alumno.apellidos}`}
              style={[
                estilos.campo,
                {
                  color: c.onSurface,
                  borderColor: foco ? c.primary : c.outlineVariant,
                  backgroundColor: oscuro ? c.surfaceContainerLowest : c.surface,
                },
              ]}
            />
            <Texto
              style={{
                alignSelf: 'flex-end',
                fontFamily: FUENTE.media,
                fontSize: 11,
                color: texto.length > MAXIMO - 40 ? c.warning : c.onSurfaceVariant,
              }}
            >
              {texto.length}/{MAXIMO}
            </Texto>
          </>
        ) : (
          <Texto style={{ fontSize: 13, lineHeight: 20, color: texto ? c.onSurface : c.onSurfaceVariant }}>{texto || 'Sin comentario.'}</Texto>
        )}
      </View>
    </View>
  );
}

/** Cómo va el guardado de un comentario, sin robar la vista. */
function Estado({ estado, alReintentar }: { estado: EstadoGuardado; alReintentar: () => void }) {
  const { c } = useTema();
  const texto = (color: string, contenido: string) => (
    <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 11, color }}>{contenido}</Texto>
  );
  switch (estado.tipo) {
    case 'quieto':
      return null;
    case 'pendiente':
      return texto(c.onSurfaceVariant, 'Sin guardar');
    case 'guardando':
      return (
        <View style={estilos.estado}>
          <ActivityIndicator size="small" color={c.onSurfaceVariant} />
          {texto(c.onSurfaceVariant, 'Guardando…')}
        </View>
      );
    case 'guardado':
      return (
        <View style={estilos.estado}>
          <Check size={13} strokeWidth={2.5} color={c.success} />
          {texto(c.success, `Guardado · ${new Date(estado.en).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })}`)}
        </View>
      );
    case 'error':
      return (
        <View style={estilos.estado}>
          <AlertCircle size={13} strokeWidth={2.25} color={c.error} />
          {texto(c.error, 'No se guardó')}
          <Pressable accessibilityRole="button" accessibilityHint={estado.mensaje} hitSlop={8} onPress={alReintentar}>
            <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 11, color: c.primary }}>Reintentar</Texto>
          </Pressable>
        </View>
      );
  }
}

function ListaEsqueleto() {
  return (
    <ZonaEsqueleto que="los comentarios">
      <View style={{ gap: 24 }}>
        <Esqueleto ancho={220} alto={14} radio={7} />
        {Array.from({ length: 4 }, (_, i) => (
          <View key={i} style={estilos.tarjeta}>
            <Esqueleto ancho={36} alto={36} radio={18} />
            <View style={{ flex: 1, gap: 8 }}>
              <Esqueleto ancho="60%" alto={14} />
              <Esqueleto ancho="100%" alto={76} radio={10} />
            </View>
          </View>
        ))}
      </View>
    </ZonaEsqueleto>
  );
}

const estilos = StyleSheet.create({
  aula: { gap: 24 },
  avance: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  barra: { width: 160, height: 6, borderRadius: 3, overflow: 'hidden' },
  relleno: { height: '100%', borderRadius: 3 },
  soloLectura: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12 },
  tarjeta: { flexDirection: 'row', gap: 14 },
  cabeceraTarjeta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  campo: {
    minHeight: 88,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    textAlignVertical: 'top',
    fontFamily: FUENTE.normal,
    fontSize: 13,
    lineHeight: 20,
  },
  estado: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
