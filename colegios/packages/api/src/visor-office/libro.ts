import JSZip from "jszip";

/**
 * Lectura mínima de un libro de Excel (.xlsx) para la vista previa.
 *
 * Un .xlsx es un ZIP de XML, igual que el .pptx que ya se lee acá: con JSZip
 * y el DOMParser del navegador alcanza para sacar los valores de cada hoja,
 * sin sumar una biblioteca de hojas de cálculo —pesadas y con un historial de
 * fallos de seguridad— ni mandar el archivo a un visor externo.
 *
 * Se muestran valores, no fórmulas ni formato: es para echar un vistazo
 * antes de descargar, no un Excel en el navegador.
 */

export type Hoja = {
  nombre: string;
  /** Filas ya recortadas al máximo que se dibuja; cada celda como texto. */
  filas: string[][];
  columnas: number;
  /** El libro tiene más filas o columnas de las que se muestran. */
  recortada: boolean;
};

/** Más que esto no aporta a una vista previa y vuelve pesada la tabla. */
const MAX_FILAS = 500;
const MAX_COLUMNAS = 40;

/* Formatos de número que Excel trae de fábrica y son fechas u horas. */
const FORMATOS_FECHA = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 45, 46, 47]);

const xml = (texto: string) => new DOMParser().parseFromString(texto, "application/xml");
const hijos = (nodo: Element | Document, etiqueta: string) =>
  Array.from(nodo.getElementsByTagNameNS("*", etiqueta));

/** «B12» → índice de columna 1 (base cero). */
function columnaDe(referencia: string): number {
  const letras = referencia.match(/^[A-Z]+/)?.[0] ?? "A";
  let n = 0;
  for (const letra of letras) n = n * 26 + (letra.charCodeAt(0) - 64);
  return n - 1;
}

/** Número de serie de Excel (sistema 1900) a fecha legible. */
function fechaDeSerie(serie: number): string {
  const ms = Math.round((serie - 25569) * 86_400_000);
  const fecha = new Date(ms);
  if (Number.isNaN(fecha.getTime())) return String(serie);
  const dia = `${String(fecha.getUTCDate()).padStart(2, "0")}/${String(fecha.getUTCMonth() + 1).padStart(2, "0")}/${fecha.getUTCFullYear()}`;
  const segundos = fecha.getUTCHours() * 3600 + fecha.getUTCMinutes() * 60;
  return segundos === 0
    ? dia
    : `${dia} ${String(fecha.getUTCHours()).padStart(2, "0")}:${String(fecha.getUTCMinutes()).padStart(2, "0")}`;
}

/** Los números salen sin la cola binaria de coma flotante: 0.1+0.2 → 0,3. */
function numero(valor: string): string {
  const n = Number(valor);
  if (!Number.isFinite(n)) return valor;
  return n.toLocaleString("es-PE", { maximumFractionDigits: 10, useGrouping: false });
}

/** Qué estilos de celda (índice de `cellXfs`) son fechas. */
function estilosDeFecha(estilos: Document | null): Set<number> {
  const fechas = new Set<number>();
  if (!estilos) return fechas;
  const propios = new Map<number, string>();
  for (const formato of hijos(estilos, "numFmt")) {
    propios.set(Number(formato.getAttribute("numFmtId")), formato.getAttribute("formatCode") ?? "");
  }
  const contenedor = hijos(estilos, "cellXfs")[0];
  if (!contenedor) return fechas;
  Array.from(contenedor.children).forEach((xf, indice) => {
    const id = Number(xf.getAttribute("numFmtId") ?? 0);
    /* Un formato propio es de fecha si usa d o y, o m sin horas ni segundos
       —con ellos la m son minutos—, fuera de comillas y corchetes: «[Red]» o
       «"días"» no cuentan. */
    const codigo = (propios.get(id) ?? "").replace(/"[^"]*"|\[[^\]]*\]/g, "");
    const esFecha = /[dy]/i.test(codigo) || (/m/i.test(codigo) && !/[hs]/i.test(codigo));
    if (FORMATOS_FECHA.has(id) || esFecha) fechas.add(indice);
  });
  return fechas;
}

