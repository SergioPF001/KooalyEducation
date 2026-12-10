import { Injectable } from '@nestjs/common';
import { DependenciaCaida } from '../../../shared/common/errores/errores-dominio';
import { AppConfig } from '../../../shared/config/config.module';

/** Un turno de la conversación, tal como se le pasa al modelo. */
export interface TurnoIA {
  rol: 'usuario' | 'asistente';
  texto: string;
}

/**
 * Una consulta que el modelo puede pedir: su declaración (nombre, para qué
 * sirve y sus parámetros, en el formato de Gemini) y quién la responde. La
 * responde el servidor, con la sesión de quien pregunta.
 */
export interface HerramientaIA {
  declaracion: {
    name: string;
    description: string;
    parameters?: Record<string, unknown>;
  };
  ejecutar: (args: Record<string, unknown>) => Promise<unknown>;
}

/**
 * Por qué Nexa no pudo responder. Va en `detalles.causa` del error para que
 * el portal muestre el motivo concreto:
 *  · sin_configurar — el servidor no tiene la clave de Gemini;
 *  · rechazado      — Gemini rechazó la clave, el modelo o la pregunta;
 *  · saturado       — Gemini está ocupado o se llegó al cupo gratuito;
 *  · tiempo_agotado — no respondió a tiempo;
 *  · sin_respuesta  — no se pudo conectar o la respuesta vino vacía o rota.
 */
export type CausaFalla =
  | 'sin_configurar'
  | 'rechazado'
  | 'saturado'
  | 'tiempo_agotado'
  | 'sin_respuesta';

const URL_API = 'https://generativelanguage.googleapis.com/v1beta/models';
const MAXIMO_TOKENS = 2048;
/** Lo más que espera a un modelo antes de pasar al siguiente. */
const ESPERA_POR_MODELO_MS = 25_000;
/** Lo más que espera, entre todos los intentos y consultas, quien pregunta. */
const PLAZO_TOTAL_MS = 60_000;
/** La pausa antes de cada reintento: el pico de demanda suele ser breve. */
const PAUSAS_MS = [600, 1500];
/** Cuántas veces puede pedir consultas antes de tener que contestar. */
const RONDAS_DE_CONSULTAS = 3;
/** Cuántas consultas atiende por vuelta, como mucho. */
const CONSULTAS_POR_RONDA = 4;
/** Lo más largo que puede ser el resultado de una consulta que va a Google. */
const RESULTADO_MAXIMO = 8_000;

const falla = (causa: CausaFalla) => new DependenciaCaida('Nexa', causa);

/**
 * Los filtros de contenido de Google, a su nivel medio: los portales los usan
 * menores de edad. Lo que bloquean recibe una negativa amable, no un error.
 */
const FILTROS = [
  'HARM_CATEGORY_HARASSMENT',
  'HARM_CATEGORY_HATE_SPEECH',
  'HARM_CATEGORY_SEXUALLY_EXPLICIT',
  'HARM_CATEGORY_DANGEROUS_CONTENT',
].map((category) => ({ category, threshold: 'BLOCK_MEDIUM_AND_ABOVE' }));

/** Lo que devuelve `responderJson` cuando Google bloqueó la pregunta. */
export const PREGUNTA_BLOQUEADA = { bloqueada: true } as const;

interface Parte {
  text?: string;
  functionCall?: { name: string; args?: Record<string, unknown> };
  [otra: string]: unknown;
}

interface CuerpoGemini {
  candidates?: {
    content?: { parts?: Parte[] };
    finishReason?: string;
  }[];
  promptFeedback?: { blockReason?: string };
}

/** Cómo terminó un intento con un modelo. */
type Intento =
  | { ok: true; partes: Parte[] }
  | { ok: true; bloqueada: true }
  | { ok: false; causa: CausaFalla; reintentable: boolean };

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** El texto de unas partes, si es el JSON de la respuesta final. */
function jsonDe(partes: Parte[]): unknown {
  const texto = partes
    .map((p) => p.text ?? '')
    .join('')
    .trim();
  if (!texto) return undefined;
  try {
    return JSON.parse(texto) as unknown;
  } catch {
    return undefined;
  }
}

/**
 * El resultado de una consulta, recortado para Google: listas de 40
 * elementos como mucho y, si aun así es muy largo, un aviso en su lugar.
 */
