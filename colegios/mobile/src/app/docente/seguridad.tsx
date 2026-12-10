import { StyleSheet, View } from 'react-native';
import { BriefcaseBusiness, IdCard, Mail } from 'lucide-react-native';
import { EstadoCarga } from '@/componentes/portal/EstadoCarga';
import { Campo, SoloLectura, TarjetaApartado } from '@/componentes/portal/Formulario';
import { Pagina } from '@/componentes/portal/Pagina';
import { CambioContrasena, TarjetaSeguridad, TarjetaSesiones } from '@/componentes/portal/perfil/Seguridad';
import { useCuenta, useFichaDocente } from '@/datos/docente';

/**
 * «Mi perfil» del docente (`PerfilPage` de profesores): la misma cabecera
 * que el alumno, con el cargo y la tutoría donde el alumno ve su aula, y el
 * legajo del colegio en «Cuenta».
 */
export default function Perfil() {
  const cuenta = useCuenta();
  const { docencia, tutoria, datos, cargando, error, recargar } = useFichaDocente();
  /* Se pregunta por `datos`: los campos de `docencia` traen guiones por omisión. */
  const primeraCarga = cargando && !datos;

  return (
    <Pagina migas={{ actual: 'Seguridad y acceso' }} atras bordeInferior alRecargar={recargar} contenido={estilos.contenido}>


      <View style={estilos.cuerpo}>
        <EstadoCarga cargando={cargando && !primeraCarga} error={error} recargar={recargar} que="tu legajo" />
        <>
            {/* Como en el alumno, sin el teléfono de ejemplo de la web: los datos
                del legajo, de solo lectura, porque los registra el colegio. */}
            <TarjetaApartado titulo="Acceso" subtitulo="Los registra el colegio. Si alguno está mal, avisá a la secretaría.">
              <Campo icono={Mail} etiqueta="Correo">
                <SoloLectura>{cuenta.email}</SoloLectura>
              </Campo>
              <Campo icono={IdCard} etiqueta="Usuario">
                <SoloLectura>{primeraCarga ? '…' : docencia.codigo}</SoloLectura>
              </Campo>
              <Campo icono={BriefcaseBusiness} etiqueta="Especialidad">
                <SoloLectura>{primeraCarga ? '…' : docencia.especialidad}</SoloLectura>
              </Campo>
              <Campo icono={BriefcaseBusiness} etiqueta="Cargo">
                <SoloLectura>{primeraCarga ? '…' : docencia.cargo}</SoloLectura>
              </Campo>
              {tutoria.esTutor && <Campo icono={BriefcaseBusiness} etiqueta="Tutoría"><SoloLectura>{tutoria.grado} · {tutoria.seccion}</SoloLectura></Campo>}
            </TarjetaApartado>
            <CambioContrasena />
            <TarjetaSeguridad />
            <TarjetaSesiones />
        </>
      </View>
    </Pagina>
  );
}

const estilos = StyleSheet.create({
  contenido: { paddingTop: 24, gap: 0 },
  cuerpo: { gap: 24 },
});
