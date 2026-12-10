import { useCallback, useEffect, useRef, useState } from "react";
import { ErrorApi, mensajeAmable } from "./errores";
import { pedir, pedirCrudo, refrescar, BASE } from "./cliente";

/**
 * Archivos: subir, descargar y previsualizar.
 *
 * El contenido se pide con `fetch`, que envía la cookie `HttpOnly` de sesión,
 * se recibe como blob y se enseña desde un `blob:`. Así un `<img>` o enlace no
 * necesita recibir ni conocer ningún token.
 *
 * El día que el almacén sea S3 nada de esto cambia: el backend responderá con
 * una redirección a una URL firmada y `fetch` la sigue sola.
 */

/** Un archivo ya guardado, tal como lo devuelve el backend. */
export interface Archivo {
  id: string;
  nombre: string;
  mime: string;
  bytes: number;
  subidoEn: string;
  /** Ruta relativa a la API; no se usa directamente como `src`. */
  url: string;
}

/** Dónde acaba el archivo. El backend acepta solo estos. */
export type AmbitoArchivo =
  | "mensajes"
  | "entregas"
  | "contenido"
  | "avatares"
  /** El logo del colegio: solo PNG o JPEG, que es lo que pinta la libreta. */
  | "institucion"
  /** La imagen de un anuncio de la cartelera. */
  | "anuncios";

const EXTENSIONES_IMAGEN = [".jpg", ".jpeg", ".png", ".webp"];
const EXTENSIONES_DOCUMENTO = [
  ".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".zip",
];

/** El filtro del selector mejora la experiencia; el backend vuelve a validar
 * extensión, MIME y firma binaria antes de guardar. */
export function aceptaArchivos(ambito: AmbitoArchivo): string {
  const documentos = EXTENSIONES_DOCUMENTO.join(",");
  if (ambito === "anuncios") return "image/jpeg,image/png,image/webp,image/gif";
  if (ambito === "avatares") return "image/jpeg,image/png,image/webp";
  if (ambito === "institucion") return "image/jpeg,image/png";
  if (ambito === "contenido")
    return `image/jpeg,image/png,image/webp,${documentos}`;
  if (ambito === "mensajes")
    return `image/jpeg,image/png,image/webp,image/gif,${documentos}`;
  return documentos;
}

/**
 * Cuánto puede pesar un archivo según dónde va: 50 MB los archivos de trabajo
 * —tareas, evaluaciones, material, mensajes— y 5 MB las imágenes de perfil,
 * el logo y los anuncios. Es el mismo tope que valida el backend.
 */
export function limiteDeSubida(ambito: AmbitoArchivo): number {
  return ambito === "entregas" || ambito === "contenido" || ambito === "mensajes"
    ? 50 * 1024 * 1024
    : 5 * 1024 * 1024;
}