function recortar(valor: unknown, profundidad = 0): unknown {
  if (Array.isArray(valor)) {
    return valor.slice(0, 40).map((v) => recortar(v, profundidad + 1));
  }
  if (valor && typeof valor === 'object' && profundidad < 6) {
    return Object.fromEntries(
      Object.entries(valor).map(([k, v]) => [k, recortar(v, profundidad + 1)]),
    );
  }
  return valor;
}

/**
 * La llamada a Gemini, la IA de Google, con su nivel gratuito. Pide la
 * respuesta como JSON con un molde fijo: así el texto, si la pregunta es del
 * portal y las secciones a sugerir llegan separados y se pueden revisar.
 * Ningún dato interno —ni la clave, ni el cuerpo del error de Google— sale de
 * acá: solo la causa. Va con temperatura baja: Nexa no tiene que ser
 * creativa, sino precisa y fiel a sus reglas.
 *
 * Con herramientas, el modelo puede pedir consultas antes de contestar: el
 * servidor las responde y se las devuelve, hasta tres vueltas; en la última
 * ya no puede pedir más y tiene que contestar.
 *
 * El nivel gratuito es desparejo: el mismo modelo responde en 4 segundos o en
 * 40, y a veces dice que tiene demasiada demanda. Por eso, si un modelo está
 * ocupado, tarda demasiado o ya no existe, se prueba el siguiente de la lista
 * —el principal y sus respaldos—, con una pausa breve y dentro de un plazo
 * total. Una clave o una configuración rechazadas no se reintentan.
 */
@Injectable()
export class ClienteGemini {
  constructor(private readonly config: AppConfig) {}

