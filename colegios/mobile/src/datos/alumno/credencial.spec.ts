import jsQR from 'jsqr';
import { contenidoCredencial, matrizCredencial } from './credencial';

it('un lector QR independiente recupera la credencial desde el mismo trazado SVG del carné', () => {
  const id = '019a0000-0000-7000-8000-000000000001';
  const qr = matrizCredencial(id);
  const escala = 6;
  const ancho = qr.lado * escala;
  const imagen = new Uint8ClampedArray(ancho * ancho * 4).fill(255);
  for (const punto of qr.trazado.matchAll(/M(\d+) (\d+)h1v1h-1z/g)) {
    const x = Number(punto[1]) * escala;
    const y = Number(punto[2]) * escala;
    for (let dy = 0; dy < escala; dy++) {
      for (let dx = 0; dx < escala; dx++) {
        const pixel = ((y + dy) * ancho + x + dx) * 4;
        imagen[pixel] = imagen[pixel + 1] = imagen[pixel + 2] = 0;
      }
    }
  }
  expect(jsQR(imagen, ancho, ancho)?.data).toBe(`kooaly:asistencia:v1:${id}`);
});

it('no genera credenciales con un identificador ausente o ajeno al formato del lector', () => {
  expect(() => contenidoCredencial('')).toThrow();
  expect(() => contenidoCredencial('A000024')).toThrow();
});
