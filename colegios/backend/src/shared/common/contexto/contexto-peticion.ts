import { AsyncLocalStorage } from 'node:async_hooks';

/**
 * Contexto de la petición en curso.
 *
 * Existe para no arrastrar el actor por la firma de cada método hasta el
 * repositorio. Quien rellena `creado_por`, quien escribe la auditoría y quien
 * etiqueta las trazas necesitan saber quién actúa, y ninguno de los tres
 * debería obligar al caso de uso a pasárselo.
 *
 * Se lee, nunca se usa para decidir permisos: eso lo resuelven las políticas
 * con datos explícitos.
 */
export interface ContextoPeticion {
  /** Acompaña a los registros y viaja al cliente en la cabecera de respuesta. */
  readonly peticionId: string;
  /** Nulo en tareas de cola y arranque, donde no hay nadie autenticado. */
  readonly usuarioId: string | null;
  readonly institucionId: string | null;
  readonly ip: string | null;
  readonly agente: string | null;
}

const almacen = new AsyncLocalStorage<ContextoPeticion>();

/** Ejecuta `fn` con este contexto disponible en toda la cadena asíncrona. */
export function conContexto<T>(contexto: ContextoPeticion, fn: () => T): T {
  return almacen.run(contexto, fn);
}

/**
 * Rellena el actor una vez el guarda lo ha resuelto.
 *
 * El contexto se abre en middleware, antes de saber quién llama, así que esta
 * es la pieza que cierra el hueco. Muta el objeto del almacén en lugar de
 * abrir uno nuevo: `AsyncLocalStorage.run` crearía un ámbito que moriría al
 * volver, y el resto de la petición seguiría viendo el actor vacío.
 */
export function completarActor(usuarioId: string, institucionId: string): void {
  const actual = almacen.getStore();
  if (!actual) return;

  const mutable = actual as {
    -readonly [K in keyof ContextoPeticion]: ContextoPeticion[K];
  };
  mutable.usuarioId = usuarioId;
  mutable.institucionId = institucionId;
}

/** Devuelve el contexto vigente, o null fuera de una petición. */
export function contextoActual(): ContextoPeticion | null {
  return almacen.getStore() ?? null;
}

/** El actor vigente. Null en procesos de fondo, que actúan sin usuario. */
export function actorActual(): string | null {
  return almacen.getStore()?.usuarioId ?? null;
}