  async responderJson(
    sistema: string,
    turnos: TurnoIA[],
    esquema: Record<string, unknown>,
    herramientas: HerramientaIA[] = [],
  ): Promise<unknown> {
    const clave = this.config.get('GEMINI_API_KEY');
    if (!clave) throw falla('sin_configurar');

    const contenidos: { role: string; parts: Parte[] }[] = turnos.map((t) => ({
      role: t.rol === 'asistente' ? 'model' : 'user',
      parts: [{ text: t.texto }],
    }));
    let modelos = [
      ...new Set([
        this.config.get('NEXA_MODELO'),
        ...this.config.get('NEXA_MODELOS_RESPALDO'),
      ]),
    ];
    const limite = Date.now() + PLAZO_TOTAL_MS;

    for (let ronda = 0; ; ronda++) {
      const ultima = ronda >= RONDAS_DE_CONSULTAS || !herramientas.length;
      const cuerpo = JSON.stringify({
        systemInstruction: { parts: [{ text: sistema }] },
        contents: contenidos,
        ...(herramientas.length
          ? {
              tools: [
                {
                  functionDeclarations: herramientas.map((h) => h.declaracion),
                },
              ],
              /* En la última vuelta ya no puede consultar: tiene que contestar. */
              toolConfig: {
                functionCallingConfig: { mode: ultima ? 'NONE' : 'AUTO' },
              },
            }
          : {}),
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema: esquema,
          temperature: 0.2,
          maxOutputTokens: MAXIMO_TOKENS,
        },
        safetySettings: FILTROS,
      });

      const { intento, modelo } = await this.conRespaldo(
        modelos,
        clave,
        cuerpo,
        limite,
      );
      if (!intento.ok) throw falla(intento.causa);
      if ('bloqueada' in intento) return PREGUNTA_BLOQUEADA;

      const llamadas = intento.partes.filter((p) => p.functionCall);
      if (!llamadas.length || ultima) {
        const valor = jsonDe(intento.partes);
        if (valor === undefined) throw falla('sin_respuesta');
        return valor;
      }

      /* Las vueltas siguientes van con el mismo modelo: las partes que
         devolvió (con su firma de razonamiento) solo las entiende él. */
      modelos = [modelo, ...modelos.filter((m) => m !== modelo)];
      contenidos.push({ role: 'model', parts: intento.partes });
      const respuestas = await Promise.all(
        llamadas.slice(0, CONSULTAS_POR_RONDA).map(async (p) => {
          const nombre = p.functionCall?.name ?? '';
          const herramienta = herramientas.find(
            (h) => h.declaracion.name === nombre,
          );
          let resultado: unknown;
          try {
            resultado = herramienta
              ? await herramienta.ejecutar(p.functionCall?.args ?? {})
              : { error: 'Esa consulta no existe.' };
          } catch {
            /* El motivo interno no va a Google: solo que no se pudo. */
            resultado = { error: 'No se pudo consultar ese dato.' };
          }
          let respuesta = recortar(resultado);
          if (JSON.stringify(respuesta).length > RESULTADO_MAXIMO) {
            respuesta = {
              aviso: 'Hay demasiados datos para mostrarlos todos.',
            };
          }
          return {
            functionResponse: {
              name: nombre,
              response:
                respuesta && typeof respuesta === 'object'
                  ? respuesta
                  : { resultado: respuesta },
            },
          };
        }),
      );
      contenidos.push({ role: 'user', parts: respuestas });
    }
  }

  /** Un pedido, con el modelo principal y, si falla, con sus respaldos. */
  private async conRespaldo(
    modelos: string[],
    clave: string,
    cuerpo: string,
    limite: number,
  ): Promise<{ intento: Intento; modelo: string }> {
    let ultimo: { intento: Intento; modelo: string } = {
      intento: { ok: false, causa: 'sin_respuesta', reintentable: true },
      modelo: modelos[0] ?? '',
    };
    for (const [i, modelo] of modelos.entries()) {
      if (i > 0) {
        await esperar(PAUSAS_MS[i - 1] ?? PAUSAS_MS[PAUSAS_MS.length - 1]);
      }
      const restante = limite - Date.now();
      if (restante < 3_000) break;
      const intento = await this.intentar(
        modelo,
        clave,
        cuerpo,
        Math.min(ESPERA_POR_MODELO_MS, restante),
      );
      ultimo = { intento, modelo };
      if (intento.ok || !intento.reintentable) return ultimo;
    }
    if (!ultimo.intento.ok) return ultimo;
    return {
      intento: { ok: false, causa: 'tiempo_agotado', reintentable: false },
      modelo: ultimo.modelo,
    };
  }

  /** Una llamada a un modelo, sin lanzar: dice si vale la pena seguir. */
  private async intentar(
    modelo: string,
    clave: string,
    cuerpo: string,
    esperaMs: number,
  ): Promise<Intento> {
    let respuesta: Response;
    try {
      respuesta = await fetch(
        `${URL_API}/${encodeURIComponent(modelo)}:generateContent`,
        {
          method: 'POST',
          /* La clave va en la cabecera y no en la dirección: así no queda en
             los registros de ningún proxy. */
          headers: {
            'content-type': 'application/json',
            'x-goog-api-key': clave,
          },
          body: cuerpo,
          signal: AbortSignal.timeout(esperaMs),
        },
      );
    } catch (e) {
      return {
        ok: false,
        causa:
          e instanceof Error && e.name === 'TimeoutError'
            ? 'tiempo_agotado'
            : 'sin_respuesta',
        reintentable: true,
      };
    }

    if (!respuesta.ok) {
      return {
        ok: false,
        causa: causaPorEstado(respuesta.status),
        /* Un modelo que ya no existe (404) también se salta: Google retira
           modelos y el respaldo sigue andando. */
        reintentable: respuesta.status === 404 || respuesta.status >= 429,
      };
    }

    const datos = (await respuesta
      .json()
      .catch(() => null)) as CuerpoGemini | null;
    /* Una pregunta que Google bloquea por su contenido no trae respuesta:
       no es una falla, Nexa la rechaza con amabilidad. */
    if (datos?.promptFeedback?.blockReason)
      return { ok: true, bloqueada: true };
    const candidato = datos?.candidates?.[0];
    if (
      candidato?.finishReason === 'SAFETY' ||
      candidato?.finishReason === 'PROHIBITED_CONTENT'
    ) {
      return { ok: true, bloqueada: true };
    }
    const partes = candidato?.content?.parts ?? [];
    /* Sirve si pide consultas o si trae el JSON de la respuesta; un JSON
       roto o vacío se trata como falla y se prueba otro modelo. */
    if (partes.some((p) => p.functionCall) || jsonDe(partes) !== undefined) {
      return { ok: true, partes };
    }
    return { ok: false, causa: 'sin_respuesta', reintentable: true };
  }
}

/** Qué significa cada estado de Gemini para quien está esperando. */
export function causaPorEstado(estado: number): CausaFalla {
  if (estado === 429 || estado === 503) return 'saturado';
  if (estado === 408 || estado === 504) return 'tiempo_agotado';
  if (estado >= 400 && estado < 500) return 'rechazado';
  return 'sin_respuesta';
}