export function validarArchivoParaSubir(ambito: AmbitoArchivo, archivo: File): void {
  if (archivo.size === 0) throw new Error("El archivo está vacío.");
  /* Se corta antes de subir: mandar 80 MB para que el servidor los rechace
     al final solo hace esperar al alumno para nada. */
  const limite = limiteDeSubida(ambito);
  if (archivo.size > limite) {
    throw new Error(
      `«${archivo.name}» pesa ${formatoPeso(archivo.size)} y supera el límite de ${
        limite / 1024 / 1024
      } MB. No se subió.`,
    );
  }
  if (archivo.name.length > 260 || /[/\\:]/.test(archivo.name) ||
      Array.from(archivo.name).some((letra) => letra.charCodeAt(0) < 32 || letra.charCodeAt(0) === 127) ||
      /\.(?:exe|dll|com|scr|msi|msp|bat|cmd|ps1|psm1|sh|bash|php\d*|phtml|phar|js|mjs|cjs|jsx|vbs|vbe|wsf|wsh|hta|jar|class|py|pyc|pl|rb|cgi|asp|aspx|jsp|html?|svg|lnk|url|reg|docm|xlsm|pptm|dotm|xlam|ppam)(?:\.|$)/i.test(archivo.name)) {
    throw new Error("El nombre del archivo contiene una extensión o caracteres no permitidos.");
  }
  const extension = /\.[a-z0-9]+$/i.exec(archivo.name)?.[0].toLowerCase() ?? "";
  const esImagen = EXTENSIONES_IMAGEN.includes(extension);
  const esDocumento = EXTENSIONES_DOCUMENTO.includes(extension);
  const admiteImagen =
    ambito === "avatares" ||
    ambito === "anuncios" ||
    ambito === "institucion" ||
    ambito === "contenido" ||
    ambito === "mensajes";
  const admiteDocumento = ambito === "mensajes" || ambito === "entregas" || ambito === "contenido";

  // El GIF solo entra en los anuncios y los mensajes: el backend lo rechaza en el resto.
  if (extension === ".gif" && (ambito === "anuncios" || ambito === "mensajes")) return;
  if ((esImagen && admiteImagen) || (esDocumento && admiteDocumento)) {
    if (ambito === "institucion" && ![".jpg", ".jpeg", ".png"].includes(extension)) {
      throw new Error("El logo debe ser PNG o JPG.");
    }
    return;
  }
  if (ambito === "anuncios") {
    throw new Error("Solo se permiten imágenes JPG, PNG, WebP o GIF.");
  }
  if (ambito === "avatares") {
    throw new Error("Solo se permiten imágenes JPG, PNG o WebP.");
  }
  if (ambito === "mensajes") {
    throw new Error("Solo se permiten imágenes, PDF, Word, Excel, PowerPoint o ZIP.");
  }
  throw new Error("Solo se permiten PDF, Word, Excel, PowerPoint o ZIP.");
}

/**
 * Sube un archivo y devuelve su ficha.
 *
 * Se usa `XMLHttpRequest` y no `fetch` por una sola razón: el progreso. `fetch`
 * no informa de cuánto se lleva enviado, y una entrega de veinte megas sin
 * barra de avance parece colgada.
 */
export function subirArchivo(
  ambito: AmbitoArchivo,
  archivo: File,
  opciones: {
    alAvanzar?: (porcentaje: number) => void;
    senal?: AbortSignal;
  } = {},
): Promise<Archivo> {
  /* La comprobación local puede fallar antes de que exista una petición. Se
     envuelve en una promesa para que todos los formularios —incluido el de
     Actividades— la reciban en su `.catch()` y no llegue al error boundary. */
  return Promise.resolve().then(() => {
    validarArchivoParaSubir(ambito, archivo);
    return enviar(ambito, archivo, opciones, false);
  });
}

async function enviar(
  ambito: AmbitoArchivo,
  archivo: File,
  opciones: { alAvanzar?: (porcentaje: number) => void; senal?: AbortSignal },
  reintentado: boolean,
): Promise<Archivo> {
  const resultado = await new Promise<{ estado: number; cuerpo: string }>(
    (resolver, rechazar) => {
      const peticion = new XMLHttpRequest();
      peticion.open("POST", `${BASE}/archivos/${ambito}`);
      peticion.withCredentials = true;

      peticion.upload.onprogress = (evento) => {
        if (evento.lengthComputable && opciones.alAvanzar) {
          opciones.alAvanzar(Math.round((evento.loaded / evento.total) * 100));
        }
      };

      peticion.onload = () =>
        resolver({ estado: peticion.status, cuerpo: peticion.responseText });
      peticion.onerror = () => rechazar(ErrorApi.sinConexion());
      peticion.onabort = () =>
        rechazar(new DOMException("Subida cancelada", "AbortError"));

      opciones.senal?.addEventListener("abort", () => peticion.abort());

      const formulario = new FormData();
      formulario.append("archivo", archivo);
      peticion.send(formulario);
    },
  );

  if (resultado.estado === 401 && !reintentado) {
    /* El token dura quince minutos y una subida larga puede empezar con uno
       válido y terminar sin él. Se renueva y se manda otra vez. */
    const renovada = await refrescar();
    if (renovada) return enviar(ambito, archivo, opciones, true);
  }

  if (resultado.estado < 200 || resultado.estado >= 300) {
    throw errorDe(resultado.estado, resultado.cuerpo);
  }

  try {
    return JSON.parse(resultado.cuerpo) as Archivo;
  } catch {
    throw ErrorApi.ilegible(resultado.estado, null);
  }
}

