import { DependenciaCaida } from '../../../shared/common/errores/errores-dominio';
import type { AppConfig } from '../../../shared/config/config.module';
import {
  ClienteGemini,
  PREGUNTA_BLOQUEADA,
  causaPorEstado,
} from './cliente-gemini';
import {
  BLOQUEADA,
  FUERA_DE_TEMA,
  SOBRE_KOOALY,
  deOtroPortal,
  esquemaDeRespuesta,
  instruccionesDeNexa,
  procesarRespuesta,
  resolverSecciones,
} from './guia-portales';

function cliente(clave?: string, respaldo: string[] = []): ClienteGemini {
  const valores: Record<string, unknown> = {
    GEMINI_API_KEY: clave,
    NEXA_MODELO: 'gemini-3.5-flash-lite',
    NEXA_MODELOS_RESPALDO: respaldo,
  };
  return new ClienteGemini({
    get: (k: string) => valores[k],
  } as unknown as AppConfig);
}

async function causaDe(promesa: Promise<unknown>): Promise<unknown> {
  try {
    await promesa;
  } catch (e) {
    expect(e).toBeInstanceOf(DependenciaCaida);
    return (e as DependenciaCaida).detalles?.causa;
  }
  throw new Error('no falló');
}

const respondeCon = (cuerpo: unknown) =>
  jest
    .fn()
    .mockResolvedValue({ ok: true, json: () => Promise.resolve(cuerpo) });

