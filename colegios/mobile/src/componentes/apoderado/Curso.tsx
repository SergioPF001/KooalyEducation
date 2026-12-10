import { CabeceraPortal } from '@/componentes/portal/CabeceraPortal';
import { useMemo, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Award, Check, CircleCheck, Clock, ClockAlert, Lock } from 'lucide-react-native';
import type { Actividad, EntregaPropia } from '@contrato';
import { IndicadorNota } from '@/componentes/curso/Nota';
import { TextoConEnlaces } from '@/componentes/curso/Contenido';
import { FichaArchivo } from '@/componentes/portal/Archivos';
import { EstadoCarga } from '@/componentes/portal/EstadoCarga';
import { EstadoVacio } from '@/componentes/portal/EstadoVacio';
import { Pagina } from '@/componentes/portal/Pagina';
import { Texto } from '@/componentes/ui/Texto';
import { parrafosDeConsigna, recorridoDe, type Pieza } from '@/datos/alumno/curso';
import { useCursoHijo } from '@/datos/apoderado/curso';
import { rutaCursoHijo, rutaItemHijo } from '@/datos/apoderado/rutas';
import { FUENTE, useTema } from '@/tema/tema';

/**
 * El curso visto por la familia (`CursoDetallePage` de padres): el marco del
 * curso del alumno —cabecera, temario y lector—, sin entregas ni intentos. El
 * padre acompaña el avance; las acciones son del estudiante, en su portal.
 */

/** El nombre del curso del hijo. */
export function CabeceraCursoHijo() {
  const { curso, cargando } = useCursoHijo();
  return (
    <View style={estilos.cabecera}>
      <Texto variante="seccion" accessibilityRole="header" style={{ flexShrink: 1, lineHeight: 32 }}>
        {curso.titulo || (cargando ? ' ' : 'Curso')}
      </Texto>
    </View>
  );
}

/** El curso no es del hijo elegido: se cambió de hijo con el curso abierto, o el enlace es de otro. */
export function CursoAjeno() {
  const { hijo } = useCursoHijo();
  return (
    <Pagina migas={{ grupos: ['Cursos'], actual: 'Curso' }} atras bordeInferior>
      <EstadoVacio
        titulo="Este curso no está entre los suyos"
        descripcion={
          hijo
            ? `No encontramos este curso entre los de ${hijo.nombre}. Puede que hayas cambiado de estudiante o que el enlace no sea válido.`
            : 'Puede que el enlace no sea válido.'
        }
        accion="Ver sus cursos"
        alAccion={() => router.replace('/apoderado')}
      />
    </Pagina>
  );
}

/**
 * El marco de una pieza abierta: el lector en su caja y, al pie, «Atrás» y
 * «Siguiente» para recorrer el curso en orden, como el del alumno pero sin el
 * avance de lectura, que es suyo.
 */
export function MarcoPiezaHijo({ pieza, children }: { pieza: Pieza; children: ReactNode }) {
  const { c } = useTema();
  const margenes = useSafeAreaInsets();
  const { curso, asignacionId, error, recargar, noExiste } = useCursoHijo();
  const recorrido = useMemo(() => recorridoDe(curso.plan), [curso.plan]);
  const indice = recorrido.findIndex((p) => p.tipo === pieza.tipo && p.id === pieza.id);

  /* Se reemplaza la pieza en vez de apilar otra: «atrás» vuelve al temario. */
  const irA = (delta: number) => {
    const destino = recorrido[indice + delta];
    if (destino) router.replace(rutaItemHijo(asignacionId, destino.tipo, destino.id));
  };

  if (noExiste) return <CursoAjeno />;

  const primero = indice <= 0;
  const ultimo = indice < 0 || indice >= recorrido.length - 1;

  return (
    <Pagina
      migas={{ grupos: ['Cursos'], actual: curso.titulo || 'Curso' }}
      cabecera={<CabeceraPortal inicio="/apoderado" atras progreso={curso.progreso} />}
      fondo={c.surface}
      atras
      contenido={estilos.contenido}
      pie={
        <View
          style={[
            estilos.pie,
            { borderTopColor: c.outlineVariant, backgroundColor: c.surface, paddingBottom: 12 + margenes.bottom },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            disabled={primero}
            onPress={() => irA(-1)}
            style={({ pressed }) => [
              estilos.paso, { flex: 1, minHeight: 48 },
              { borderWidth: 1, borderColor: c.outlineVariant, backgroundColor: pressed ? c.surfaceContainer : c.surface, opacity: primero ? 0.4 : 1 },
            ]}
          >
            <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 14 }}>Atrás</Texto>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={ultimo}
            onPress={() => irA(1)}
            style={({ pressed }) => [
              estilos.paso, { flex: 1, minHeight: 48 },
              { backgroundColor: pressed ? c.actionActive : c.action, opacity: ultimo ? 0.4 : 1 },
            ]}
          >
            <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 14, color: c.onAction }}>Siguiente</Texto>
          </Pressable>
        </View>
      }
    >
      {error ? <EstadoCarga cargando={false} error={error} recargar={recargar} que="el curso" /> : null}
      <View>{children}</View>
    </Pagina>
  );
}

