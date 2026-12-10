import { useMemo, useState, type ReactNode } from 'react';
import { LayoutAnimation, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import {
  Award,
  CalendarDays,
  Check,
  ChevronDown,
  CircleCheck,
  ClockAlert,
  Eye,
  FileText,
  Lock,
  RefreshCw,
  Upload,
  X,
} from 'lucide-react-native';
import { api } from '@/api/endpoints';
import { mensajeAmable } from '@/api/errores';
import { BotonContorno } from '@/componentes/portal/Botones';
import { FichaArchivo } from '@/componentes/portal/Archivos';
import { Texto } from '@/componentes/ui/Texto';
import { useAccion, useConsulta } from '@/consultas/useConsulta';
import { useAdjuntos } from '@/consultas/useAdjuntos';
import { ESTADO_ENTREGA, type Entrega, type EntregaEstado } from '@/datos/alumno/curso';
import { FUENTE, useTema } from '@/tema/tema';
import { Bloque, TextoConEnlaces } from './Contenido';
import { IndicadorNota, ModalCriterios } from './Nota';

/** Los cuatro tramos de una entrega hasta la devolución. */
const PASOS = [
  { titulo: 'Entregado', tituloPendiente: 'Sin entregar', detalle: 'Completá el formulario para enviarla' },
  { titulo: 'Corrección en cola', detalle: 'Preparando el entorno de corrección' },
  { titulo: 'Revisión de tu profesor', detalle: 'Tu profesor la está mirando' },
  { titulo: 'Devolución lista', detalle: 'Ya podés leer la devolución' },
] as const;

const PASOS_CUMPLIDOS: Record<EntregaEstado, number> = {
  'No habilitada': -1,
  'Sin entregar': -1,
  Pendiente: 0,
  Entregada: 1,
  Corregida: PASOS.length,
};

const PESO_MAXIMO = 10 * 1024 * 1024;

const MENSAJE_BLOQUEO: Partial<Record<EntregaEstado, string>> = {
  Entregada: 'Está en proceso de revisión. No podés modificarla y la nota todavía no está disponible.',
  Corregida: 'La revisión terminó. Abajo tenés tu calificación.',
};

interface Intento {
  numero: number;
  texto: string;
  archivos: { id: string; nombre: string; bytes: number }[];
  fecha: string;
}

/**
 * Una tarea (`LectorEntrega`): el estado, el formulario para entregar, lo ya
 * entregado con su nota y la consigna. Los archivos suben al elegirlos; al
 * pulsar «Enviar entrega» solo viajan sus identificadores.
 */
export function LectorEntrega({ entrega }: { entrega: Entrega }) {
  const { c } = useTema();
  const [texto, setTexto] = useState('');
  const [consignaAbierta, setConsignaAbierta] = useState(true);
  const [criteriosAbiertos, setCriteriosAbiertos] = useState(false);
  const [reentregando, setReentregando] = useState(false);

  const guardada = useConsulta((senal) => api.miEntrega(entrega.id, senal), [entrega.id], {
    temas: ['entregas', 'calificacion'],
  });
  const equipo = useConsulta((senal) => api.miGrupo(entrega.id, senal), [entrega.id]);
  const grupoVisible = guardada.datos?.grupo ?? equipo.datos;
  const presentadoPor = guardada.datos?.presentadoPor;
  const presentoYo = guardada.datos?.presentoYo;
  const subida = useAdjuntos('entregas', { pesoMaximo: PESO_MAXIMO });
  const envio = useAccion((archivoIds: string[]) =>
    api.enviarEntrega({ actividadId: entrega.id, texto: texto.trim(), archivoIds }),
  );

  /* «No habilitada» y «Sin entregar» las decide la ventana de la actividad;
     el resto, lo que diga el servidor de su entrega. */
  const estado: EntregaEstado =
    entrega.estado === 'No habilitada' || entrega.estado === 'Sin entregar'
      ? entrega.estado
      : (ESTADO_ENTREGA[guardada.datos?.estado ?? ''] ?? entrega.estado);
  const etiquetaEstado = estado === 'Pendiente' ? 'Sin entregar' : estado;
  const cumplidos = PASOS_CUMPLIDOS[estado];
  const cerrada = estado === 'No habilitada' || estado === 'Sin entregar';
  const entregada = estado === 'Entregada' || estado === 'Corregida';
  const intentosMax = guardada.datos?.intentosMax ?? entrega.intentosMax;
  const intentosUsados = guardada.datos?.intentosUsados ?? entrega.intentosUsados;
  const puedeReentregar = entregada && !cerrada && intentosUsados < intentosMax && guardada.datos?.presentoYo !== false;
  const mostrarFormulario = !entregada || reentregando;
  const puedeEnviar = (texto.trim().length > 0 || subida.idsListos.length > 0) && !subida.subiendo && !envio.enCurso;

  const intentos: Intento[] = useMemo(() => {
    const propia = guardada.datos;
    if (!propia) return [];
    if (propia.intentos.length === 0) {
      return [
        {
          numero: 1,
          texto: propia.texto ?? '',
          archivos: propia.archivos.map((a) => ({ id: a.id, nombre: a.nombre, bytes: a.bytes })),
          fecha: propia.entregadoEn
            ? new Date(propia.entregadoEn).toLocaleDateString('es-PE', { day: 'numeric', month: 'long' })
            : '',
        },
      ];
    }
    return propia.intentos.map((i) => ({
      numero: i.numero,
      texto: i.texto ?? '',
      archivos: i.archivos.map((a) => ({ id: a.id, nombre: a.nombre, bytes: a.bytes })),
      fecha: new Date(i.entregadoEn).toLocaleString('es-PE', { dateStyle: 'medium', timeStyle: 'short' }),
    }));
  }, [guardada.datos]);

  const nota =
    guardada.datos?.nota !== null && guardada.datos?.nota !== undefined
      ? { valor: guardada.datos.nota, comentario: guardada.datos.retroalimentacion }
      : null;

  async function enviar() {
    const resultado = await envio.ejecutar(subida.idsListos);
    if (!resultado) return;
    subida.limpiar();
    setTexto('');
    setReentregando(false);
    guardada.recargar();
  }

  const icono = estado === 'Sin entregar'
    ? { fondo: c.errorContainer, nodo: <ClockAlert size={16} strokeWidth={2} color={c.onErrorContainer} /> }
    : cerrada
      ? { fondo: c.surfaceContainerHighest, nodo: <Lock size={16} strokeWidth={2} color={c.onSurfaceVariant} /> }
      : entregada
        ? { fondo: c.primaryContainer, nodo: <Check size={16} strokeWidth={2.5} color={c.primary} /> }
        : { fondo: c.action, nodo: <Upload size={16} strokeWidth={1.75} color={c.onAction} /> };

  return (
    <View style={estilos.articulo}>
      {/* ── Encabezado ── */}
      <View style={{ gap: 12 }}>
        <View style={estilos.filaTitulo}>
          <Texto accessibilityRole="header" style={estilos.titulo}>
            {entrega.titulo}
          </Texto>
          <View style={[estilos.chip, { backgroundColor: c.surfaceContainer }]}>
            <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 12, lineHeight: 14 }}>{etiquetaEstado}</Texto>
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <CalendarDays size={17} color={c.onSurfaceVariant} />
          <Texto tono="variante" style={{ flex: 1 }}>{entrega.disponibilidad}</Texto>
        </View>
        <View style={estilos.acciones}>
          <BotonContorno rotulo="Ver rúbricas" Icono={Eye} onPress={() => setCriteriosAbiertos(true)} />
          {puedeReentregar && !reentregando && (
            <BotonContorno rotulo="Volver a entregar" Icono={RefreshCw} onPress={() => setReentregando(true)} />
          )}
        </View>
        <View style={{ height: 1, backgroundColor: c.outlineVariant }} />
      </View>

      <ModalCriterios
        abierto={criteriosAbiertos}
        tipo={entrega.tipo}
        criterios={entrega.criterios.map((cr) => ({ ...cr, cumplido: guardada.datos?.criteriosCumplidos.includes(cr.titulo) ?? false }))}
        minimoAprobacion={entrega.minimoAprobacion}
        alCerrar={() => setCriteriosAbiertos(false)}
      />

      {/* ── Consigna ── */}
      <View style={{ gap: 12 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: consignaAbierta }}
          onPress={() => {
            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
            setConsignaAbierta((v) => !v);
          }}
          style={({ pressed }) => [estilos.cabeceraSeccion, { paddingHorizontal: 0 }, pressed && { backgroundColor: c.surfaceContainerLow }]}
        >
          <Texto style={[estilos.subtitulo, { flex: 1 }]}>Ejercicio</Texto>
          <ChevronDown size={16} strokeWidth={1.5} color={c.onSurfaceVariant} style={{ transform: [{ rotate: consignaAbierta ? '180deg' : '0deg' }] }} />
        </Pressable>
        {consignaAbierta && (
          <View style={{ paddingTop: 4, gap: 15 }}>
            <Texto style={{ fontFamily: FUENTE.media, fontSize: 16, color: c.primary }}>Actividad</Texto>
            <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 18, lineHeight: 22.5 }}>{entrega.titulo}</Texto>
            {entrega.consigna.length === 0 ? (
              <Texto tono="variante">El docente no agregó una consigna escrita.</Texto>
            ) : (
              entrega.consigna.map((b, i) => <Bloque key={i} bloque={b} />)
            )}
          </View>
        )}
      </View>

      {grupoVisible && (
        <View style={[estilos.seccion, { borderColor: c.outlineVariant, backgroundColor: c.surfaceContainerLow, padding: 16, gap: 6 }]}>
          <Texto style={{ fontFamily: FUENTE.negrita }}>{grupoVisible.nombre} · Entrega en grupo</Texto>
          <Texto tono="variante" variante="detalle">
            {grupoVisible.miembros.map((miembro) => `${miembro.alumnoId === grupoVisible.liderAlumnoId ? '👑 ' : ''}${miembro.nombre}`).join(' · ')}
          </Texto>
          {presentadoPor && (
            <Texto variante="detalle" style={{ fontFamily: FUENTE.seminegrita }}>
              Presentó: {presentadoPor.nombre}{!presentoYo ? '. Ya figura entregada para todo el grupo.' : ''}
            </Texto>
          )}
        </View>
      )}

      {/* ── Formulario de entrega ── */}
      <View style={[estilos.seccion, { borderColor: c.outlineVariant, backgroundColor: c.surface }]}>
        <View style={estilos.cabeceraSeccion}>
          <View style={[estilos.icono, { backgroundColor: icono.fondo }]}>{icono.nodo}</View>
          <Texto numberOfLines={1} style={[estilos.subtitulo, { flex: 1 }]}>
            {estado === 'Sin entregar' ? 'El plazo venció' : cerrada ? 'Entrega no habilitada' : entregada ? 'Tu entrega' : 'Subí tu entregable'}
          </Texto>
          {estado === 'Corregida' && nota && <IndicadorNota nota={nota.valor} />}
        </View>

        <View style={estilos.cuerpoSeccion}>
          {!entregada && !cerrada && (
            <View style={{ gap: 12 }}>
              <Dato icono={<CalendarDays size={20} color={c.onSurface} />} titulo="Fecha límite">
                {entrega.cierraEn
                  ? new Date(entrega.cierraEn).toLocaleString('es-PE', { dateStyle: 'full', timeStyle: 'short' })
                  : 'Sin fecha límite'}
              </Dato>
              <Dato icono={<RefreshCw size={20} color={c.onSurface} />} titulo="Intentos permitidos">
                Llevás {intentosUsados} de {intentosMax} intento{intentosMax === 1 ? '' : 's'}.
              </Dato>
            </View>
          )}

          {cerrada ? (
            <AvisoNoHabilitada mensaje={entrega.disponibilidad} vencido={estado === 'Sin entregar'} />
          ) : entregada && !reentregando ? (
            <ResumenEntrega estado={estado} intentos={intentos} comentario={nota?.comentario ?? null} />
          ) : mostrarFormulario ? (
            <>
              {reentregando && <Texto>{`Prepará el intento ${intentosUsados + 1} de ${intentosMax}.`}</Texto>}

              <View style={{ gap: 6 }}>
                <Texto variante="etiqueta">Escribí tu entrega</Texto>
                <TextInput
                  value={texto}
                  onChangeText={(v) => {
                    setTexto(v);
                    envio.limpiarError();
                  }}
                  multiline
                  placeholder="Contá qué resolviste, qué decisiones tomaste y por qué…"
                  placeholderTextColor={c.onSurfaceVariant}
                  accessibilityLabel="Escribí tu entrega"
                  style={[estilos.area, { borderColor: c.outlineVariant, color: c.onSurface }]}
                />
                <Texto variante="detalle" tono="variante">
                  Podés editarla las veces que quieras mientras no la hayas enviado.
                </Texto>
              </View>

              <View style={{ gap: 6 }}>
                <Texto variante="etiqueta">Adjuntá tus archivos</Texto>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Elegir archivos para adjuntar"
                  onPress={() => void subida.elegirDocumentos()}
                  style={({ pressed }) => [
                    estilos.zona,
                    pressed
                      ? { borderColor: c.primary, backgroundColor: c.primaryContainer }
                      : { borderColor: c.outlineVariant, backgroundColor: c.surfaceContainerLow },
                  ]}
                >
                  <Upload size={24} strokeWidth={1.75} color={c.onSurfaceVariant} />
                  <Texto tono="variante" style={{ fontSize: 16, lineHeight: 24, textAlign: 'center' }}>
                    Tocá para elegir un archivo
                  </Texto>
                  <Texto style={{ fontSize: 14, lineHeight: 20, textAlign: 'center', color: c.outline }}>
                    Aceptamos PDF, Word, Excel, PowerPoint o ZIP. Tamaño máximo 10 MB.
                  </Texto>
                </Pressable>

                {subida.adjuntos.length > 0 && (
                  <View style={{ gap: 6, paddingTop: 4 }}>
                    {subida.adjuntos.map((a) => (
                      <View key={a.id} style={[estilos.adjunto, { borderColor: a.error ? c.error : c.outlineVariant, backgroundColor: c.surface }]}>
                        <FileText size={16} strokeWidth={1.75} color={c.onSurfaceVariant} />
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Texto numberOfLines={1} style={{ fontFamily: FUENTE.media, fontSize: 13, lineHeight: 20 }}>
                            {a.nombre}
                          </Texto>
                          {a.error && (
                            <Texto accessibilityRole="alert" style={{ fontFamily: FUENTE.media, fontSize: 12, lineHeight: 16, color: c.error }}>
                              {a.error}
                            </Texto>
                          )}
                        </View>
                        {!a.error && (
                          <Texto variante="detalle" tono="variante">
                            {a.archivoId ? a.peso : `${a.avance}%`}
                          </Texto>
                        )}
                        <Pressable accessibilityRole="button" accessibilityLabel={`Quitar ${a.nombre}`} hitSlop={8} onPress={() => subida.quitar(a.id)}>
                          <X size={14} strokeWidth={2} color={c.onSurfaceVariant} />
                        </Pressable>
                      </View>
                    ))}
                  </View>
                )}
              </View>

              <View style={estilos.botonesEnvio}>
                {reentregando && (
                  <BotonContorno
                    rotulo="Cancelar"
                    onPress={() => {
                      setReentregando(false);
                      subida.limpiar();
                      setTexto('');
                    }}
                  />
                )}
                <Pressable
                  accessibilityRole="button"
                  disabled={!puedeEnviar}
                  onPress={() => void enviar()}
                  style={({ pressed }) => [
                    estilos.enviar,
                    { backgroundColor: pressed ? c.actionActive : c.action, opacity: puedeEnviar ? 1 : 0.5 },
                  ]}
                >
                  <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 14, color: c.onAction }}>
                    {envio.enCurso ? 'Enviando…' : 'Enviar entrega'}
                  </Texto>
                </Pressable>
              </View>

              {envio.error && (
                <View accessibilityRole="alert" style={[estilos.error, { backgroundColor: c.errorContainer }]}>
                  <Texto style={{ fontFamily: FUENTE.media, color: c.onErrorContainer }}>{mensajeAmable(envio.error)}</Texto>
                </View>
              )}
            </>
          ) : null}

          <ProgresoEntrega cumplidos={cumplidos} />
        </View>
      </View>


    </View>
  );
}

