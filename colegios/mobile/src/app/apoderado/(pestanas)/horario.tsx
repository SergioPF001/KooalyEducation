import { useMemo, useState } from 'react';
import { router } from 'expo-router';
import { EstadoCarga } from '@/componentes/portal/EstadoCarga';
import { HorarioAgenda, useCargaProgresiva } from '@/componentes/portal/HorarioAgenda';
import { Encabezado, Pagina } from '@/componentes/portal/Pagina';
import { useRefrescoVisible } from '@/componentes/ui/Esqueleto';
import { useHorarioDe } from '@/datos/apoderado';
import { useHijo } from '@/datos/apoderado/ContextoHijo';
import { rutaCursoHijo } from '@/datos/apoderado/rutas';
import type { Bloque } from '@/datos/alumno/horario';
import { useFinDelAnioEscolar } from '@/datos/periodos';

/**
 * «Horario» (`HorarioPage` de padres): la agenda del alumno, día por día y con
 * los mismos colores por curso, del día elegido al final del año.
 */
export default function Horario() {
  const hoy = useMemo(() => new Date(), []);
  const [fechaSeleccionada, setFechaSeleccionada] = useState(() => hoy);
  const finDelAnio = useFinDelAnioEscolar(hoy);
  const { hijoId, cargando: cargandoHijos } = useHijo();

  const { bloques, cargando, refrescando, error, recargar } = useHorarioDe(hijoId);

  /* Un cambio de hijo invalida el horario anterior: mientras llega el nuevo
     se ve el esqueleto, nunca la agenda del que se acaba de dejar. */
  const releyendo = useRefrescoVisible(refrescando);
  const enGris = cargandoHijos || cargando || releyendo;
  const carga = useCargaProgresiva(enGris);

  const abrirCurso = (b: Bloque) => b.asignacionId && router.push(rutaCursoHijo(b.asignacionId));

  return (
    <Pagina migas={{ actual: 'Mi Horario' }} alRecargar={recargar} propsDesplazable={carga.props}>
      <Encabezado
        titulo="Horario"
        bajada="La semana de cursada completa. Cada color representa un curso del estudiante; tocá una clase para ver su material."
      />

      {error && <EstadoCarga cargando={false} error={error} recargar={recargar} que="el horario" />}

      <HorarioAgenda
        bloques={bloques}
        hoy={hoy}
        hasta={finDelAnio}
        fechaSeleccionada={fechaSeleccionada}
        alElegirFecha={setFechaSeleccionada}
        alPulsarClase={abrirCurso}
        cargando={enGris}
        carga={carga}
      />
    </Pagina>
  );
}