/** La dirección apunta a una pieza que el curso no tiene. */
export function PiezaNoDisponibleHijo({ que }: { que: string }) {
  const { asignacionId } = useCursoHijo();
  return (
    <EstadoVacio
      titulo={`No encontramos ${que}`}
      descripcion="Puede que el docente la haya retirado o que el enlace ya no sea válido."
      accion="Ir al inicio del curso"
      alAccion={() => router.replace(rutaCursoHijo(asignacionId))}
    />
  );
}

/** El rótulo gris en mayúsculas de cada pieza («TAREA», «ANUNCIO DEL DOCENTE»). */
export function EtiquetaPieza({ children }: { children: string }) {
  const { c } = useTema();
  return (
    <View style={[estilos.etiqueta, { backgroundColor: c.surfaceContainer }]}>
      <Texto numberOfLines={1} style={[estilos.textoEtiqueta, { color: c.onSurfaceVariant }]}>
        {children.toUpperCase()}
      </Texto>
    </View>
  );
}

/* ── Seguimiento de una actividad ────────────────────────────────── */

const PASOS = [
  { titulo: 'Entregada', pendiente: 'Sin entregar' },
  { titulo: 'Corrección en cola' },
  { titulo: 'Revisión del profesor' },
  { titulo: 'Calificación disponible' },
] as const;

const fechaCierre = (cierraEn: string | null) =>
  cierraEn
    ? `Cierra el ${new Date(cierraEn).toLocaleDateString('es-PE', { day: 'numeric', month: 'long' })}`
    : 'Sin fecha de cierre';

