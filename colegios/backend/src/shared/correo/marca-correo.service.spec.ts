import type { AppConfig } from '../config/config.module';
import type { BaseDeDatos } from '../database/base-de-datos';
import { CorreoTransaccionalService } from './correo-transaccional.service';
import {
  enSilueta,
  lineasDelPie,
  MarcaCorreoService,
  proporcionDe,
} from './marca-correo.service';
import { plantillaOtp } from './plantillas-otp';

const INSTITUCION = '00000000-0000-4000-8000-000000000002';
const marcaRoja =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 100"><rect x="0" y="0" width="400" height="100" fill="#d00"/></svg>';
const marcaAzul =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><circle cx="50" cy="50" r="40" fill="#00d"/></svg>';

function fila(svg: string | null) {
  return {
    nombre: 'Colegio San José',
    marca_sidebar_svg: svg,
    direccion_fiscal: 'Av. Los Olivos 123, Lima',
    pais: 'Perú',
    ruc: '20123456789',
    correo_soporte: 'soporte@sanjose.edu.pe',
    telefono_soporte: '01 555 1234',
  };
}

describe('MarcaCorreoService', () => {
  const uno = jest.fn();
  const servicio = () =>
    new MarcaCorreoService({ uno } as unknown as BaseDeDatos);

  beforeEach(() => uno.mockReset());

  it('lee la marca en cada envío: lo que cambió administración sale en el siguiente correo', async () => {
    const marcas = servicio();
    uno.mockResolvedValueOnce(fila(marcaRoja));
    const antes = await marcas.de(INSTITUCION);
    uno.mockResolvedValueOnce(fila(marcaAzul));
    const despues = await marcas.de(INSTITUCION);

    expect(uno).toHaveBeenCalledTimes(2);
    expect(antes.cabecera?.png).toBeTruthy();
    expect(despues.cabecera?.png).not.toBe(antes.cabecera?.png);
    /* 400×100 y 200×100: el ancho sigue la proporción de cada marca. */
    expect(antes.cabecera).toMatchObject({
      cid: 'marca-cabecera',
      alto: 34,
      ancho: 136,
    });
    expect(despues.cabecera).toMatchObject({ alto: 34, ancho: 68 });
    expect(despues.pie).toMatchObject({ cid: 'marca-pie', alto: 24 });
  });

  it('sin marca propia usa «Kooaly Educación», la misma de los portales', async () => {
    uno.mockResolvedValueOnce(fila(null));
    const marca = await servicio().de(INSTITUCION);
    expect(marca.nombre).toBe('Colegio San José');
    expect(marca.cabecera?.png.length).toBeGreaterThan(1000);
    expect(marca.pie?.png.length).toBeGreaterThan(1000);
  });

  it('una marca que no se puede dibujar deja el nombre en texto y no frena el correo', async () => {
    uno.mockResolvedValueOnce(fila('<svg><path d="no es un camino"'));
    const marca = await servicio().de(INSTITUCION);
    expect(marca.cabecera).toBeNull();
    expect(marca.pie).toBeNull();
    expect(marca.nombre).toBe('Colegio San José');
  });

  it('si la base falla usa el nombre de respaldo y la marca neutral', async () => {
    uno.mockRejectedValueOnce(new Error('sin conexión'));
    const marca = await servicio().de(INSTITUCION, 'Colegio Respaldo');
    expect(marca.nombre).toBe('Colegio Respaldo');
    expect(marca.cabecera).not.toBeNull();
  });

  it('arma el pie gris con la dirección, el contacto y los derechos', () => {
    expect(
      lineasDelPie(
        'Colegio San José',
        fila(null),
        new Date('2026-11-06T15:00:00Z'),
      ),
    ).toEqual([
      'Colegio San José, Av. Los Olivos 123, Lima, Perú. RUC 20123456789.',
      'Soporte: soporte@sanjose.edu.pe · 01 555 1234',
      '© 2026 Colegio San José. Todos los derechos reservados.',
      'Recibes este correo porque tienes una cuenta en el portal de Colegio San José.',
    ]);
    expect(
      lineasDelPie('Kooaly', null, new Date('2026-11-06T15:00:00Z')),
    ).toEqual([
      'Kooaly',
      '© 2026 Kooaly. Todos los derechos reservados.',
      'Recibes este correo porque tienes una cuenta en el portal de Kooaly.',
    ]);
  });

  it('calcula la proporción y pinta la silueta sin tocar la forma', () => {
    expect(proporcionDe(marcaRoja)).toBe(4);
    expect(proporcionDe('<svg width="300" height="60"></svg>')).toBe(5);
    const silueta = enSilueta(marcaRoja, '#a3a3a3');
    expect(silueta).toContain('flood-color="#a3a3a3"');
    expect(silueta).toContain('<rect');
    expect(silueta.endsWith('</g></svg>')).toBe(true);
  });
});