function Dato({ icono, titulo, children }: { icono: ReactNode; titulo: string; children: ReactNode }) {
  const { c } = useTema();
  return (
    <View style={[estilos.dato, { borderColor: c.outlineVariant, backgroundColor: c.surface }]}>
      <View style={{ marginTop: 2 }}>{icono}</View>
      <View style={{ flex: 1 }}>
        <Texto style={{ fontFamily: FUENTE.negrita, fontSize: 14 }}>{titulo}</Texto>
        <Texto tono="variante" style={{ fontSize: 13, lineHeight: 20, marginTop: 2 }}>
          {children}
        </Texto>
      </View>
    </View>
  );
}

function AvisoNoHabilitada({ mensaje, vencido }: { mensaje: string; vencido: boolean }) {
  const { c } = useTema();
  const color = vencido ? c.onErrorContainer : c.onSurface;
  return (
    <View style={[estilos.aviso, vencido ? { borderColor: c.errorContainer, backgroundColor: c.errorContainer } : { borderColor: c.outlineVariant, backgroundColor: c.surfaceContainerLow }]}>
      {vencido ? <ClockAlert size={20} strokeWidth={2} color={c.onErrorContainer} /> : <Lock size={20} strokeWidth={2} color={c.onSurfaceVariant} />}
      <View style={{ flex: 1 }}>
        <Texto style={{ fontFamily: FUENTE.seminegrita, color }}>{vencido ? 'Ya no se admiten entregas' : 'Todavía no está habilitada'}</Texto>
        <Texto style={{ fontSize: 13, lineHeight: 20, marginTop: 2, color: vencido ? c.onErrorContainer : c.onSurfaceVariant }}>{mensaje}</Texto>
      </View>
    </View>
  );
}

