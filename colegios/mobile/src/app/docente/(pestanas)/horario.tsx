import { useMemo, useState } from 'react';
import { router } from 'expo-router';
import { EstadoCarga } from '@/componentes/portal/EstadoCarga';
import { HorarioAgenda, useCargaProgresiva } from '@/componentes/portal/HorarioAgenda';
import { Encabezado, Pagina } from '@/componentes/portal/Pagina';
import { useRefrescoVisible } from '@/componentes/ui/Esqueleto';
import { Texto } from '@/componentes/ui/Texto';
import { diasConClase, franjaDe, horasSemanales, type Bloque } from '@/datos/alumno/horario';
import { useHorario } from '@/datos/docente';
import { rutaClase } from '@/datos/docente/rutas';
import { useFinDelAnioEscolar } from '@/datos/periodos';
import { FUENTE } from '@/tema/tema';
import { CabeceraPortal } from '@/componentes/portal/CabeceraPortal';
import { AccesoEscanerAsistencia } from '@/componentes/docente/AccesoEscanerAsistencia';

/**
 * «Mi horario» del docente (`HorarioPage`): el resumen de la semana y la
 * agenda de clases por día, con el aula de cada una, del día elegido al final
 * del año. Como en la web, sin asistencia: a los docentes no se les pasa lista.
 */
export default function Horario() {
  const hoy = useMemo(() => new Date(), []);
  const [fechaSeleccionada, setFechaSeleccionada] = useState(() => hoy);
  const finDelAnio = useFinDelAnioEscolar(hoy);
  const { bloques, cargando, refrescando, error, recargar } = useHorario();

  const primeraCarga = cargando && bloques.length === 0;
  const releyendo = useRefrescoVisible(refrescando);
  const carga = useCargaProgresiva(primeraCarga || releyendo);
  const cursos = new Set(bloques.filter((b) => b.tipo === 'clase').map((b) => b.asignacionId)).size;

  const abrirClase = (b: Bloque) => b.asignacionId && router.push(rutaClase(b.asignacionId));

  return (
    <Pagina migas={{ actual: 'Mi Horario' }} alRecargar={recargar} propsDesplazable={carga.props}
      cabecera={<CabeceraPortal inicio="/docente" titulo="Mi Horario" derecha={<AccesoEscanerAsistencia />} />}>
      <Encabezado titulo="Mi horario" bajada="Elige un día para ver tus clases. Toca una tarjeta para entrar a su material." />

      {error && <EstadoCarga cargando={false} error={error} recargar={recargar} que="tu horario" />}

      {/* La franja y los días salen de sus propias clases. Va antes de la
          agenda: la agenda sigue hasta el final del año. */}
      {!primeraCarga && (
        <Texto tono="variante" style={{ fontFamily: FUENTE.media, fontSize: 11, lineHeight: 16 }}>
          {cursos} cursos · {horasSemanales(bloques)} horas semanales · {diasConClase(bloques)} {franjaDe(bloques)}
        </Texto>
      )}

      <HorarioAgenda
        bloques={bloques}
        hoy={hoy}
        hasta={finDelAnio}
        fechaSeleccionada={fechaSeleccionada}
        alElegirFecha={setFechaSeleccionada}
        alPulsarClase={abrirClase}
        cargando={primeraCarga || releyendo}
        carga={carga}
      />
    </Pagina>
  );
}