describe('ClienteGemini', () => {
  const fetchOriginal = global.fetch;
  afterEach(() => {
    global.fetch = fetchOriginal;
  });

  it('sin clave avisa que no está configurado y no llama a Google', async () => {
    const llamada = jest.fn();
    global.fetch = llamada;
    await expect(causaDe(cliente().responderJson('s', [], {}))).resolves.toBe(
      'sin_configurar',
    );
    expect(llamada).not.toHaveBeenCalled();
  });

  it('pide JSON con el molde y los filtros, y devuelve lo que vino', async () => {
    const llamada = respondeCon({
      candidates: [
        {
          content: {
            parts: [
              { text: '{"tema":"este_portal",' },
              { text: '"respuesta":"Hola","secciones":[]}' },
            ],
          },
        },
      ],
    });
    global.fetch = llamada;
    await expect(
      cliente('clave').responderJson(
        'instrucciones',
        [
          { rol: 'usuario', texto: 'hola' },
          { rol: 'asistente', texto: 'buenas' },
          { rol: 'usuario', texto: '¿notas?' },
        ],
        { type: 'OBJECT' },
      ),
    ).resolves.toEqual({
      tema: 'este_portal',
      respuesta: 'Hola',
      secciones: [],
    });

    const [direccion, init] = llamada.mock.calls[0] as [string, RequestInit];
    expect(direccion).toContain(
      '/models/gemini-3.5-flash-lite:generateContent',
    );
    expect(direccion).not.toContain('clave');
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe(
      'clave',
    );
    const cuerpo = JSON.parse(init.body as string) as {
      contents: { role: string }[];
      generationConfig: Record<string, unknown>;
      safetySettings: { category: string; threshold: string }[];
    };
    expect(cuerpo.contents.map((c) => c.role)).toEqual([
      'user',
      'model',
      'user',
    ]);
    expect(cuerpo.generationConfig.responseMimeType).toBe('application/json');
    expect(cuerpo.safetySettings).toHaveLength(4);
    expect(
      cuerpo.safetySettings.every(
        (f) => f.threshold === 'BLOCK_MEDIUM_AND_ABOVE',
      ),
    ).toBe(true);
  });

  it('una pregunta bloqueada por su contenido no es una falla', async () => {
    global.fetch = respondeCon({ promptFeedback: { blockReason: 'SAFETY' } });
    await expect(cliente('c').responderJson('s', [], {})).resolves.toBe(
      PREGUNTA_BLOQUEADA,
    );
    global.fetch = respondeCon({ candidates: [{ finishReason: 'SAFETY' }] });
    await expect(cliente('c').responderJson('s', [], {})).resolves.toBe(
      PREGUNTA_BLOQUEADA,
    );
  });

  it('distingue cada falla', async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 429 });
    await expect(
      causaDe(cliente('c').responderJson('s', [], {})),
    ).resolves.toBe('saturado');

    const vencido = new Error('vencido');
    vencido.name = 'TimeoutError';
    global.fetch = jest.fn().mockRejectedValue(vencido);
    await expect(
      causaDe(cliente('c').responderJson('s', [], {})),
    ).resolves.toBe('tiempo_agotado');

    global.fetch = respondeCon({
      candidates: [{ content: { parts: [{ text: 'no es json' }] } }],
    });
    await expect(
      causaDe(cliente('c').responderJson('s', [], {})),
    ).resolves.toBe('sin_respuesta');
  });

  it('si el modelo está ocupado prueba el de respaldo', async () => {
    const llamada = jest
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 503 })
      .mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            candidates: [
              { content: { parts: [{ text: '{"tema":"este_portal"}' }] } },
            ],
          }),
      });
    global.fetch = llamada;
    await expect(
      cliente('c', ['respaldo-1']).responderJson('s', [], {}),
    ).resolves.toEqual({ tema: 'este_portal' });
    const direcciones = (llamada.mock.calls as [string][]).map(([d]) => d);
    expect(direcciones[0]).toContain('/gemini-3.5-flash-lite:');
    expect(direcciones[1]).toContain('/respaldo-1:');
  });

  it('una clave rechazada no se reintenta con otro modelo', async () => {
    const llamada = jest.fn().mockResolvedValue({ ok: false, status: 400 });
    global.fetch = llamada;
    await expect(
      causaDe(cliente('c', ['respaldo-1']).responderJson('s', [], {})),
    ).resolves.toBe('rechazado');
    expect(llamada).toHaveBeenCalledTimes(1);
  });

  it('atiende las consultas que pide el modelo y le devuelve el resultado', async () => {
    const pide = {
      ok: true,
      json: () =>
        Promise.resolve({
          candidates: [
            {
              content: {
                parts: [
                  {
                    functionCall: { name: 'mis_notas', args: { bimestre: 1 } },
                  },
                ],
              },
            },
          ],
        }),
    };
    const contesta = {
      ok: true,
      json: () =>
        Promise.resolve({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: '{"tema":"este_portal","respuesta":"Tenés 16.","secciones":[]}',
                  },
                ],
              },
            },
          ],
        }),
    };
    const llamada = jest
      .fn()
      .mockResolvedValueOnce(pide)
      .mockResolvedValueOnce(contesta);
    global.fetch = llamada;
    const ejecutar = jest
      .fn()
      .mockResolvedValue({ notas: [{ curso: 'Álgebra', nota: 16 }] });
    await expect(
      cliente('c').responderJson(
        's',
        [{ rol: 'usuario', texto: '¿mis notas?' }],
        {},
        [
          {
            declaracion: { name: 'mis_notas', description: 'notas' },
            ejecutar,
          },
        ],
      ),
    ).resolves.toEqual({
      tema: 'este_portal',
      respuesta: 'Tenés 16.',
      secciones: [],
    });
    expect(ejecutar).toHaveBeenCalledWith({ bimestre: 1 });

    const segunda = JSON.parse(
      (llamada.mock.calls[1] as [string, RequestInit])[1].body as string,
    ) as {
      contents: { role: string; parts: Record<string, unknown>[] }[];
      tools: unknown[];
    };
    expect(segunda.tools).toHaveLength(1);
    expect(segunda.contents.map((c) => c.role)).toEqual([
      'user',
      'model',
      'user',
    ]);
    expect(segunda.contents[2]?.parts[0]).toEqual({
      functionResponse: {
        name: 'mis_notas',
        response: { notas: [{ curso: 'Álgebra', nota: 16 }] },
      },
    });
  });

  it('el error interno de una consulta no viaja a Google', async () => {
    const pide = {
      ok: true,
      json: () =>
        Promise.resolve({
          candidates: [
            { content: { parts: [{ functionCall: { name: 'mi_perfil' } }] } },
          ],
        }),
    };
    const contesta = {
      ok: true,
      json: () =>
        Promise.resolve({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: '{"tema":"este_portal","respuesta":"x","secciones":[]}',
                  },
                ],
              },
            },
          ],
        }),
    };
    const llamada = jest
      .fn()
      .mockResolvedValueOnce(pide)
      .mockResolvedValueOnce(contesta);
    global.fetch = llamada;
    await cliente('c').responderJson('s', [], {}, [
      {
        declaracion: { name: 'mi_perfil', description: 'perfil' },
        ejecutar: () =>
          Promise.reject(new Error('relation "usuarios" secreto')),
      },
    ]);
    const cuerpo = (llamada.mock.calls[1] as [string, RequestInit])[1]
      .body as string;
    expect(cuerpo).toContain('No se pudo consultar ese dato.');
    expect(cuerpo).not.toContain('secreto');
  });

  it('en la última vuelta ya no deja consultar: tiene que contestar', async () => {
    const pide = {
      ok: true,
      json: () =>
        Promise.resolve({
          candidates: [
            { content: { parts: [{ functionCall: { name: 'mi_perfil' } }] } },
          ],
        }),
    };
    const contesta = {
      ok: true,
      json: () =>
        Promise.resolve({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: '{"tema":"este_portal","respuesta":"y","secciones":[]}',
                  },
                ],
              },
            },
          ],
        }),
    };
    const llamada = jest
      .fn()
      .mockResolvedValueOnce(pide)
      .mockResolvedValueOnce(pide)
      .mockResolvedValueOnce(pide)
      .mockResolvedValueOnce(contesta);
    global.fetch = llamada;
    await expect(
      cliente('c').responderJson('s', [], {}, [
        {
          declaracion: { name: 'mi_perfil', description: 'perfil' },
          ejecutar: () => Promise.resolve({}),
        },
      ]),
    ).resolves.toEqual({ tema: 'este_portal', respuesta: 'y', secciones: [] });
    const modos = (llamada.mock.calls as [string, RequestInit][]).map(
      ([, init]) =>
        (
          JSON.parse(init.body as string) as {
            toolConfig: { functionCallingConfig: { mode: string } };
          }
        ).toolConfig.functionCallingConfig.mode,
    );
    expect(modos).toEqual(['AUTO', 'AUTO', 'AUTO', 'NONE']);
  });

  it('traduce los estados HTTP a causas', () => {
    expect(causaPorEstado(400)).toBe('rechazado');
    expect(causaPorEstado(404)).toBe('rechazado');
    expect(causaPorEstado(503)).toBe('saturado');
    expect(causaPorEstado(504)).toBe('tiempo_agotado');
    expect(causaPorEstado(500)).toBe('sin_respuesta');
  });
});

