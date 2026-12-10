// @vitest-environment node
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import VistaCredencial from './VistaCredencial'
import { ALUMNO_EJEMPLO, errorDisenoCredencial, plantillaCredencial } from './disenoCredencial'

describe('fondo del QR imprimible', () => {
  it.each([false, true])('quita el fondo y la placa central cuando se activa transparencia (logo: %s)', logoCentro => {
    const diseno = plantillaCredencial()
    const pieza = diseno.piezas.find(p => p.tipo === 'qr')!
    pieza.logoCentro = logoCentro
    const vista = () => renderToStaticMarkup(createElement(VistaCredencial, { diseno, alumno: ALUMNO_EJEMPLO, colegio: 'Colegio', logo: 'logo.png' })).match(/<svg x=[\s\S]*?<\/svg>/)![0]
    // Existing saved designs omit this setting and retain their original background.
    expect(vista()).toContain('<rect')
    pieza.fondoTransparente = true
    expect(vista()).not.toContain('<rect')
    expect(vista()).toContain('<path')
    if (logoCentro) expect(vista()).toContain('<image')
  })
  it('permite un QR blanco sobre un diseño oscuro al quitar el fondo', () => {
    const diseno = plantillaCredencial()
    diseno.fondo = '#17233b'
    Object.assign(diseno.piezas.find(p => p.tipo === 'qr')!, { color: '#ffffff', fondoTransparente: true })
    expect(errorDisenoCredencial(diseno)).toBeNull()
    diseno.piezas.find(p => p.tipo === 'qr')!.fondoTransparente = false
    expect(errorDisenoCredencial(diseno)).toMatch(/oscuro/)
  })
})