function errorDe(estado: number, cuerpo: string): ErrorApi {
  try {
    return new ErrorApi(JSON.parse(cuerpo), estado);
  } catch {
    return new ErrorApi(
      {
        codigo: estado >= 500 ? "ERROR_INTERNO" : "CONFLICTO",
        mensaje: `El servidor respondió ${estado}`,
        peticionId: null,
      },
      estado,
    );
  }
}

/** Trae el contenido como blob, con la sesión puesta. */
export async function descargarArchivo(id: string): Promise<Blob> {
  return pedir<Blob>(`/archivos/${id}`, { comoBlob: true });
}

/** Un tramo de un archivo y lo que el servidor dijo de él. */
export interface TramoArchivo {
  bytes: Uint8Array;
  /** Tamaño del archivo entero; `null` si el servidor no lo informó. */
  total: number | null;
  /**
   * Falso cuando el servidor ignoró el rango y mandó el archivo entero. Pasa
   * con un almacén que no sabe servir tramos, y entonces `bytes` es el
   * documento completo.
   */
  parcial: boolean;
}

/**
 * Los bytes de `inicio` a `fin`, los dos incluidos.
 *
 * Es lo que deja abrir un PDF de setenta megas sin bajarlo entero: el visor
 * pide el principio y la cola, donde está el índice del documento, y después
 * solo las páginas que se ven.
 */
export async function descargarTramo(
  id: string,
  inicio: number,
  fin: number,
  senal?: AbortSignal,
): Promise<TramoArchivo> {
  const respuesta = await pedirCrudo(`/archivos/${id}`, {
    cabeceras: { Range: `bytes=${inicio}-${fin}` },
    senal,
  });

  const bytes = new Uint8Array(await respuesta.arrayBuffer());
  if (respuesta.status !== 206) {
    return { bytes, total: bytes.length, parcial: false };
  }

  /* «bytes 0-1048575/71471452»: el total va detrás de la barra. */
  const total = Number(respuesta.headers.get("Content-Range")?.split("/")[1]);
  return {
    bytes,
    total: Number.isFinite(total) ? total : null,
    parcial: true,
  };
}

/**
 * Descarga y ofrece guardar.
 *
 * La URL efímera se revoca en cuanto el navegador toma el enlace; dejarla viva
 * mantendría el archivo entero en memoria mientras la pestaña siga abierta, y
 * con varias descargas eso se nota.
 */
export async function guardarArchivo(
  id: string,
  nombre: string,
): Promise<void> {
  const blob = await descargarArchivo(id);
  const url = URL.createObjectURL(blob);

  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombre;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();

  setTimeout(() => URL.revokeObjectURL(url), 0);
}

/**
 * URL efímera para pintar una imagen o un PDF en la propia pantalla.
 *
 * Devuelve `null` mientras carga y si falla: quien la usa pinta el hueco o el
 * icono genérico, que es mejor que un aspa rota.
 */
export function useArchivoLocal(id: string | null): string | null {
  const [url, setUrl] = useState<string | null>(null);
  const ultima = useRef<string | null>(null);

  useEffect(() => {
    let vigente = true;

    const soltar = () => {
      if (ultima.current) URL.revokeObjectURL(ultima.current);
      ultima.current = null;
    };

    if (!id) {
      soltar();
      setUrl(null);
      return;
    }

    void descargarArchivo(id)
      .then((blob) => {
        if (!vigente) return;
        soltar();
        const nueva = URL.createObjectURL(blob);
        ultima.current = nueva;
        setUrl(nueva);
      })
      .catch(() => {
        if (vigente) setUrl(null);
      });

    return () => {
      vigente = false;
      soltar();
    };
  }, [id]);

  return url;
}

/** Convierte la ruta privada del backend a un blob autenticado. Las URL
 * antiguas externas siguen funcionando para no romper datos ya existentes. */
export function useUrlAvatar(avatarUrl: string | null | undefined): string | null {
  const id = /^\/archivos\/([0-9a-f-]{36})$/i.exec(avatarUrl ?? "")?.[1] ?? null;
  const local = useArchivoLocal(id);
  return id ? local : avatarUrl ?? null;
}

