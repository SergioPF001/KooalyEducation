import { use, type ComponentProps } from 'react';
import { View } from 'react-native';
import { Pagina } from './Pagina';
import { useRefrescoAcademico } from '@/componentes/alumno/RefrescoAcademico';
import { ContextoIntegrado } from './contextoDiseno';

export function SeccionAcademica(props: ComponentProps<typeof Pagina>) {
  const integrado = use(ContextoIntegrado);
  useRefrescoAcademico(props.alRecargar ?? (() => {}));
  return integrado ? <View style={{ gap: 24, paddingTop: 20 }}>{props.children}</View> : <Pagina {...props} />;
}
