import { verificarAccesoGoogle } from './google';

const CLIENTE = '123-abc.apps.googleusercontent.com';
const TOKEN = 'ya29.a0AfB_byC-token-de-prueba-1234567890';

/** Simula a Google: `tokeninfo` responde `info` y `userinfo` responde `perfil`. */
function google(
  info: Record<string, unknown> | null,
  perfil: Record<string, unknown> = { sub: '1098765', name: 'Rosa Quispe' },
) {
  return (url: string) =>
    Promise.resolve(
      url.includes('tokeninfo')
        ? new Response(JSON.stringify(info ?? { error: 'invalid_token' }), { status: info ? 200 : 400 })
        : new Response(JSON.stringify(perfil), { status: 200 }),
    );
}

const valido = {
  aud: CLIENTE,
  azp: CLIENTE,
  sub: '1098765',
  email: 'Directora@Colegio.edu.pe',
  email_verified: 'true',
  expires_in: '3500',
};

describe('verificarAccesoGoogle', () => {
  it('acepta un token emitido para nuestra app, con correo verificado', async () => {
    await expect(verificarAccesoGoogle(TOKEN, CLIENTE, google(valido))).resolves.toEqual({
      sub: '1098765',
      email: 'directora@colegio.edu.pe',
      nombre: 'Rosa Quispe',
    });
  });

  it('sigue sin nombre si el perfil no coincide o falla', async () => {
    const r = await verificarAccesoGoogle(TOKEN, CLIENTE, google(valido, { sub: 'otro', name: 'Intruso' }));
    expect(r.nombre).toBeNull();
  });

  it.each([
    ['emitido para otra aplicación', { ...valido, aud: 'otra-app', azp: 'otra-app' }],
    ['con azp de otra aplicación', { ...valido, azp: 'otra-app' }],
    ['vencido', { ...valido, expires_in: '0' }],
    ['con correo sin verificar', { ...valido, email_verified: 'false' }],
    ['sin correo', { ...valido, email: undefined }],
  ])('rechaza un token %s', async (_caso, info) => {
    await expect(verificarAccesoGoogle(TOKEN, CLIENTE, google(info))).rejects.toThrow();
  });

  it('rechaza un token que Google no reconoce o mal formado', async () => {
    await expect(verificarAccesoGoogle(TOKEN, CLIENTE, google(null))).rejects.toThrow();
    await expect(verificarAccesoGoogle('corto', CLIENTE, google(valido))).rejects.toThrow();
    await expect(
      verificarAccesoGoogle('x'.repeat(30) + '"><script>', CLIENTE, google(valido)),
    ).rejects.toThrow();
  });
});
