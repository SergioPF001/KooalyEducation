import { anuncio, perfil, periodos } from './demo';
export const api = new Proxy({
  anunciosVigentes: async () => [anuncio],
  miPerfil: async () => perfil,
  anioActivo: async () => ({ anio: { id: '2026', tipoPeriodo: 'bimestre' }, periodos }),
}, { get: (obj, key) => obj[key as keyof typeof obj] ?? (async () => []) });