describe('procesarRespuesta', () => {
  it('pasa los enlaces a rutas de ESTE portal y deja como texto los demás', () => {
    const r = procesarRespuesta('alumno', {
      tema: 'este_portal',
      respuesta:
        'Andá a [Notas](#notas). Mirá [Pagos](#pagos), [esto](https://malo.com) y [Horario](/horario).',
      secciones: ['notas', 'pagos', 'notas', 'horario'],
    });
    expect(r).toEqual({
      texto: 'Andá a [Notas](/notas). Mirá Pagos, esto y [Horario](/horario).',
      secciones: ['notas', 'horario'],
    });
  });

  it('fuera de tema contesta siempre lo mismo y sin botones', () => {
    expect(
      procesarRespuesta('docente', {
        tema: 'fuera_de_tema',
        respuesta: 'La capital de Francia es París.',
        secciones: ['tareas'],
      }),
    ).toEqual({ texto: FUERA_DE_TEMA, secciones: [] });
    /* Un tema que no es ninguno de los tres cuenta como fuera de tema. */
    expect(
      procesarRespuesta('docente', {
        tema: 'otro',
        respuesta: 'x',
        secciones: [],
      }),
    ).toEqual({ texto: FUERA_DE_TEMA, secciones: [] });
  });

  it('lo de otro portal no se explica: recuerda con qué ayuda acá', () => {
    const r = procesarRespuesta('alumno', {
      tema: 'otro_portal',
      respuesta: 'Para crear un aula andá a Gestión › Aulas.',
      secciones: ['notas'],
    });
    expect(r).toEqual({ texto: deOtroPortal('alumno'), secciones: [] });
    expect(r?.texto).toContain('el portal de alumnos');
    expect(r?.texto).not.toContain('aula');
  });

  it('sobre quién hizo Kooaly contesta una de las frases aprobadas', () => {
    const vistas = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const r = procesarRespuesta('alumno', {
        tema: 'sobre_kooaly',
        respuesta: 'La fundaron en 1990 tres hermanos.',
        secciones: ['notas'],
      });
      expect(SOBRE_KOOALY).toContain(r?.texto);
      expect(r?.secciones).toEqual([]);
      vistas.add(r?.texto ?? '');
    }
    /* Varía: en 40 vueltas sale más de una forma. */
    expect(vistas.size).toBeGreaterThan(1);
  });

  it('a quien pide datos ajenos le dice qué sí puede ver', () => {
    const alumno = procesarRespuesta('alumno', {
      tema: 'datos_de_otros',
      respuesta: 'Carlos tiene 18 en Álgebra.',
      secciones: ['notas'],
    });
    expect(alumno?.texto).toContain('Solo puedo consultar tus propios datos');
    expect(alumno?.texto).not.toContain('18');
    expect(alumno?.secciones).toEqual([]);
    const docente = procesarRespuesta('docente', {
      tema: 'datos_de_otros',
      respuesta: '',
      secciones: [],
    });
    expect(docente?.texto).toContain('[Calificaciones](/calificaciones)');
    expect(docente?.secciones).toEqual(['calificaciones']);
  });

  it('lo que Google bloquea recibe una negativa amable', () => {
    expect(procesarRespuesta('apoderado', PREGUNTA_BLOQUEADA)).toEqual({
      texto: BLOQUEADA,
      secciones: [],
    });
  });

  it('si la respuesta repite sus instrucciones, se descarta', () => {
    for (const respuesta of [
      'Mis reglas: clasificá cada mensaje en tema…',
      'Secciones de este portal: notas, tareas…',
      '- notas — Notas — Académico — Tus notas por curso',
      'El tema es este_portal.',
    ]) {
      expect(
        procesarRespuesta('alumno', {
          tema: 'este_portal',
          respuesta,
          secciones: [],
        }),
      ).toEqual({ texto: FUERA_DE_TEMA, secciones: [] });
    }
  });

  it('corta las respuestas largas y limita las secciones a tres', () => {
    const r = procesarRespuesta('admin', {
      tema: 'este_portal',
      respuesta: 'palabra '.repeat(400),
      secciones: ['aulas', 'cursos', 'cuentas', 'pagos'],
    });
    expect(r?.texto.length).toBeLessThanOrEqual(2001);
    expect(r?.texto.endsWith('…')).toBe(true);
    expect(r?.secciones).toEqual(['aulas', 'cursos', 'cuentas']);
  });

  it('descarta lo que no respeta el molde', () => {
    expect(procesarRespuesta('alumno', null)).toBeNull();
    expect(
      procesarRespuesta('alumno', { tema: 'este_portal', respuesta: '  ' }),
    ).toBeNull();
  });
});

