import { CabeceraTemario } from '@/componentes/curso/CabeceraTemario';
import { usePaletaCurso } from '@/componentes/curso/Temario';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { CabeceraClase, ClaseNoEncontrada } from '@/componentes/docente/MarcoClase';
import { FILTROS, TemarioDocente, type Filtro } from '@/componentes/docente/Temario';
import { EstadoCarga } from '@/componentes/portal/EstadoCarga';
import { Pagina } from '@/componentes/portal/Pagina';
import { PieNexa } from '@/componentes/nexa/PieNexa';
import { useClase } from '@/datos/docente/ContextoClase';

/**
 * La portada de la clase (`CursoMaterialPage` en el teléfono): la cabecera
 * con «Crear clase» y el temario con sus filtros. En la web el temario y el
 * lector van lado a lado; aquí cada pieza se abre encima y «atrás» vuelve.
 */
export default function Clase() {
  const paleta = usePaletaCurso();
  const { titulo, noExiste, plan, material } = useClase();
  const [filtro, setFiltro] = useState<Filtro>('Contenido');

  if (noExiste) return <ClaseNoEncontrada />;

  return (
    <Pagina
      migas={{ grupos: ['Mis clases'], actual: titulo || 'Clase' }}
      cabecera={
        <CabeceraTemario
          inicio="/docente"
          titulo={titulo || 'Curso'}
          pestanas={FILTROS}
          activa={filtro}
          alElegir={setFiltro}
          derecha={<CabeceraClase ocultarTitulo enCabecera />}
        />
      }
      fondo={paleta.fondo}
      atras
      pie={<PieNexa />}
      alRecargar={material.recargar}
      contenido={estilos.contenido}
    >
      {/* La primera carga la cuenta el esqueleto del temario; aquí van las recargas y los fallos. */}
      {((material.cargando && plan.length > 0) || material.error) && (
        <EstadoCarga
          cargando={material.cargando && plan.length > 0}
          error={material.error}
          recargar={material.recargar}
          que="el material del curso"
        />
      )}

      <View style={estilos.caja}>
        <View style={estilos.lista}>
          <TemarioDocente filtro={filtro} />
        </View>
      </View>
    </Pagina>
  );
}

const estilos = StyleSheet.create({
  contenido: { paddingTop: 12, paddingHorizontal: 16, gap: 12 },
  caja: { gap: 12 },
  lista: { gap: 12 },
});
