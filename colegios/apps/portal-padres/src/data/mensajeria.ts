/**
 * Formas que pinta la pantalla de mensajería.
 *
 * Estaban dentro de la propia página, donde también vivían las conversaciones
 * de ejemplo. Salen aquí porque ahora los datos llegan del backend y el
 * adaptador de `datos/` tiene que hablar el mismo idioma que el componente.
 */

import type { AdjuntoUltimo } from "@kooaly/api";

/** El directorio de apoderados se limita a docentes de los cursos de sus hijos. */
export type Rol = "profesor";

export interface Persona {
  id: string;
  nombre: string;
  usuario: string;
  /** Lo que se enseña bajo el nombre —«Tutor · Docente de Física»—. */
  relacion?: string;
  /** Bloque de la lista: «Docentes de Carlos», uno por hijo. */
  grupo?: string;
  /** «Tutor» junto al nombre, solo para el tutor del aula. */
  etiqueta?: string;
  correo: string;
  rol: Rol;
  avatar: string;
  online: boolean;
}

export interface Adjunto {
  id: string;
  nombre: string;
  peso: string;
}

export interface Mensaje {
  id: string;
  autorId: string;
  hora: string;
  /** Rótulo que separa tandas de mensajes de distintos días. */
  divisor?: string;
  texto?: string;
  adjuntos?: Adjunto[];
}

export interface Conversacion {
  id: string;
  nombre: string;
  avatar: string;
  clase?: string;
  esGrupo: boolean;
  participantes: string[];
  personaId?: string;
  hora: string;
  mensajes: Mensaje[];
  escribiendo: string[];
  silenciada?: boolean;
  bloqueada?: boolean;
  noLeidos?: number;
  /** Adelanto del último mensaje; el hilo cerrado no trae los suyos. */
  ultimoTexto?: string;
  /** Quién lo escribió, como va delante del adelanto: «Tú» o el nombre de pila. */
  ultimoAutor?: string;
  /** Lo que adjuntó: la lista lo muestra como una píldora gris. */
  ultimoAdjunto?: AdjuntoUltimo;
}

/** Adelanto de lista; el resumen llega con el chat y evita pedir cada hilo. */
export function adelanto(conversacion: Conversacion): string {
  if (conversacion.ultimoTexto) return conversacion.ultimoTexto;
  /* Solo un adjunto, sin texto: lo dice la píldora que va delante. */
  if (conversacion.ultimoAdjunto) return "";
  const ultimo = conversacion.mensajes[conversacion.mensajes.length - 1];
  if (!ultimo) return "Todavía no hay mensajes";
  if (ultimo.texto) return ultimo.texto;
  if (ultimo.adjuntos?.length) return ultimo.adjuntos[0].nombre;
  return "Mensaje";
}
