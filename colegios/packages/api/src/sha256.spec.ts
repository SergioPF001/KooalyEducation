import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { sha256Hex } from './sha256'

const deNode = (texto: string) => createHash('sha256').update(texto).digest('hex')

describe('sha256Hex', () => {
  it('coincide con los vectores de prueba del estándar', () => {
    expect(sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855')
    expect(sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  })

  it.each([
    'a'.repeat(55), // el último largo que cabe en un bloque
    'a'.repeat(56), // obliga a un segundo bloque de relleno
    'a'.repeat(64),
    'a'.repeat(1000),
    '9f3c1a7e2b5d8c40aa11?expira=1761000000' + 49_999,
    'ñandú, café y 🌎',
  ])('coincide con el de Node para %#', texto => {
    expect(sha256Hex(texto)).toBe(deNode(texto))
  })

  it('resuelve la dificultad por defecto en un tiempo razonable', () => {
    const inicio = performance.now()
    for (let i = 0; i < 50_000; i++) sha256Hex(`9f3c1a7e2b5d8c40aa11?expira=1761000000${i}`)
    /* Holgado para CI; en un equipo normal ronda los 100 ms. */
    expect(performance.now() - inicio).toBeLessThan(3000)
  })
})
