import type { Plugin } from 'vite'

/**
 * Una sola letra de unidad para todos los módulos, al compilar en Windows.
 *
 * Para Windows `c:\proyecto` y `C:\proyecto` son la misma carpeta; para el
 * empaquetador son dos rutas, es decir, dos módulos. El enlace de
 * `node_modules/@kooaly/api` guarda la letra como se escribió al instalar, y la
 * raíz del portal la toma de la terminal: si no coinciden, todo lo que importa
 * el paquete compartido entra dos veces. Con React eso rompe los ganchos
 * («Cannot read properties of null (reading 'useEffect')») y el portal
 * compilado queda en blanco, sin que la compilación avise de nada.
 *
 * Se reescribe solo la letra, a la de la raíz. Fuera de Windows no hace nada.
 */
export function unidadUnica(): Plugin {
  let unidad = ''

  return {
    name: 'kooaly:unidad-unica',
    apply: 'build',
    enforce: 'pre',
    configResolved(config) {
      unidad = /^[a-z]:/i.exec(config.root)?.[0] ?? ''
    },
    async resolveId(origen, importador, opciones) {
      if (!unidad) return null
      const resuelto = await this.resolve(origen, importador, { ...opciones, skipSelf: true })
      if (!resuelto || resuelto.external || !/^[a-z]:/i.test(resuelto.id)) return resuelto
      return { ...resuelto, id: unidad + resuelto.id.slice(2) }
    },
  }
}
