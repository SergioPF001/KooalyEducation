import { SvgXml } from 'react-native-svg';
import { useTema } from '@/tema/tema';
import { MARCA_EDUCACION_PROPORCION, MARCA_EDUCACION_XML } from './marcaEducacion.generado';

/**
 * La misma marca vectorial de la landing, con icono y «Kooaly Educación».
 * currentColor conserva el dibujo y lo adapta al tema del acceso.
 */
export function Logo({ alto = 40 }: { alto?: number }) {
  const { c } = useTema();
  return (
    <SvgXml
      xml={MARCA_EDUCACION_XML}
      color={c.onSurface}
      height={alto}
      width={alto * MARCA_EDUCACION_PROPORCION}
      accessibilityLabel="Kooaly Educación"
    />
  );
}
