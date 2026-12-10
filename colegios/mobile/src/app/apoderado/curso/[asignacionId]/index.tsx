import { CabeceraTemario } from '@/componentes/curso/CabeceraTemario';
import { usePaletaCurso } from '@/componentes/curso/Temario';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { CursoAjeno } from '@/componentes/apoderado/Curso';
import { FILTROS, Temario, type Filtro } from '@/componentes/curso/Temario';
import { EstadoCarga } from '@/componentes/portal/EstadoCarga';
import { Pagina } from '@/componentes/portal/Pagina';
import { PieNexa } from '@/componentes/nexa/PieNexa';
import { useCursoHijo } from '@/datos/apoderado/curso';
import { useRotuloPeriodo } from '@/datos/periodos';

/**
 * La portada del curso del hijo: la cabecera y el temario con sus filtros.
 * En la web el temario y el lector
 * van lado a lado; en el teléfono cada pieza se abre encima.
 */
export default function CursoHijo() {
  const paleta = usePaletaCurso();
  const { curso, cargando, error, recargar, noExiste } = useCursoHijo();
  const { singular } = useRotuloPeriodo();
  const [filtro, setFiltro] = useState<Filtro>('Contenido');

  /* El primer bimestre con lecciones se abre al cargar el temario. */
  const primero = curso.plan.find((i) => i.tipo === 'modulo' && i.modulo.lecciones.length > 0);

  if (noExiste) return <CursoAjeno />;

  return (
    <Pagina
      migas={{ grupos: ['Cursos'], actual: curso.titulo || 'Curso' }}
      cabecera={<CabeceraTemario inicio="/apoderado" titulo={curso.titulo || 'Curso'} pestanas={FILTROS} activa={filtro} alElegir={setFiltro} />}
      fondo={paleta.fondo}
      atras
      pie={<PieNexa />}
      alRecargar={recargar}
      contenido={estilos.contenido}
    >
      {error ? <EstadoCarga cargando={false} error={error} recargar={recargar} que="el curso" /> : null}

      <View style={estilos.caja}>
        <View style={estilos.lista}>
          <Temario
            curso={curso}
            filtro={filtro}
            periodo={singular}
            cargando={cargando}
            moduloInicialId={primero?.tipo === 'modulo' ? primero.modulo.id : undefined}
          />
        </View>
      </View>
    </Pagina>
  );
}

const estilos = StyleSheet.create({
  contenido: { paddingTop: 12, paddingHorizontal: 16, gap: 12 },
  caja: { gap: 12 },
  filtros: { borderBottomWidth: 1 },
  filtrosContenido: { gap: 8, paddingLeft: 16, paddingRight: 8, paddingVertical: 8 },
  chip: { borderRadius: 999, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 8 },
  lista: { gap: 12 },
});