describe('Correo con la marca del colegio', () => {
  it('el código va en la caja con filo negro y las marcas enlazadas por CID', () => {
    const correo = plantillaOtp({
      destinatario: 'ana@colegio.test',
      nombre: 'Ana <b>',
      codigo: '097720',
      proposito: 'iniciar-sesion-mfa',
      expiraEnMinutos: 5,
      marca: {
        nombre: 'Colegio San José',
        cabecera: { cid: 'marca-cabecera', ancho: 136, alto: 34 },
        pie: { cid: 'marca-pie', ancho: 96, alto: 24 },
        lineasPie: ['© 2026 Colegio San José. Todos los derechos reservados.'],
      },
    });
    expect(correo.asunto).toBe('Tu código de verificación de Colegio San José');
    expect(correo.html).toContain('src="cid:marca-cabecera"');
    expect(correo.html).toContain('src="cid:marca-pie"');
    expect(correo.html).toContain('border-left:4px solid #111111');
    expect(correo.html).toContain('097720');
    expect(correo.html).toContain('Ana &lt;b&gt;');
    expect(correo.texto).toContain('097720');
    expect(correo.texto).toContain('© 2026 Colegio San José');
  });

  it('el envío adjunta las dos marcas que lee al momento', async () => {
    const send = jest
      .fn()
      .mockResolvedValue({ data: { id: 'x' }, error: null });
    const leerMarca = jest.fn().mockResolvedValue({
      nombre: 'Colegio San José',
      cabecera: {
        cid: 'marca-cabecera',
        archivo: 'marca-cabecera.png',
        png: 'AAA',
        ancho: 136,
        alto: 34,
      },
      pie: {
        cid: 'marca-pie',
        archivo: 'marca-pie.png',
        png: 'BBB',
        ancho: 96,
        alto: 24,
      },
      lineasPie: [],
    });
    const marcas = { de: leerMarca } as unknown as MarcaCorreoService;
    const config = {
      get: (clave: string) =>
        ({
          RESEND_ACTIVO: true,
          RESEND_API_KEY: 're_test',
          RESEND_FROM_NAME: 'Kooaly',
          RESEND_FROM_EMAIL: 'no-responder@kooaly.test',
        })[clave],
    } as unknown as AppConfig;
    const correo = new CorreoTransaccionalService(config, marcas);
    Object.assign(correo, { resend: { emails: { send } } });

    await correo.enviarOtp({
      destinatario: 'ana@colegio.test',
      nombre: 'Ana',
      institucionId: INSTITUCION,
      codigo: '097720',
      proposito: 'iniciar-sesion-mfa',
      expiraEnSegundos: 300,
    });

    expect(leerMarca).toHaveBeenCalledWith(INSTITUCION, undefined);
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        attachments: [
          {
            filename: 'marca-cabecera.png',
            content: 'AAA',
            contentId: 'marca-cabecera',
          },
          { filename: 'marca-pie.png', content: 'BBB', contentId: 'marca-pie' },
        ],
      }),
    );
  });
});
