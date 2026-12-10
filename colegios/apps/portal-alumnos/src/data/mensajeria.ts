/**
 * Formas de la mensajería.
 *
 * Los chats, los mensajes y los contactos vienen del backend (`useChat`); acá
 * quedan las formas que pinta la pantalla y dos ayudas de presentación.
 */

import type { AdjuntoUltimo } from "@kooaly/api";

export type Rol = "alumno" | "profesor";

export type Persona = {
  id: string;
  nombre: string;
  usuario: string;
  correo: string;
  rol: Rol;
  /** Foto de perfil; si falta, la interfaz cae en las iniciales teñidas. */
  avatar?: string;
  /** Pastel de fondo con su tinte, para cuando no hay foto. */
  clase?: string;
  online: boolean;
  /** Qué es para quien mira —«Tutor · Docente de Física»—; si está, reemplaza
   *  al usuario y el rol bajo el nombre. */
  relacion?: string;
  /** Bloque de la lista en que va —«Docentes de Carlos»—; sin él, el
   *  bloque común del directorio. */
  grupo?: string;
  /** Rótulo junto al nombre, como «Tutor». */
  etiqueta?: string;
};

export type Adjunto = { id: string; nombre: string; peso: string };

export type Mensaje = {
  id: string;
  /** `yo` o el id de la persona que escribe. */
  autorId: string;
  hora: string;
  /** Rótulo del separador de fecha que va justo encima de este mensaje. */
  divisor?: string;
  texto?: string;
  adjuntos?: Adjunto[];
};

export type Conversacion = {
  id: string;
  nombre: string;
  avatar?: string;
  clase?: string;
  esGrupo: boolean;
  /** Ids de quienes participan; arman la pila de avatares de la cabecera. */
  participantes: string[];
  /** Chats de a dos: la persona del otro lado. */
  personaId?: string;
  hora: string;
  mensajes: Mensaje[];
  /** Nombres de quienes están escribiendo ahora. */
  escribiendo: string[];
  noLeidos?: number;
  /** Sin avisos: el chat sigue abierto, pero deja de notificar. */
  silenciada?: boolean;
  /** Último mensaje, tal como lo resume el servidor para la lista. */
  ultimoTexto?: string;
  /** Quién lo escribió, como va delante del adelanto: «Tú» o el nombre de pila. */
  ultimoAutor?: string;
  /** Lo que adjuntó: la lista lo muestra como una píldora gris. */
  ultimoAdjunto?: AdjuntoUltimo;
};

/** Busca a alguien en una lista de participantes ya cargada. */
export const persona = (gente: Persona[], id: string) =>
  gente.find((p) => p.id === id);

/** Dos iniciales, para el disco teñido de quien no tiene foto. */
export const inicialesDe = (nombre: string) =>
  nombre
    .split(" ")
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();

/**
 * Adelanto que se lee en la lista.
 *
 * Usa el resumen que ya trae la conversación si lo tiene: la lista no carga
 * los mensajes de cada hilo —serían tantas peticiones como chats—, así que el
 * último mensaje llega en el propio resumen.
 */
export function adelanto(c: Conversacion): string {
  if (c.ultimoTexto) return c.ultimoTexto;
  /* Solo un adjunto, sin texto: lo dice la píldora que va delante. */
  if (c.ultimoAdjunto) return "";
  const ultimo = c.mensajes[c.mensajes.length - 1];
  if (!ultimo) return "Todavía no hay mensajes";
  if (ultimo.texto) return ultimo.texto;
  if (ultimo.adjuntos?.length) return ultimo.adjuntos[0].nombre;
  return "Mensaje";
}
