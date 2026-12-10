import { View } from 'react-native';
import { IdCard, Mail, Phone } from 'lucide-react-native';
import { CabeceraAlumno } from '@/componentes/alumno/CabeceraAlumno';
import { EstadoCarga } from '@/componentes/portal/EstadoCarga';
import { Campo, SoloLectura, TarjetaApartado } from '@/componentes/portal/Formulario';
import { Pagina } from '@/componentes/portal/Pagina';
import { CambioContrasena, TarjetaSeguridad, TarjetaSesiones } from '@/componentes/portal/perfil/Seguridad';
import { useCuenta, useFicha } from '@/datos/alumno';
import { useTema } from '@/tema/tema';

export default function Seguridad() {
  const cuenta = useCuenta();
  const ficha = useFicha();
  const { c } = useTema();
  const datos = ficha.datos;
  const primeraCarga = ficha.cargando && !datos;
  return (
    <Pagina
      migas={{ actual: 'Seguridad y acceso' }}
      fondo={c.surface}
      cabecera={<CabeceraAlumno titulo="Seguridad y acceso" atras />}
      bordeInferior
      alRecargar={ficha.recargar}
      contenido={{ paddingHorizontal: 20, paddingTop: 20 }}
    >
      <EstadoCarga cargando={ficha.cargando} error={ficha.error} recargar={ficha.recargar} que="tu ficha" />
      <View style={{ gap: 24 }}>
        <TarjetaApartado
          titulo="Acceso"
          subtitulo="Los registra el colegio. Si alguno está mal, avisá a la secretaría."
        >
          <Campo icono={Mail} etiqueta="Correo">
            <SoloLectura>{cuenta.email}</SoloLectura>
          </Campo>
          <Campo icono={Phone} etiqueta="Teléfono">
            <SoloLectura>{primeraCarga ? '…' : (datos?.telefono ?? 'Sin teléfono registrado')}</SoloLectura>
          </Campo>
          <Campo icono={IdCard} etiqueta="Usuario">
            <SoloLectura>{primeraCarga ? '…' : (datos?.codigo ?? '—')}</SoloLectura>
          </Campo>
        </TarjetaApartado>
        <CambioContrasena />
        <TarjetaSeguridad />
        <TarjetaSesiones />
      </View>
    </Pagina>
  );
}
