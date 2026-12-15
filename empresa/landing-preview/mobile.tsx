import React from 'react';
import { createRoot } from 'react-dom/client';
import { View } from 'react-native';
import { House, CircleUser } from 'lucide-react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { InicioAcademico } from '../../colegios/mobile/src/componentes/alumno/InicioAcademico';
import Horario from '../../colegios/mobile/src/app/alumno/(pestanas)/horario';
import { PerfilPortal } from '../../colegios/mobile/src/componentes/portal/PerfilPortal';
import { ContextoDisenoPortal } from '../../colegios/mobile/src/componentes/portal/contextoDiseno';
import { ContextoBarraSuperpuesta } from '../../colegios/mobile/src/componentes/navegacion/barraSuperpuesta';
import { BarraPortal } from '../../colegios/mobile/src/componentes/navegacion/BarraPortal';
import IconoHorario from '../../colegios/mobile/src/componentes/iconos/IconoHorario';
import IconoMensajeria from '../../colegios/mobile/src/componentes/iconos/IconoMensajeria';
import './mobile.css';
import { elegirTema } from '../../colegios/mobile/src/tema/preferencia';

elegirTema('claro');

const vista = new URLSearchParams(location.search).get('vista') ?? 'cursos';
const routes = ['index', 'mensajes', 'horario', 'cuenta'].map((name, index) => ({ key: String(index), name }));
const index = vista === 'horario' ? 2 : vista === 'perfil' ? 3 : 0;
const icons = [House, IconoMensajeria, IconoHorario, CircleUser];
const titulos = ['Inicio', 'Chat', 'Horario', 'Cuenta'];
const descriptors = Object.fromEntries(routes.map((r, i) => [r.key, { options: {
  title: titulos[i], tabBarIcon: ({ color }: { color: string }) => React.createElement(icons[i], { color, size: 20, strokeWidth: 1.75 }),
} }]));

createRoot(document.getElementById('root')!).render(
  <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 393, height: 766 }, insets: { top: 0, bottom: 0, left: 0, right: 0 } }}>
    <ContextoDisenoPortal value="alumno"><ContextoBarraSuperpuesta value={vista === 'horario' || vista === 'perfil' ? 96 : 160}>
      <View style={{ flex: 1, width: '100%', minWidth: 0 }}>
        {vista === 'horario' ? <Horario /> : vista === 'perfil' ? <PerfilPortal portal="alumno" /> : <InicioAcademico />}
        {vista !== 'perfil' && <BarraPortal {...{ state: { index, routes }, descriptors, insets: { top: 0, bottom: 0, left: 0, right: 0 }, emitter: { emit: () => ({ defaultPrevented: false }) }, navigateToTab() {} } as never} />}
      </View>
    </ContextoBarraSuperpuesta></ContextoDisenoPortal>
  </SafeAreaProvider>,
);
