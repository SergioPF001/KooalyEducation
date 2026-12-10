import { StyleSheet, View } from 'react-native';
import { IdCard, Mail, School } from 'lucide-react-native';
import { EstadoCarga } from '@/componentes/portal/EstadoCarga';
import { Campo, SoloLectura, TarjetaApartado } from '@/componentes/portal/Formulario';
import { Pagina } from '@/componentes/portal/Pagina';
import { CambioContrasena, TarjetaSeguridad, TarjetaSesiones } from '@/componentes/portal/perfil/Seguridad';
import { useCuenta, usePerfilApoderado } from '@/datos/apoderado';

/**
 * «Mi perfil» del apoderado (`PerfilPage` de padres): la misma cabecera que
 * el alumno y el docente, con los estudiantes a cargo donde ellos ven su
 * aula o su cargo. Es de quien inició sesión: no depende del hijo elegido.
 */
export default function Perfil() {
  const cuenta = useCuenta();
  const { perfil, cargando, error, recargar } = usePerfilApoderado();
  const primeraCarga = cargando && !perfil;

  return (
    <Pagina migas={{ actual: 'Seguridad y acceso' }} atras bordeInferior alRecargar={recargar} contenido={estilos.contenido}>


      <View style={estilos.cuerpo}>
        <EstadoCarga cargando={cargando && !primeraCarga} error={error} recargar={recargar} que="tu perfil" />
        <>
            {/* Lo registra el colegio: de solo lectura. */}
            <TarjetaApartado titulo="Cuenta" subtitulo="Los registra el colegio. Si alguno está mal, avisá a la secretaría.">
              <Campo icono={Mail} etiqueta="Correo institucional">
                <SoloLectura>{perfil?.email ?? cuenta.email}</SoloLectura>
              </Campo>
              <Campo icono={IdCard} etiqueta="Código de apoderado">
                <SoloLectura>{primeraCarga ? '…' : (perfil?.codigo ?? '—')}</SoloLectura>
              </Campo>
              <Campo icono={School} etiqueta="Ocupación">
                <SoloLectura>{primeraCarga ? '…' : (perfil?.ocupacion ?? 'Sin ocupación registrada')}</SoloLectura>
              </Campo>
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
