import { useMemo, useState } from 'react';
import { router } from 'expo-router';
import { EstadoCarga } from '@/componentes/portal/EstadoCarga';
import { HorarioAgenda, useCargaProgresiva } from '@/componentes/portal/HorarioAgenda';
import { Pagina } from '@/componentes/portal/Pagina';
import { CabeceraAlumno } from '@/componentes/alumno/CabeceraAlumno';
import { useRefrescoVisible } from '@/componentes/ui/Esqueleto';
import { useHorario } from '@/datos/alumno';
import type { Bloque } from '@/datos/alumno/horario';
import { rutaCurso } from '@/datos/alumno/rutas';
import { useFinDelAnioEscolar } from '@/datos/periodos';

/** «Mi horario»: agenda de cursos por día, del día elegido al final del año. */
export default function Horario() {
  const hoy = useMemo(() => new Date(), []);
  const [fechaSeleccionada, setFechaSeleccionada] = useState(() => hoy);
  const finDelAnio = useFinDelAnioEscolar(hoy);

  const { bloques, cargando, refrescando, error, recargar } = useHorario();

  const primeraCarga = cargando && bloques.length === 0;
  const releyendo = useRefrescoVisible(refrescando);
  const enGris = primeraCarga || releyendo;
  const carga = useCargaProgresiva(enGris);

  const abrirCurso = (b: Bloque) => b.asignacionId && router.push(rutaCurso(b.asignacionId));

  return (
    <Pagina
      migas={{ actual: 'Mi Horario' }}
      cabecera={<CabeceraAlumno titulo="Mi Horario" />}
      alRecargar={recargar}
      propsDesplazable={carga.props}
    >
      {error && <EstadoCarga cargando={false} error={error} recargar={recargar} que="tu horario" />}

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
