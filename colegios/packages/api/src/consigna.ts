/**
 * El primer texto de una consigna, sea cual sea su forma.
 *
 * La consigna se guarda como `jsonb` abierto, así que puede llegar como lista
 * de bloques, como un bloque suelto o como una cadena. Quien la pinta no debe
 * caerse por eso: una pantalla en blanco por una forma inesperada es peor que
 * un resumen vacío.
 */
export function textoDeConsigna(consigna: unknown): string {
  const deBloque = (parte: unknown): string | null => {
    if (typeof parte === "string") return parte;
    if (parte && typeof parte === "object" && "texto" in parte) {
      const texto = (parte as { texto: unknown }).texto;
      if (typeof texto === "string") return texto;
    }
    return null;
  };

  if (Array.isArray(consigna)) {
    for (const parte of consigna) {
      const texto = deBloque(parte);
      if (texto) return texto;
    }
    return "";
  }

  return deBloque(consigna) ?? "";
}

/** Los párrafos de una consigna, en el orden en que se escribieron. */
export function parrafosDeConsigna(consigna: unknown): string[] {
  const lista = Array.isArray(consigna) ? consigna : [consigna];

  return lista.flatMap((parte) => {
    if (typeof parte === "string") return [parte];
    if (parte && typeof parte === "object" && "texto" in parte) {
      const texto = (parte as { texto: unknown }).texto;
      if (typeof texto === "string") return [texto];
    }
    return [];
  });
}