/** Un archivo en cola de subida, con su estado para pintarlo. */
export interface AdjuntoEnCurso {
  /** Identificador local; el del servidor llega cuando termina. */
  id: string;
  nombre: string;
  peso: string;
  bytes: number;
  avance: number;
  archivoId: string | null;
  error: string | null;
  /**
   * Si es una imagen, un `blob:` del propio archivo para verla antes de que
   * termine de subir. Se suelta al quitarla o al vaciar la lista.
   */
  vistaPrevia: string | null;
}

const esImagenLocal = (archivo: File) =>
  /^image\/(jpeg|png|webp|gif)$/.test(archivo.type);

/**
 * Adjuntos de un formulario: los sube según se eligen.
 *
 * Subir al elegir y no al enviar es deliberado. Con el envío, pulsar «enviar»
 * quedaría esperando a que suban veinte megas y parecería que no hizo nada; y
 * si la subida falla, el mensaje se pierde entero. Así, al enviar solo viajan
 * los identificadores, que es instantáneo.
 */
export function useAdjuntos(ambito: AmbitoArchivo) {
  const [adjuntos, setAdjuntos] = useState<AdjuntoEnCurso[]>([]);

  /* Las vistas previas vivas, para soltarlas también al desmontar. */
  const vistas = useRef(new Map<string, string>());
  useEffect(() => {
    const vivas = vistas.current;
    return () => {
      for (const url of vivas.values()) URL.revokeObjectURL(url);
      vivas.clear();
    };
  }, []);
  const soltarVista = (id: string) => {
    const url = vistas.current.get(id);
    if (url) URL.revokeObjectURL(url);
    vistas.current.delete(id);
  };

  const agregar = useCallback(
    (lista: FileList | null) => {
      if (!lista?.length) return;

      for (const archivo of Array.from(lista)) {
        const local = `${archivo.name}-${archivo.size}-${archivo.lastModified}`;
        if (vistas.current.has(local)) continue;
        const vistaPrevia = esImagenLocal(archivo) ? URL.createObjectURL(archivo) : null;
        if (vistaPrevia) vistas.current.set(local, vistaPrevia);

        setAdjuntos((previos) =>
          previos.some((a) => a.id === local)
            ? previos
            : [
                ...previos,
                {
                  id: local,
                  nombre: archivo.name,
                  peso: formatoPeso(archivo.size),
                  bytes: archivo.size,
                  avance: 0,
                  archivoId: null,
                  error: null,
                  vistaPrevia,
                },
              ],
        );

        const retocar = (cambios: Partial<AdjuntoEnCurso>) =>
          setAdjuntos((previos) =>
            previos.map((a) => (a.id === local ? { ...a, ...cambios } : a)),
          );

        void subirArchivo(ambito, archivo, {
          alAvanzar: (avance) => retocar({ avance }),
        })
          .then((guardado) => retocar({ archivoId: guardado.id, avance: 100 }))
          .catch((problema: unknown) =>
            retocar({
              error:
                problema instanceof ErrorApi
                  ? mensajeAmable(problema)
                  : problema instanceof Error
                    ? problema.message
                    : "No se pudo subir",
            }),
          );
      }
    },
    [ambito],
  );

  const quitar = useCallback((id: string) => {
    soltarVista(id);
    setAdjuntos((previos) => previos.filter((a) => a.id !== id));
  }, []);

  const limpiar = useCallback(() => {
    for (const id of [...vistas.current.keys()]) soltarVista(id);
    setAdjuntos([]);
  }, []);

  /** Los que ya están en el servidor; es lo que viaja al enviar. */
  const idsListos = adjuntos
    .map((a) => a.archivoId)
    .filter((id): id is string => id !== null);

  return {
    adjuntos,
    agregar,
    quitar,
    limpiar,
    idsListos,
    /** True mientras alguno siga subiendo: bloquea el botón de enviar. */
    subiendo: adjuntos.some((a) => !a.archivoId && !a.error),
  };
}

/** «1,4 MB». Se corta en el primer decimal: más cifras no dicen nada. */
export function formatoPeso(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} MB`;
}
