import { Pressable, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { BookOpen, ClipboardCheck, Clock, FileText } from 'lucide-react-native';
import type { ErrorApi } from '@/api/errores';
import { TarjetaPieza, usePaletaCurso } from '@/componentes/curso/Temario';
import { Esqueleto, ZonaEsqueleto } from '@/componentes/ui/Esqueleto';
import { Texto } from '@/componentes/ui/Texto';
import { CabeceraPortal } from './CabeceraPortal';
import { Pagina } from './Pagina';
import { EstadoCarga } from './EstadoCarga';
import { EstadoVacio } from './EstadoVacio';

export interface FichaActividadSemanal {
  id: string;
  titulo: string;
  curso: string;
  tipo: string;
  fecha: string;
  ruta: Href;
  estado?: { texto: string; fondo: string; color: string };
}

/** La misma anatomía de tarjeta que el índice del curso, con un solo encabezado. */
export function ListaActividadesSemanales({
  portal,
  actividades,
  cargando,
  refrescando,
  error,
  alRecargar,
  todas,
}: {
  portal: 'alumno' | 'docente';
  actividades: FichaActividadSemanal[];
  cargando: boolean;
  refrescando: boolean;
  error: ErrorApi | null;
  alRecargar: () => void;
  todas: Href;
}) {
  const paleta = usePaletaCurso();
  return (
    <Pagina
      migas={{ actual: 'Actividades semanales' }}
      cabecera={<CabeceraPortal inicio={`/${portal}`} titulo="Actividades semanales" atras />}
      bordeInferior
      fondo={paleta.fondo}
      contenido={{ paddingHorizontal: 16, paddingTop: 12, gap: 12 }}
      alRecargar={alRecargar}
      recargando={refrescando}
    >
      <EstadoCarga cargando={false} error={error} recargar={alRecargar} que="las actividades" />
      {cargando ? (
        <ZonaEsqueleto que="las actividades">
          <View style={{ gap: 12 }}>
            {[0, 1, 2].map(i => (
              <View
                key={i}
                style={{
                  backgroundColor: paleta.tarjeta,
                  borderWidth: 1,
                  borderColor: paleta.borde,
                  borderRadius: 12,
                  padding: 16,
                  gap: 18,
                }}
              >
                <Esqueleto ancho="80%" alto={16} />
                <Esqueleto ancho="65%" alto={12} />
                <Esqueleto ancho="60%" alto={12} />
              </View>
            ))}
          </View>
        </ZonaEsqueleto>
      ) : actividades.length === 0 ? (
        <EstadoVacio
          titulo="No hay actividades esta semana"
          descripcion="Las próximas tareas y evaluaciones aparecerán aquí."
          compacto
        />
      ) : (
        actividades.map(a => (
          <TarjetaPieza
            key={a.id}
            titulo={a.titulo}
            icono={a.tipo === 'Evaluación' ? ClipboardCheck : FileText}
            estado={a.estado}
            detalles={[
              { icono: BookOpen, texto: a.curso },
              { icono: Clock, texto: `${a.tipo} · ${a.fecha}` },
            ]}
            alPulsar={() => router.push(a.ruta)}
          />
        ))
      )}
      <Pressable
        accessibilityRole="link"
        onPress={() => router.push(todas)}
        style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}
      >
        <Texto tono="principal">Ver todas las actividades</Texto>
      </Pressable>
    </Pagina>
  );
}
