import { SeccionAcademica } from '@/componentes/portal/SeccionAcademica';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { CalendarRange, Pencil, Plus, Trash2, type LucideIcon } from 'lucide-react-native';
import { api } from '@/api/endpoints';
import { mensajeAmable } from '@/api/errores';
import { AvisoTutoria } from '@/componentes/docente/calificaciones/AvisoTutoria';
import { ConfirmacionOtp } from '@/componentes/docente/calificaciones/ConfirmacionOtp';
import { MatrizEsqueleto, MatrizNotas } from '@/componentes/docente/calificaciones/MatrizNotas';
import { BotonLector, CampoMaterial } from '@/componentes/docente/material/piezas';
import { Boton } from '@/componentes/portal/Botones';
import { EstadoCarga } from '@/componentes/portal/EstadoCarga';
import { Hoja } from '@/componentes/portal/Hoja';
import { Encabezado } from '@/componentes/portal/Pagina';
import { Selector } from '@/componentes/portal/Selector';
import { Esqueleto, useRefrescoVisible } from '@/componentes/ui/Esqueleto';
import { Texto } from '@/componentes/ui/Texto';
import { useAccion } from '@/consultas/useConsulta';
import { useCursos, usePeriodos } from '@/datos/docente';
import { escribirBorradores, leerBorradores, type Borrador } from '@/datos/docente/borradorNotas';
import { NOTA_MAXIMA, useMatrizDeSeccion, type Competencia, type Criterio } from '@/datos/docente/calificaciones';
import { useRotuloPeriodo } from '@/datos/periodos';
import { useSesion } from '@/sesion/ProveedorSesion';
import { FUENTE, useTema } from '@/tema/tema';

/** La columna cuya hoja está abierta, y qué se está haciendo con ella. */
type Columna =
  | { tipo: 'competencia'; id: string; label: string; criterios: number }
  | { tipo: 'criterio'; id: string; label: string };
type Modo = 'acciones' | 'renombrar' | 'baja';

/**
 * Calificaciones (`CalificacionesPage`): una tabla por curso y periodo. Las
 * columnas son las competencias del curso abiertas en sus criterios; el
 * docente escribe la nota en la celda y los promedios se recalculan solos.
 * La estructura también se edita desde aquí: cada cabecera abre sus acciones.
 */
