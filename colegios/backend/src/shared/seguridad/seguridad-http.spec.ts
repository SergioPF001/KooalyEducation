import express, { json } from 'express';
import request from 'supertest';
import {
  entradaEstructuralValida,
  origenPermitido,
  origenPropioSinCookies,
  proteccionOrigen,
  validarEntradaHttp,
} from './seguridad-http';

const ORIGEN = 'https://colegio.example';
function aplicacion() {
  const app = express();
  app.use(proteccionOrigen([ORIGEN]));
  app.use(json({ limit: '1mb' }));
  app.use(validarEntradaHttp);
  app.all('/recurso', (req, res) =>
    res.json({ recibido: (req.body as unknown) ?? null }),
  );
  return app;
}

describe('Seguridad HTTP', () => {
  it.each([
    'null',
    'https://colegio.example.evil.test',
    'http://colegio.example',
    'https://evil.test',
  ])('no confía en %s', (origen) => {
    expect(origenPermitido(origen, [ORIGEN])).toBe(false);
  });
  it('admite el origen configurado exactamente', () =>
    expect(origenPermitido(ORIGEN, [ORIGEN])).toBe(true));
  it.each([
    ['http://192.168.1.50:3000', '192.168.1.50:3000'],
    ['https://api.colegio.example', 'api.colegio.example'],
    ['https://API.colegio.example', 'api.colegio.example'],
  ])('reconoce el Origin propio que manda React Native: %s', (origen, host) =>
    expect(origenPropioSinCookies(origen, host, undefined)).toBe(true),
  );
  it.each([
    ['https://evil.test', 'api.colegio.example', undefined],
    ['http://192.168.1.50:3000', '192.168.1.50:3001', undefined],
    ['http://192.168.1.50:3000', '192.168.1.50:3000', 'kooaly_at=secreto'],
    ['null', 'api.colegio.example', undefined],
    ['ftp://api.colegio.example', 'api.colegio.example', undefined],
    [undefined, 'api.colegio.example', undefined],
    ['https://api.colegio.example', undefined, undefined],
  ])('no confía en Origin %s con Host %s y cookie %s', (origen, host, cookie) =>
    expect(origenPropioSinCookies(origen, host, cookie)).toBe(false),
  );
  it('rechaza escritura CSRF desde otro sitio aunque lleve cookie', async () => {
    await request(aplicacion())
      .post('/recurso')
      .set('Origin', 'https://evil.test')
      .set('Cookie', 'kooaly_at=secreto')
      .send({})
      .expect(403);
  });
  it('rechaza cookie sin origen verificable; no confía en Host', async () => {
    await request(aplicacion())
      .post('/recurso')
      .set('Host', 'colegio.example')
      .set('Cookie', 'kooaly_rt=secreto')
      .send({})
      .expect(403);
  });
  it('acepta referencia de mismo origen y cookie', async () => {
    await request(aplicacion())
      .post('/recurso')
      .set('Referer', `${ORIGEN}/perfil`)
      .set('Cookie', 'kooaly_at=secreto')
      .send({})
      .expect(200);
  });
  it('acepta clientes sin cookies/origen (webhooks firmados y bearer)', async () => {
    await request(aplicacion())
      .post('/recurso')
      .send({ firmado: 'valor' })
      .expect(200);
  });
  it('rechaza pollution y parámetros duplicados', async () => {
    await request(aplicacion())
      .post('/recurso')
      .set('Content-Type', 'application/json')
      .send('{"__proto__":{"admin":true}}')
      .expect(400);
    await request(aplicacion())
      .get('/recurso?alumnoId=1&alumnoId=2')
      .expect(400);
  });
  it('no cambia contraseñas ni texto válido', async () => {
    const datos = {
      contrasena: ' A<&>!  ',
      contenido: '<p>Texto <b>permitido</b></p>',
    };
    const respuesta = await request(aplicacion())
      .post('/recurso')
      .set('Origin', ORIGEN)
      .send(datos)
      .expect(200);
    expect((respuesta.body as { recibido: unknown }).recibido).toEqual(datos);
  });
  it('acota profundidad, tamaño y tipos', () => {
    let profundo: unknown = 'x';
    for (let i = 0; i < 20; i++) profundo = { hijo: profundo };
    for (const valor of [
      profundo,
      { texto: 'x'.repeat(200001) },
      { texto: '\0' },
      { numero: Infinity },
      new Date(),
      { constructor: {} },
    ]) {
      expect(entradaEstructuralValida(valor)).toBe(false);
    }
  });
});
