import React from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { ContextoSesion } from '../../colegios/packages/api/src/sesion';
import { ContextoInstitucion } from '../../colegios/packages/api/src/institucion/contexto';
import Sidebar from '../../colegios/apps/portal-alumnos/src/components/layout/Sidebar';
import HomePage from '../../colegios/apps/portal-alumnos/src/pages/dashboard/HomePage';
import HorarioPage from '../../colegios/apps/portal-alumnos/src/pages/schedule/HorarioPage';
import NotasPage from '../../colegios/apps/portal-alumnos/src/pages/grades/NotasPage';
import PerfilPage from '../../colegios/apps/portal-alumnos/src/pages/profile/PerfilPage';
import { anuncio, perfil, usuario, actor } from './demo';
import './web.css';

const original = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const url = String(input);
  if (!url.includes('/api/v1/')) return original(input, init);
  if (url.includes('/archivos/demo-nexa')) return original(new URL('../../colegios/mobile/assets/nexa/nexa-icono-quieto.webp', import.meta.url));
  const data = url.includes('/mi-perfil') ? perfil : url.includes('/cartelera/vigentes') ? [anuncio] : url.includes('/encuesta') ? { abierta: false } : [];
  return new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } });
};
const view = new URLSearchParams(location.search).get('vista') ?? 'cursos';
const ruta = { cursos: '/home', horario: '/horario', notas: '/notas', perfil: '/perfil' }[view] ?? '/home';
const Pagina = { cursos: HomePage, horario: HorarioPage, notas: NotasPage, perfil: PerfilPage }[view] ?? HomePage;
document.documentElement.classList.remove('dark');
createRoot(document.getElementById('root')!).render(
  <ContextoSesion value={{ usuario, actor, comprobando: false, puede: () => true, salir: async () => {} } as never}>
    <ContextoInstitucion value={{ datos: null, logo: '/kooaly-mark.png', logoOscuro: null, cargando: false, bajandoLogo: false, bajandoLogoOscuro: false, recargar() {}, aplicar() {} } as never}>
      <MemoryRouter initialEntries={[ruta]}><div className="portal-shell flex h-screen overflow-hidden bg-background"><Sidebar /><div className="portal-content min-w-0 flex-1"><Pagina /></div></div></MemoryRouter>
    </ContextoInstitucion>
  </ContextoSesion>,
);
