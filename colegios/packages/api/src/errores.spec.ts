import { describe, expect, it } from 'vitest'
import { ErrorApi, mensajeAmable, type CodigoError } from './errores'

const error = (codigo: CodigoError, mensaje = 'Mensaje del servidor') =>
  new ErrorApi({ codigo, mensaje, peticionId: 'p-1' }, 400)

describe('ErrorApi', () => {
  it('lleva el código de dominio, el estado y el id de la petición', () => {
    const e = new ErrorApi(
      { codigo: 'CONFLICTO', mensaje: 'Ya existe', peticionId: 'p-9', detalles: { campo: 'email' } },
      409,
    )

    expect(e).toBeInstanceOf(Error)
    expect(e).toMatchObject({
      name: 'ErrorApi',
      message: 'Ya existe',
      codigo: 'CONFLICTO',
      estado: 409,
      peticionId: 'p-9',
      detalles: { campo: 'email' },
    })
  })

  it('sinConexion no tiene estado HTTP ni id de petición', () => {
    expect(ErrorApi.sinConexion()).toMatchObject({ codigo: 'SIN_CONEXION', estado: 0, peticionId: null })
  })

  it('ilegible conserva el estado y el id para poder rastrearlo', () => {
    expect(ErrorApi.ilegible(200, 'req-1')).toMatchObject({
      codigo: 'ERROR_INTERNO',
      estado: 200,
      peticionId: 'req-1',
    })
  })
})

describe('mensajeAmable', () => {
  it.each([
    ['SIN_CONEXION', /problemas de conexión/],
    ['SIN_PERMISO', /No tienes permiso/],
    ['NO_ENCONTRADO', /No encontramos/],
    ['DEPENDENCIA_CAIDA', /no está disponible/],
  ] as const)('traduce %s a un texto propio', (codigo, esperado) => {
    expect(mensajeAmable(error(codigo))).toMatch(esperado)
  })

  it.each(['CONFLICTO', 'REGLA_VIOLADA', 'DATOS_INVALIDOS', 'ERROR_INTERNO'] as const)(
    'en %s deja el mensaje del servidor, que explica la regla',
    codigo => {
      expect(mensajeAmable(error(codigo, 'El horario se cruza'))).toBe('El horario se cruza')
    },
  )

  it.each([new Error('boom'), 'texto suelto', null, undefined, { codigo: 'SIN_CONEXION' }])(
    'cualquier cosa que no sea ErrorApi (%s) da el aviso genérico sin lanzar',
    valor => {
      expect(mensajeAmable(valor)).toBe('Ocurrió un error inesperado')
    },
  )
})
