import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { CabeceraCurso } from '@/componentes/curso/Marco';
import { CabeceraTemario } from '@/componentes/curso/CabeceraTemario';
import { FILTROS, Temario, usePaletaCurso, type Filtro } from '@/componentes/curso/Temario';
import { EstadoCarga } from '@/componentes/portal/EstadoCarga';
import { EstadoVacio } from '@/componentes/portal/EstadoVacio';
import { Pagina } from '@/componentes/portal/Pagina';
import { PieNexa } from '@/componentes/nexa/PieNexa';
import { Texto } from '@/componentes/ui/Texto';
import { useContextoCurso } from '@/datos/alumno/ContextoCurso';
import { useRotuloPeriodo } from '@/datos/periodos';
import { FUENTE, useTema } from '@/tema/tema';

/**
 * La portada del curso (`CursoDetallePage` en el teléfono): la cabecera y el
 * temario con sus filtros. En la web el temario y el lector van lado a lado;
 * en el teléfono no caben, así que cada pieza se abre encima y «atrás» vuelve
 * aquí.
 */
export default function Curso() {
  const { c } = useTema();
  const paleta = usePaletaCurso();
  const { curso, cargando, error, recargar, noExiste } = useContextoCurso();
  const { singular } = useRotuloPeriodo();
  const [filtro, setFiltro] = useState<Filtro>('Contenido');

  /* El módulo de la lección en curso se abre al cargar el temario. */
  const actual = curso.plan.find(
    (i) => i.tipo === 'modulo' && i.modulo.lecciones.some((l) => l.estado === 'actual'),
  );

  if (noExiste) {
    return (
      <Pagina migas={{ grupos: ['Mis cursos'], actual: 'Curso' }} atras bordeInferior>
        <EstadoVacio
          titulo="No encontramos este curso"
          descripcion="Puede que ya no esté entre tus cursos o que el enlace no sea válido."
          accion="Ir al inicio"
          alAccion={() => router.replace('/alumno')}
        />
      </Pagina>
    );
  }

  return (
    <Pagina
      migas={{ grupos: ['Mis cursos'], actual: curso.titulo || 'Curso' }}
      atras
      pie={<PieNexa />}
      cabecera={
        <CabeceraTemario titulo={curso.titulo || 'Curso'} pestanas={FILTROS} activa={filtro} alElegir={setFiltro} />
      }
      fondo={paleta.fondo}
      alRecargar={recargar}
      contenido={estilos.contenido}
    >
      {error && <EstadoCarga cargando={false} error={error} recargar={recargar} que="el curso" />}
      <CabeceraCurso ocultarTitulo />

      <View style={estilos.caja}>
        <View style={estilos.lista}>
          <Temario
            curso={curso}
            filtro={filtro}
            periodo={singular}
            cargando={cargando}
            moduloInicialId={actual?.tipo === 'modulo' ? actual.modulo.id : undefined}
          />
        </View>
      </View>

      <View style={estilos.avance}>
        <Texto style={{ fontFamily: FUENTE.media, color: paleta.texto }}>{curso.progreso}% del material leído</Texto>
        <View style={[estilos.barra, { backgroundColor: paleta.borde }]}>
          <View style={[estilos.relleno, { width: `${curso.progreso}%`, backgroundColor: c.primary }]} />
        </View>
      </View>
    </Pagina>
  );
}

const estilos = StyleSheet.create({
  /* 12 entre la cabecera y la primera tarjeta, y entre tarjeta y tarjeta. */
  contenido: { paddingTop: 12, paddingHorizontal: 16, gap: 12 },
  caja: { gap: 12 },
  lista: { gap: 12 },
  avance: { gap: 8, paddingTop: 4 },
  barra: { height: 6, borderRadius: 3, overflow: 'hidden' },
  relleno: { height: '100%', borderRadius: 3 },
});