function ResumenEntrega({ estado, intentos, comentario }: { estado: EntregaEstado; intentos: Intento[]; comentario: string | null }) {
  const { c } = useTema();
  const [abierto, setAbierto] = useState(false);
  const tieneTexto = intentos.some((i) => i.texto.trim().length > 0);
  const cantidad = intentos.reduce((total, i) => total + i.archivos.length, 0);
  const ultimo = intentos[intentos.length - 1];
  const partes = [tieneTexto ? 'tu respuesta' : null, cantidad === 1 ? '1 archivo' : cantidad > 1 ? `${cantidad} archivos` : null].filter(Boolean);

  return (
    <View style={{ gap: 16 }}>
      <View style={[estilos.aviso, { borderColor: c.outlineVariant, backgroundColor: c.surfaceContainerLow }]}>
        <CircleCheck size={20} strokeWidth={2} color={c.primary} />
        <View style={{ flex: 1 }}>
          <Texto style={{ fontFamily: FUENTE.seminegrita }}>Entrega enviada</Texto>
          <Texto tono="variante" style={{ fontSize: 13, lineHeight: 20, marginTop: 2 }}>
            {MENSAJE_BLOQUEO[estado] ?? 'No podés modificarla.'}
          </Texto>
          {ultimo?.fecha ? (
            <Texto variante="detalle" tono="variante" style={{ marginTop: 4 }}>
              Última entrega: {ultimo.fecha}
            </Texto>
          ) : null}
        </View>
      </View>

      {comentario && (
        <View style={[estilos.comentario, { borderColor: c.brandA30, backgroundColor: c.primaryContainer }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Award size={20} strokeWidth={2} color={c.primary} />
            <Texto style={{ fontFamily: FUENTE.seminegrita, color: c.primary }}>Comentario del profesor</Texto>
          </View>
          <Texto style={{ fontSize: 13, lineHeight: 20, color: c.primary }}>{comentario}</Texto>
        </View>
      )}

      <View style={[estilos.desplegable, { borderColor: c.outlineVariant }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: abierto }}
          onPress={() => {
            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
            setAbierto((v) => !v);
          }}
          style={({ pressed }) => [estilos.cabeceraDesplegable, { backgroundColor: pressed ? c.surfaceContainer : c.surfaceContainerLow }]}
        >
          <View style={{ flex: 1 }}>
            <Texto style={{ fontFamily: FUENTE.seminegrita }}>Ver lo que entregaste</Texto>
            <Texto variante="detalle" tono="variante" style={{ marginTop: 2 }}>
              {partes.length ? `Incluye ${partes.join(' y ')}.` : 'Sin contenido registrado.'}
            </Texto>
          </View>
          <ChevronDown size={16} strokeWidth={1.75} color={c.onSurfaceVariant} style={{ transform: [{ rotate: abierto ? '180deg' : '0deg' }] }} />
        </Pressable>
        {abierto && (
          <View style={[estilos.cuerpoDesplegable, { borderTopColor: c.outlineVariant }]}>
            {intentos.map((intento) => (
              <View key={intento.numero} style={[estilos.intento, { borderColor: c.outlineVariant, backgroundColor: c.surface }]}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                  <Texto style={{ fontFamily: FUENTE.negrita }}>Intento {intento.numero}</Texto>
                  {intento.fecha ? (
                    <Texto variante="detalle" tono="variante">
                      {intento.fecha}
                    </Texto>
                  ) : null}
                </View>
                {intento.texto.trim() ? (
                  <View style={{ gap: 6 }}>
                    <Texto style={[estilos.rotuloMayus, { color: c.onSurfaceVariant }]}>TU RESPUESTA</Texto>
                    <View style={{ borderRadius: 12, backgroundColor: c.surfaceContainerLow, paddingHorizontal: 12, paddingVertical: 8 }}>
                      <TextoConEnlaces texto={intento.texto} />
                    </View>
                  </View>
                ) : null}
                {intento.archivos.length > 0 && (
                  <View style={{ gap: 6 }}>
                    <Texto style={[estilos.rotuloMayus, { color: c.onSurfaceVariant }]}>ARCHIVOS ADJUNTOS</Texto>
                    {intento.archivos.map((a) => (
                      <FichaArchivo key={a.id} archivo={a} tarjeta={false} />
                    ))}
                  </View>
                )}
              </View>
            ))}
            {!tieneTexto && cantidad === 0 && (
              <Texto tono="variante" style={{ fontSize: 13 }}>
                No quedó registro del contenido de esta entrega.
              </Texto>
            )}
          </View>
        )}
      </View>
    </View>
  );
}

/** La línea de tiempo de la entrega: cumplido, en curso o pendiente. */
function ProgresoEntrega({ cumplidos }: { cumplidos: number }) {
  const { c } = useTema();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingVertical: 4 }}>
      {PASOS.map((paso, i) => {
        const cumplido = i < cumplidos;
        const actual = i === cumplidos;
        const titulo = !cumplido && 'tituloPendiente' in paso ? paso.tituloPendiente : paso.titulo;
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
              <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 12, lineHeight: 16, color: cumplido || actual ? c.onSurface : c.onSurfaceVariant }}>
                {titulo}
              </Texto>
              {!cumplido && (
                <Texto style={{ fontFamily: FUENTE.media, fontSize: 11, lineHeight: 15, color: actual ? c.primary : c.onSurfaceVariant }}>
                  {actual ? paso.detalle : 'Pendiente'}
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
  articulo: { gap: 24 },
  filaTitulo: { alignItems: 'flex-start', gap: 12 },
  titulo: { fontFamily: FUENTE.negrita, fontSize: 26, lineHeight: 36 },
  chip: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  acciones: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  seccion: { borderWidth: 1, borderRadius: 20 },
  cabeceraSeccion: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 12 },
  icono: { width: 36, height: 36, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  subtitulo: { fontFamily: FUENTE.seminegrita, fontSize: 20, lineHeight: 30 },
  cuerpoSeccion: { padding: 16, gap: 16 },
  dato: { flexDirection: 'row', gap: 16, borderWidth: 1, borderRadius: 12, paddingHorizontal: 18, paddingVertical: 14 },
  area: {
    minHeight: 120,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 10,
    fontFamily: FUENTE.normal,
    fontSize: 14,
    lineHeight: 24,
    textAlignVertical: 'top',
  },
  zona: { alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 2, borderStyle: 'dashed', borderRadius: 16, paddingHorizontal: 16, paddingVertical: 32 },
  adjunto: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8 },
  botonesEnvio: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  enviar: { height: 40, paddingHorizontal: 16, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  error: { borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12 },
  aviso: { flexDirection: 'row', gap: 12, borderWidth: 1, borderRadius: 16, padding: 16 },
  comentario: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 12 },
  desplegable: { borderWidth: 1, borderRadius: 16, overflow: 'hidden' },
  cabeceraDesplegable: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  cuerpoDesplegable: { borderTopWidth: 1, padding: 16, gap: 16 },
  intento: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 12 },
  rotuloMayus: { fontFamily: FUENTE.seminegrita, fontSize: 12, letterSpacing: 0.6 },
  marca: { width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
});
