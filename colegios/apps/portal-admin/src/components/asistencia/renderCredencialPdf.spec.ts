// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { PDFDocument } from 'pdf-lib'
import { crearPdfCredenciales } from './renderCredencialPdf'
import { ALUMNO_EJEMPLO, errorDisenoCredencial, limitarPieza, plantillaCredencial, textoCredencial } from './disenoCredencial'

const logo = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg=='
describe('impresión del diseño personalizado', () => {
  it.each(['institucional', 'clasico', 'horizontal'] as const)('valida y exporta la plantilla %s en A4', async estilo => {
    const diseno = plantillaCredencial(estilo)
    expect(errorDisenoCredencial(diseno)).toBeNull()
    const bytes = await crearPdfCredenciales({ tipo: 'generar', titulo: 'Credenciales', institucion: 'Colegio Kooaly', alumnos: [ALUMNO_EJEMPLO], logoUrl: logo, diseno })
    const pdf = await PDFDocument.load(bytes)
    expect(pdf.getPageCount()).toBe(1)
    expect(pdf.getPage(0).getWidth()).toBeCloseTo(595.28, 1)
    expect(bytes.length).toBeGreaterThan(2000)
  })
  it('pagina aulas completas e informa cada credencial terminada', async () => {
    const avances: number[] = []
    const bytes = await crearPdfCredenciales({ tipo: 'generar', titulo: 'Aula', institucion: 'Colegio', alumnos: Array.from({ length: 5 }, (_, i) => ({ ...ALUMNO_EJEMPLO, alumnoId: `alumno-${i}`, nombre: `Estudiante ${i}` })), logoUrl: logo, diseno: plantillaCredencial() }, hechas => avances.push(hechas))
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(2)
    expect(avances).toEqual([1, 2, 3, 4, 5])
  })
  it('sustituye datos del alumno sin alterar el texto libre', () => {
    const d = plantillaCredencial()
    expect(textoCredencial(d.piezas.find(p => p.campo === 'nombre')!, ALUMNO_EJEMPLO, 'Colegio')).toBe(ALUMNO_EJEMPLO.nombre)
    expect(textoCredencial(d.piezas.find(p => p.campo === 'grado')!, ALUMNO_EJEMPLO, 'Colegio')).toBe(ALUMNO_EJEMPLO.aula)
  })
  it('limita el arrastre y mantiene el QR cuadrado dentro del carné', () => {
    const d = plantillaCredencial(), qr = d.piezas.find(p => p.tipo === 'qr')!
    expect(limitarPieza({ ...qr, x: 100, y: 150, ancho: 1 }, d)).toMatchObject({ ancho: 24, alto: 24, x: 66, y: 101 })
  })
})
