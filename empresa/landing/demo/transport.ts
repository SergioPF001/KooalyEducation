import { snapshot } from './state'
import { perfil, anuncio } from '../../landing-preview/demo'
const fetchStatic = window.fetch.bind(window)
/** Never forward an API request, cookie, uploaded file or write to a real server. */
window.fetch = async (input, init) => {
  const url = input instanceof Request ? input.url : String(input)
  if (!url.includes('/api/v1/')) return fetchStatic(input, init)
  if (url.includes('/archivos/material-demo')) return fetchStatic('/demo/funciones.pdf', { signal: init?.signal })
  if (url.includes('/archivos/demo-nexa')) return fetchStatic('/nexa-icono-quieto.webp', { signal: init?.signal })
  const { step, phase } = snapshot()
  const sent = step === 'task' && phase >= 3
  const entrega = sent ? { estado: 'entregada', texto: '', archivos: [{ id: 'material-demo', nombre: 'Mi práctica de funciones.pdf', bytes: 24576 }], intentos: [], intentosMax: 2, intentosUsados: 1, entregadoEn: '2026-11-08T15:26:00-05:00', criteriosCumplidos: [], nota: null, grupo: null, presentoYo: true } : null
  const data = url.includes('/mi-perfil') ? perfil : url.includes('/cartelera/vigentes') ? [anuncio] : url.includes('/entregas/mia/') ? entrega : url.includes('/entregas/grupo/') ? null : url.includes('/encuesta') ? { abierta: false } : null
  return new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } })
}
// The demo never opens external apps or acquires camera/microphone permissions.
window.open = () => {
  if (snapshot().step === 'live') window.dispatchEvent(new Event('kooaly:join-demo'))
  return null
}
// A narrated preview must not move the visitor's page or steal keyboard focus.
HTMLElement.prototype.focus = () => {}
