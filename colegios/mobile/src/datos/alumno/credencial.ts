import { create } from 'qrcode/lib/core/qrcode';

/** Mismo contrato que las credenciales impresas de administración y su lector. */
export function contenidoCredencial(alumnoId: string): string {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(alumnoId)) {
    throw new Error('No se pudo identificar al alumno para generar su carné.');
  }
  return `kooaly:asistencia:v1:${alumnoId.toLowerCase()}`;
}

/** SVG vectorial con cuatro módulos blancos de margen para facilitar la lectura. */
export function matrizCredencial(alumnoId: string) {
  const { modules } = create(contenidoCredencial(alumnoId), { errorCorrectionLevel: 'H' });
  const margen = 4;
  const trazos: string[] = [];
  for (let y = 0; y < modules.size; y++) {
    for (let x = 0; x < modules.size; x++) {
      if (modules.get(y, x)) trazos.push(`M${x + margen} ${y + margen}h1v1h-1z`);
    }
  }
  return { lado: modules.size + margen * 2, trazado: trazos.join('') };
}