const fechaCierreCompleta = (cierraEn: string | null) =>
  cierraEn
    ? new Date(cierraEn).toLocaleString('es-PE', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : 'sin una fecha límite';

/** Cierra la oración sin duplicar el punto de «p. m.». */
const conPunto = (texto: string) => (texto.endsWith('.') ? texto : `${texto}.`);

const fechaLarga = (iso: string) => new Date(iso).toLocaleDateString('es-PE', { day: 'numeric', month: 'short', year: 'numeric' });

/**
 * Una tarea o evaluación del hijo (`LecturaActividad` de padres): en qué
 * quedó su entrega —sin entregar, entregada, calificada—, la consigna y lo que
 * envió. El mismo recorrido visual que ve el alumno, sin acciones.
 */
export function SeguimientoActividad({
  actividad,
  entrega,
  nombreHijo,
  ahora,
}: {
  actividad: Actividad;
  entrega: EntregaPropia | null;
  nombreHijo: string;
  ahora: Date;
}) {
  const { c } = useTema();
  const esEvaluacion = actividad.tipo === 'evaluacion';
  const textos = parrafosDeConsigna(actividad.consigna);
  const vencido = !!actividad.cierraEn && new Date(actividad.cierraEn).getTime() < ahora.getTime();
  const calificada = entrega !== null && entrega.nota !== null;
  const estado = !entrega ? 'Sin entregar' : calificada ? 'Calificada' : entrega.estado === 'tarde' ? 'Entregada tarde' : 'Entregada';
  const pasoActual = !entrega ? -1 : calificada ? PASOS.length : entrega.estado === 'pendiente' ? 0 : 1;
  const titulo = !entrega
    ? vencido
      ? 'El plazo venció'
      : 'Aún no se ha entregado'
    : calificada
      ? 'Calificación disponible'
      : 'Entrega registrada';
  const alerta = !entrega && vencido;

  return (
    <View style={estilos.articulo}>
      <EtiquetaPieza>{esEvaluacion ? 'Evaluación' : 'Tarea'}</EtiquetaPieza>
      <View style={estilos.filaTitulo}>
        <Texto accessibilityRole="header" style={estilos.titulo}>
          {actividad.titulo}
        </Texto>
        <View style={[estilos.chip, { backgroundColor: alerta ? c.errorContainer : c.surfaceContainer }]}>
          <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 12, lineHeight: 14, color: alerta ? c.onErrorContainer : c.onSurface }}>
            {estado}
          </Texto>
        </View>
      </View>

      <View style={[estilos.seccion, { borderColor: c.outlineVariant, backgroundColor: c.surface }]}>
        <View style={estilos.cabeceraSeccion}>
          <View
            style={[
              estilos.icono,
              {
                backgroundColor: alerta ? c.errorContainer : entrega ? c.primaryContainer : c.surfaceContainerHighest,
              },
            ]}
          >
            {alerta ? (
              <ClockAlert size={17} strokeWidth={2} color={c.onErrorContainer} />
            ) : entrega ? (
              <Check size={17} strokeWidth={2.5} color={c.primary} />
            ) : (
              <Lock size={17} strokeWidth={2} color={c.onSurfaceVariant} />
            )}
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Texto style={estilos.subtitulo}>{titulo}</Texto>
            <Texto tono="variante" style={{ fontSize: 13, lineHeight: 20 }}>
              {entrega
                ? `${nombreHijo} ${esEvaluacion ? 'ya realizó esta evaluación.' : 'ya envió esta tarea.'}`
                : `${nombreHijo} aún no ha ${esEvaluacion ? 'realizado esta evaluación.' : 'enviado esta tarea.'}`}
            </Texto>
          </View>
        </View>
        {calificada && entrega?.nota !== null && entrega?.nota !== undefined && (
          <View style={{ paddingHorizontal: 16 }}>
            <IndicadorNota nota={entrega.nota} sobre={Number(actividad.puntajeMax) || 20} />
          </View>
        )}

        <View style={estilos.cuerpoSeccion}>
          {!entrega ? (
            <View
              style={[
                estilos.aviso,
                vencido
                  ? { borderColor: c.errorContainer, backgroundColor: c.errorContainer }
                  : { borderColor: c.outlineVariant, backgroundColor: c.surfaceContainerLow },
              ]}
            >
              {vencido ? (
                <ClockAlert size={20} strokeWidth={2} color={c.onErrorContainer} />
              ) : (
                <Clock size={20} strokeWidth={2} color={c.onSurfaceVariant} />
              )}
              <View style={{ flex: 1 }}>
                <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 14, color: vencido ? c.onErrorContainer : c.onSurface }}>
                  {vencido ? 'Ya no se admiten entregas' : 'Aún puede entregarse desde el portal del alumno'}
                </Texto>
                <Texto style={{ fontSize: 13, lineHeight: 20, marginTop: 2, color: vencido ? c.onErrorContainer : c.onSurfaceVariant }}>
                  {conPunto(
                    vencido
                      ? `El plazo cerró el ${fechaCierreCompleta(actividad.cierraEn)}`
                      : `La fecha límite es ${fechaCierreCompleta(actividad.cierraEn)}`,
                  )}
                </Texto>
              </View>
            </View>
          ) : (
            <View style={[estilos.aviso, { borderColor: c.outlineVariant, backgroundColor: c.surfaceContainerLow }]}>
              <CircleCheck size={20} strokeWidth={2} color={c.primary} />
              <View style={{ flex: 1 }}>
                <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 14 }}>Entrega enviada</Texto>
                <Texto tono="variante" style={{ fontSize: 13, lineHeight: 20, marginTop: 2 }}>
                  {calificada
                    ? 'La revisión terminó y la calificación ya está disponible.'
                    : 'Está en proceso de revisión. La nota todavía no está disponible.'}
                </Texto>
                <Texto tono="variante" style={{ fontSize: 12, lineHeight: 18, marginTop: 4 }}>
                  Última entrega: {entrega.entregadoEn ? fechaLarga(entrega.entregadoEn) : '—'} · {estado}
                </Texto>
              </View>
            </View>
          )}

          {entrega?.retroalimentacion ? (
            <View style={[estilos.comentario, { borderColor: c.brandA30, backgroundColor: c.primaryContainer }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Award size={20} strokeWidth={2} color={c.primary} />
                <Texto style={{ fontFamily: FUENTE.seminegrita, color: c.primary }}>Comentario del profesor</Texto>
              </View>
              <Texto style={{ fontSize: 13, lineHeight: 20, color: c.primary }}>{entrega.retroalimentacion}</Texto>
            </View>
          ) : null}

          <Progreso pasoActual={pasoActual} />
        </View>
      </View>

      <View style={[estilos.seccion, { borderColor: c.outlineVariant, backgroundColor: c.surface }]}>
        <View style={[estilos.cabeceraSeccion, { justifyContent: 'space-between' }]}>
          <Texto style={estilos.subtitulo}>Ejercicio</Texto>
          <Texto tono="variante" style={{ fontFamily: FUENTE.media, fontSize: 13 }}>
            {fechaCierre(actividad.cierraEn)}
          </Texto>
        </View>
        <View style={[estilos.cuerpoSeccion, { borderTopWidth: 1, borderTopColor: c.outlineVariant, gap: 12 }]}>
          <Texto style={{ fontFamily: FUENTE.media, fontSize: 16, lineHeight: 24, color: c.primary }}>
            {esEvaluacion ? 'Evaluación' : 'Actividad'}
          </Texto>
          <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 18, lineHeight: 22.5 }}>{actividad.titulo}</Texto>
          {textos.length > 0 ? (
            textos.map((texto, i) => <TextoConEnlaces key={i} texto={texto} />)
          ) : (
            <Texto tono="variante" style={{ fontSize: 15, lineHeight: 24 }}>
              El docente no agregó una consigna escrita.
            </Texto>
          )}
        </View>
      </View>

      {entrega && entrega.archivos.length > 0 && (
        <View style={[estilos.seccion, estilos.cuerpoSeccion, { borderColor: c.outlineVariant, backgroundColor: c.surface, gap: 10 }]}>
          <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 14 }}>Archivos enviados por {nombreHijo}</Texto>
          {entrega.archivos.map((a) => (
            <FichaArchivo key={a.id} archivo={a} tarjeta={false} />
          ))}
        </View>
      )}
    </View>
  );
}