export function CalificacionesDocente() {
  const { c } = useTema();
  const { cursos, cargando: cargandoCursos, error: errorCursos, recargar: recargarCursos } = useCursos();
  const { periodos, actual } = usePeriodos();
  const { singular } = useRotuloPeriodo();
  const [cursoId, setCursoId] = useState<string | null>(null);
  const [periodoId, setPeriodoId] = useState<string | null>(null);

  const curso = cursos.find(x => x.id === cursoId) ?? cursos[0];
  const periodo = periodos.find(p => p.id === periodoId) ?? actual;

  const {
    competencias: planApi,
    alumnos: filas,
    tareas,
    cargando,
    refrescando,
    error,
    recargar,
  } = useMatrizDeSeccion(curso?.id, periodo?.id);
  const competencias: Competencia[] = useMemo(
    () =>
      planApi.map(k => ({
        id: k.id,
        label: k.descripcion,
        criterios: k.criterios.map(cr => ({ id: cr.id, label: cr.descripcion })),
      })),
    [planApi]
  );

  /* Lo escrito queda en un borrador por grupo —curso y periodo— y en el
     teléfono: cambiar de curso, salir de la app o apagarla no lo pierde.
     Nada sube solo: una nota guardada ya no se puede cambiar. */
  const usuarioId = useSesion().usuario?.id ?? '';
  const [pendientes, setPendientes] = useState<Record<string, Borrador>>(() =>
    usuarioId ? leerBorradores(usuarioId) : {}
  );
  const clave = `${curso?.id ?? ''}/${periodo?.id ?? ''}`;
  const grupoCrudo = pendientes[clave];

  /* Una nota que ya llegó del servidor deja de ser borrador; también se
     descarta lo que ya no existe —un alumno que dejó el aula, un criterio
     borrado—: «Guardar» fallaría con eso. Solo con la tabla ya leída:
     mientras carga, una nómina vacía no quiere decir que no haya alumnos. */
  const listaParaLimpiar = !cargando && !refrescando && !error;
  const grupoPendiente = useMemo<Borrador>(() => {
    if (!grupoCrudo) return {};
    if (!listaParaLimpiar) return grupoCrudo;
    const criteriosVigentes = new Set(planApi.flatMap(k => k.criterios.map(cr => cr.id)));
    const base = new Map(filas.map(f => [f.alumnoId, f.notas]));
    const limpio: Borrador = {};
    for (const [alumnoId, fila] of Object.entries(grupoCrudo)) {
      const filaBase = base.get(alumnoId);
      if (!filaBase) continue;
      const vigente: Record<string, number> = {};
      for (const [criterioId, nota] of Object.entries(fila)) {
        if (filaBase[criterioId] == null && criteriosVigentes.has(criterioId)) vigente[criterioId] = nota;
      }
      if (Object.keys(vigente).length) limpio[alumnoId] = vigente;
    }
    return limpio;
  }, [grupoCrudo, listaParaLimpiar, planApi, filas]);
  const totalPendientes = Object.values(grupoPendiente).reduce((s, f) => s + Object.keys(f).length, 0);

  /* El archivo del teléfono guarda lo vigente: lo descartado no vuelve. */
  useEffect(() => {
    if (usuarioId)
      escribirBorradores(usuarioId, listaParaLimpiar ? { ...pendientes, [clave]: grupoPendiente } : pendientes);
  }, [usuarioId, pendientes, listaParaLimpiar, clave, grupoPendiente]);

  const [otpAbierto, setOtpAbierto] = useState(false);

  /** Guarda el lote solo después de consumir el código del docente. */
  const guardarConfirmado = async (codigo: string) => {
    if (!curso || !periodo) return;
    const entradas = Object.entries(grupoPendiente).flatMap(([alumnoId, fila]) =>
      Object.entries(fila).map(([criterioId, nota]) => ({ alumnoId, criterioId, nota }))
    );
    if (!entradas.length) return;
    const { autorizacion } = await api.verificarConfirmacionNotas({
      codigo,
      asignacionId: curso.id,
      periodoId: periodo.id,
    });
    const resultados = await Promise.allSettled(
      entradas.map(e =>
        api.registrarNotaManual({ asignacionId: curso.id, periodoId: periodo.id, autorizacionOtp: autorizacion, ...e })
      )
    );
    /* Lo guardado sale del borrador con la recarga; lo que falló se queda. */
    recargar();
    const primerFallo = resultados.find((r): r is PromiseRejectedResult => r.status === 'rejected');
    if (primerFallo) throw primerFallo.reason;
  };

  /** Encola el correo y abre la confirmación. */
  const guardar = useAccion(async () => {
    if (!curso || !periodo || totalPendientes === 0) return;
    await api.solicitarConfirmacionNotas();
    setOtpAbierto(true);
  });

  /* La rúbrica es del curso y vive en el servidor: se manda de una vez. */
  const estructura = useAccion(async (accion: () => Promise<void>) => {
    await accion();
    recargar();
  });
  const tareasEnPromedio = useAccion(async (incluir: boolean) => {
    if (!curso) return;
    await api.cambiarTareasEnPromedio(curso.id, incluir);
    recargar();
  });

  const [columna, setColumna] = useState<Columna | null>(null);
  const [modo, setModo] = useState<Modo>('acciones');
  const [nombre, setNombre] = useState('');
  const abrirColumna = (col: Columna, m: Modo = 'acciones') => {
    setColumna(col);
    setNombre(col.label);
    setModo(m);
  };

  /* Con el docente escribiendo no se pinta el gris: le quitaría el foco y
     escondería lo que todavía no guardó. */
  const editando = totalPendientes > 0 || guardar.enCurso || estructura.enCurso;
  const releyendo = useRefrescoVisible(refrescando && !editando);

  const escribirBorrador = (alumnoId: string, criterioId: string, texto: string) => {
    const limpio = texto.trim();
    setPendientes(prev => {
      /* Se parte de lo vigente: lo descartado no revive al escribir otra celda. */
      const grupo = { ...grupoPendiente };
      const fila = { ...(grupo[alumnoId] ?? {}) };
      if (limpio === '') delete fila[criterioId];
      else {
        const n = Number(limpio);
        if (!Number.isFinite(n)) return prev;
        fila[criterioId] = Math.min(NOTA_MAXIMA, Math.max(0, Math.round(n)));
      }
      if (Object.keys(fila).length) grupo[alumnoId] = fila;
      else delete grupo[alumnoId];
      return { ...prev, [clave]: grupo };
    });
  };

  const agregarCompetencia = () => {
    if (!curso) return;
    void estructura.ejecutar(async () => {
      const nueva = await api.crearCompetencia({ cursoId: curso.cursoId, descripcion: 'Nueva competencia' });
      abrirColumna({ tipo: 'competencia', id: nueva.id, label: nueva.descripcion, criterios: 0 }, 'renombrar');
    });
  };

  /* La hoja sigue abierta mientras se crea y pasa a pedir el nombre del nuevo:
     cerrarla y volver a abrirla en el acto hace tropezar a iOS. */
  const agregarCriterio = (competenciaId: string) => {
    void estructura.ejecutar(async () => {
      const nuevo = await api.crearCriterio({ competenciaId, descripcion: 'Nuevo criterio' });
      abrirColumna({ tipo: 'criterio', id: nuevo.id, label: nuevo.descripcion }, 'renombrar');
    });
  };

  const renombrar = () => {
    if (!columna) return;
    const label = nombre.trim();
    const objetivo = columna;
    setColumna(null);
    if (!label || label === objetivo.label) return;
    void estructura.ejecutar(() =>
      objetivo.tipo === 'competencia'
        ? api.editarCompetencia(objetivo.id, { descripcion: label })
        : api.editarCriterio(objetivo.id, { descripcion: label })
    );
  };

  const confirmarBaja = () => {
    if (!columna) return;
    const objetivo = columna;
    void estructura.ejecutar(async () => {
      if (objetivo.tipo === 'competencia') await api.borrarCompetencia(objetivo.id);
      else await api.borrarCriterio(objetivo.id);
      setColumna(null);
    });
  };

  const encabezado = (
    <Encabezado
      titulo="Calificaciones"
      bajada="Las notas de cada estudiante, por competencia y criterio. Elegí el curso para ver la tabla; los promedios se calculan solos a medida que registrás las notas."
    />
  );

  /* Sin cursos no hay tabla: todavía llegando, o un docente sin asignaciones. */
  if (!curso) {
    return (
      <SeccionAcademica migas={{ grupos: ['Académico'], actual: 'Calificaciones' }} alRecargar={recargarCursos}>
        {encabezado}
        {cargandoCursos ? (
          <>
            <View style={estilos.selectores}>
              <Esqueleto ancho={240} alto={40} radio={7} />
              <Esqueleto ancho={180} alto={40} radio={7} />
            </View>
            <MatrizEsqueleto />
          </>
        ) : (
          <>
            <EstadoCarga cargando={false} error={errorCursos} recargar={recargarCursos} que="tus clases" />
            {!errorCursos && (
              <Texto tono="variante" style={{ fontFamily: FUENTE.media, textAlign: 'center', paddingVertical: 32 }}>
                Todavía no tenés cursos asignados este año.
              </Texto>
            )}
          </>
        )}
      </SeccionAcademica>
    );
  }

  const bimestreCerrado = Boolean(periodo?.cerradoEn);

  return (
    <SeccionAcademica migas={{ grupos: ['Académico'], actual: 'Calificaciones' }} alRecargar={recargar}>
      {encabezado}

      {/* Solo si es tutor y el periodo cierra en siete días o menos. */}
      <AvisoTutoria />

      {error && <EstadoCarga cargando={false} error={error} recargar={recargar} que="las notas" />}

      {/* En la web «Curso» y «Sección» son dos listas de lo mismo —cada curso ya
          es un curso en un aula—; en el teléfono va una sola, con el aula al lado. */}
      <View style={estilos.selectores}>
        <Selector
          etiqueta="Curso:"
          titulo="Curso y sección"
          valor={curso.id}
          opciones={cursos.map(x => ({ valor: x.id, rotulo: `${x.titulo} · ${x.aula}` }))}
          alElegir={setCursoId}
        />
        {periodo && (
          <Selector
            Icono={CalendarRange}
            titulo={singular}
            valor={periodo.id}
            opciones={periodos.map(p => ({
              valor: p.id,
              rotulo: p.nombre,
              detalle: p.id === actual?.id ? 'en curso' : p.cerradoEn ? 'cerrado' : undefined,
            }))}
            alElegir={setPeriodoId}
          />
        )}
      </View>

      {/* Solo asoma cuando hay algo sin enviar. */}
      {totalPendientes > 0 && (
        <View style={[estilos.guardar, { borderColor: c.outlineVariant, backgroundColor: c.surface }]}>
          <Texto tono="variante" style={{ flex: 1, fontSize: 12, lineHeight: 16 }}>
            {totalPendientes === 1 ? '1 nota sin guardar' : `${totalPendientes} notas sin guardar`} · se conservan en
            este teléfono hasta que las guardes.
          </Texto>
          <Boton
            rotulo={guardar.enCurso ? 'Guardando…' : 'Guardar'}
            cargando={guardar.enCurso}
            onPress={() => void guardar.ejecutar()}
          />
        </View>
      )}
      {guardar.error && (
        <Texto style={{ fontFamily: FUENTE.media, fontSize: 12, color: c.error }}>{mensajeAmable(guardar.error)}</Texto>
      )}

      {(cargando && filas.length === 0) || releyendo ? (
        <MatrizEsqueleto competencias={Math.max(competencias.length, 1)} />
      ) : (
        <MatrizNotas
          key={`${curso.id}/${periodo?.id ?? ''}`}
          datos={{ competencias, filas, pendientes: grupoPendiente, tareas }}
          bimestreCerrado={bimestreCerrado}
          cambiandoTareas={tareasEnPromedio.enCurso}
          ocupado={estructura.enCurso}
          alEscribir={escribirBorrador}
          alAccionesCompetencia={k =>
            abrirColumna({ tipo: 'competencia', id: k.id, label: k.label, criterios: k.criterios.length })
          }
          alAccionesCriterio={(cr: Criterio) => abrirColumna({ tipo: 'criterio', id: cr.id, label: cr.label })}
          alAgregarCompetencia={agregarCompetencia}
          alAgregarCriterio={agregarCriterio}
          alCambiarTareas={incluir => void tareasEnPromedio.ejecutar(incluir)}
          pieExtra={
            <>
              {estructura.error && (
                <Texto style={{ fontFamily: FUENTE.media, fontSize: 11, color: c.error }}>
                  {mensajeAmable(estructura.error)}
                </Texto>
              )}
              {tareasEnPromedio.error && (
                <Texto style={{ fontFamily: FUENTE.media, fontSize: 11, color: c.error }}>
                  {mensajeAmable(tareasEnPromedio.error)}
                </Texto>
              )}
            </>
          }
        />
      )}

      <ConfirmacionOtp abierto={otpAbierto} alCerrar={() => setOtpAbierto(false)} alConfirmar={guardarConfirmado} />

      <Hoja
        visible={columna !== null}
        alCerrar={() => !estructura.enCurso && setColumna(null)}
        titulo={
          modo === 'baja'
            ? columna?.tipo === 'competencia'
              ? '¿Eliminar la competencia?'
              : '¿Eliminar el criterio?'
            : modo === 'renombrar'
              ? 'Nombre de la columna'
              : columna?.label
        }
      >
        {columna && modo === 'acciones' && (
          <>
            <Opcion icono={Pencil} rotulo="Renombrar" alPulsar={() => setModo('renombrar')} />
            {columna.tipo === 'competencia' && (
              <Opcion icono={Plus} rotulo="Añadir un criterio" alPulsar={() => agregarCriterio(columna.id)} />
            )}
            <Opcion icono={Trash2} rotulo="Eliminar" peligro alPulsar={() => setModo('baja')} />
          </>
        )}
        {columna && modo === 'renombrar' && (
          <View style={estilos.hoja}>
            <CampoMaterial
              value={nombre}
              onChangeText={setNombre}
              autoFocus
              selectTextOnFocus
              maxLength={columna.tipo === 'competencia' ? 200 : 120}
              accessibilityLabel={`Nombre de la columna ${columna.label}`}
              onSubmitEditing={renombrar}
              returnKeyType="done"
            />
            <View style={estilos.accionesHoja}>
              <BotonLector rotulo="Cancelar" alPulsar={() => setColumna(null)} />
              <BotonLector rotulo="Guardar" principal deshabilitado={!nombre.trim()} alPulsar={renombrar} />
            </View>
          </View>
        )}
        {columna && modo === 'baja' && (
          <View style={estilos.hoja}>
            <Texto tono="variante" style={{ lineHeight: 20 }}>
              Se quita <Texto style={{ fontFamily: FUENTE.seminegrita }}>«{columna.label}»</Texto> de la tabla
              {columna.tipo === 'competencia' && columna.criterios > 0 ? ` con sus ${columna.criterios} criterios` : ''}
              . Las notas registradas en {columna.tipo === 'competencia' ? 'esas columnas' : 'esa columna'} se pierden.
            </Texto>
            <View style={estilos.accionesHoja}>
              <BotonLector rotulo="Cancelar" deshabilitado={estructura.enCurso} alPulsar={() => setColumna(null)} />
              <BotonLector
                rotulo={estructura.enCurso ? 'Eliminando…' : 'Eliminar'}
                peligro
                Icono={Trash2}
                cargando={estructura.enCurso}
                alPulsar={confirmarBaja}
              />
            </View>
          </View>
        )}
      </Hoja>
    </SeccionAcademica>
  );
}

function Opcion({
  icono: Icono,
  rotulo,
  peligro = false,
  alPulsar,
}: {
  icono: LucideIcon;
  rotulo: string;
  peligro?: boolean;
  alPulsar: () => void;
}) {
  const { c } = useTema();
  const color = peligro ? c.error : c.onSurface;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={alPulsar}
      style={({ pressed }) => [
        estilos.opcion,
        pressed && { backgroundColor: peligro ? c.errorContainer : c.surfaceContainer },
      ]}
    >
      <Icono size={18} strokeWidth={1.75} color={color} />
      <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 15, color }}>{rotulo}</Texto>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  selectores: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  guardar: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 12, padding: 12 },
  hoja: { gap: 14, paddingBottom: 8 },
  accionesHoja: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  opcion: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
});