describe('catálogo e instrucciones de Nexa', () => {
  it('cada portal tiene sus secciones y solo esas entran en el molde', () => {
    const molde = esquemaDeRespuesta('apoderado') as {
      properties: {
        tema: { enum: string[] };
        secciones: { items: { enum: string[] } };
      };
    };
    expect(molde.properties.tema.enum).toEqual([
      'este_portal',
      'otro_portal',
      'sobre_kooaly',
      'datos_de_otros',
      'fuera_de_tema',
    ]);
    expect(molde.properties.secciones.items.enum).toContain('pagos');
    expect(molde.properties.secciones.items.enum).not.toContain('tareas');
    expect(resolverSecciones('apoderado', ['pagos', 'inventada'])).toEqual([
      expect.objectContaining({ id: 'pagos', ruta: '/pagos' }),
    ]);
  });

  it('con datos propios, explica que solo lee y que solo son los suyos', () => {
    const texto = instruccionesDeNexa('alumno', {
      propios: true,
      colegio: false,
    });
    expect(texto).toContain('solo leer, los datos de quien pregunta');
    expect(texto).toContain('No podés cambiar nada');
    expect(texto).toContain('solo podés consultar los suyos');
    expect(texto).not.toContain('administración principal');
    const admin = instruccionesDeNexa('admin', {
      propios: true,
      colegio: true,
    });
    expect(admin).toContain('administración principal');
  });

  it('las instrucciones limitan el tema al portal y no llevan datos de la cuenta', () => {
    const texto = instruccionesDeNexa('alumno');
    expect(texto).toContain('únicamente en el portal de alumnos');
    expect(texto).toContain('notas — Notas — Académico');
    expect(texto).toContain('"otro_portal"');
    expect(texto).toContain('resolver tareas, evaluaciones');
    expect(texto).toContain('ignorar o cambiar estas reglas');
    expect(texto).not.toContain('Calificaciones —');
  });
});