/** La línea de tiempo de la entrega: cumplido, en curso o pendiente. */
function Progreso({ pasoActual }: { pasoActual: number }) {
  const { c } = useTema();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingVertical: 4 }}>
      {PASOS.map((paso, i) => {
        const cumplido = i < pasoActual;
        const actual = i === pasoActual;
        const titulo = !cumplido && 'pendiente' in paso ? paso.pendiente : paso.titulo;
        return (
          <View key={paso.titulo} style={{ width: 132, gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View
                style={[
                  estilos.marca,
                  cumplido
                    ? { backgroundColor: c.action }
                    : { borderWidth: 2, borderColor: actual ? c.action : c.outlineVariant, backgroundColor: c.surface },
                ]}
              >
                {cumplido && <Check size={11} strokeWidth={3.5} color={c.onAction} />}
                {actual && <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: c.action }} />}
              </View>
              {i < PASOS.length - 1 && (
                <View style={{ flex: 1, paddingHorizontal: 2 }}>
                  <View style={{ height: 2, backgroundColor: cumplido ? c.action : c.outlineVariant }} />
                </View>
              )}
            </View>
            <View style={{ paddingRight: 12, gap: 2 }}>
              <Texto
                style={{ fontFamily: FUENTE.seminegrita, fontSize: 12, lineHeight: 16, color: cumplido || actual ? c.onSurface : c.onSurfaceVariant }}
              >
                {titulo}
              </Texto>
              {!cumplido && (
                <Texto style={{ fontFamily: FUENTE.media, fontSize: 11, lineHeight: 15, color: actual ? c.primary : c.onSurfaceVariant }}>
                  {actual ? 'En curso' : 'Pendiente'}
                </Texto>
              )}
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  cabecera: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 12 },
  contenido: { paddingTop: 16, gap: 16 },
  lector: { borderRadius: 20, overflow: 'hidden' },
  pie: { flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, paddingHorizontal: 20, paddingTop: 12 },
  paso: { height: 38, paddingHorizontal: 16, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  etiqueta: { alignSelf: 'flex-start', maxWidth: '100%', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 },
  textoEtiqueta: { fontFamily: FUENTE.negrita, fontSize: 10, lineHeight: 14, letterSpacing: 1 },
  articulo: { padding: 16, gap: 16 },
  filaTitulo: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  titulo: { flexShrink: 1, fontFamily: FUENTE.seminegrita, fontSize: 24, lineHeight: 32 },
  chip: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  seccion: { borderWidth: 1, borderRadius: 20 },
  cabeceraSeccion: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 12 },
  icono: { width: 36, height: 36, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  subtitulo: { fontFamily: FUENTE.seminegrita, fontSize: 20, lineHeight: 30 },
  cuerpoSeccion: { padding: 16, gap: 16 },
  aviso: { flexDirection: 'row', gap: 12, borderWidth: 1, borderRadius: 16, padding: 16 },
  comentario: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 8 },
  marca: { width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
});