export async function leerLibro(blob: Blob): Promise<Hoja[]> {
  const zip = await JSZip.loadAsync(await blob.arrayBuffer());
  const leer = async (ruta: string) => {
    const archivo = zip.file(ruta);
    return archivo ? xml(await archivo.async("text")) : null;
  };

  const libro = await leer("xl/workbook.xml");
  if (!libro) throw new Error("No es un libro de Excel");
  const relaciones = await leer("xl/_rels/workbook.xml.rels");
  const destinos = new Map<string, string>();
  for (const relacion of relaciones ? hijos(relaciones, "Relationship") : []) {
    const destino = relacion.getAttribute("Target") ?? "";
    destinos.set(
      relacion.getAttribute("Id") ?? "",
      destino.startsWith("/") ? destino.slice(1) : `xl/${destino}`
    );
  }

  const compartidas = await leer("xl/sharedStrings.xml");
  /* Un texto compartido puede venir en trozos con formato (`<r><t>`): se unen. */
  const textos = compartidas
    ? hijos(compartidas, "si").map((si) => hijos(si, "t").map((t) => t.textContent ?? "").join(""))
    : [];
  const fechas = estilosDeFecha(await leer("xl/styles.xml"));

  const hojas: Hoja[] = [];
  for (const hoja of hijos(libro, "sheet")) {
    const idRelacion =
      hoja.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id") ??
      hoja.getAttribute("r:id") ??
      "";
    const documento = await leer(destinos.get(idRelacion) ?? "");
    if (!documento) continue;

    const filas: string[][] = [];
    let columnas = 0;
    let recortada = false;
    for (const fila of hijos(documento, "row")) {
      const numeroFila = Number(fila.getAttribute("r") ?? filas.length + 1) - 1;
      if (numeroFila >= MAX_FILAS) {
        recortada = true;
        break;
      }
      const celdas: string[] = [];
      for (const celda of hijos(fila, "c")) {
        const columna = columnaDe(celda.getAttribute("r") ?? "");
        if (columna >= MAX_COLUMNAS) {
          recortada = true;
          continue;
        }
        const tipo = celda.getAttribute("t");
        const valor = hijos(celda, "v")[0]?.textContent ?? "";
        let texto = valor;
        if (tipo === "s") texto = textos[Number(valor)] ?? "";
        else if (tipo === "inlineStr") texto = hijos(celda, "t").map((t) => t.textContent ?? "").join("");
        else if (tipo === "b") texto = valor === "1" ? "VERDADERO" : "FALSO";
        else if (tipo !== "str" && tipo !== "e" && valor !== "") {
          texto = fechas.has(Number(celda.getAttribute("s") ?? -1)) ? fechaDeSerie(Number(valor)) : numero(valor);
        }
        celdas[columna] = texto;
      }
      filas[numeroFila] = Array.from(celdas, (c) => c ?? "");
      columnas = Math.max(columnas, celdas.length);
    }

    /* Las filas vacías del medio existen en la hoja aunque no vengan en el XML. */
    const completas = Array.from(filas, (f) => f ?? []);
    /* Se quitan las filas vacías del final: Excel suele guardar alguna. */
    while (completas.at(-1)?.every((c) => !c)) completas.pop();
    hojas.push({ nombre: hoja.getAttribute("name") ?? `Hoja ${hojas.length + 1}`, filas: completas, columnas, recortada });
  }
  return hojas;
}

/** 0 → «A», 27 → «AB». */
export function letraDeColumna(indice: number): string {
  let n = indice + 1;
  let letras = "";
  while (n > 0) {
    const resto = (n - 1) % 26;
    letras = String.fromCharCode(65 + resto) + letras;
    n = Math.floor((n - 1) / 26);
  }
  return letras;
}
