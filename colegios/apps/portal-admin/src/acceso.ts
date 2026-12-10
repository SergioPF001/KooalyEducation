import { useMemo } from 'react'
import {
  MODULOS_ADMIN,
  esAdminCompleto,
  esSuperAdmin,
  moduloDeRuta,
  modulosDe,
  useSesion,
  type ModuloAdmin,
} from '@kooaly/api'

/* ────────────────────────────────────────────────────────────
   Qué parte del panel puede abrir la cuenta en sesión.

   La administración completa lo ve todo. Una cuenta con módulos
   delegados —el docente que coordina las aulas— entra al mismo
   panel, pero solo a lo suyo: el menú enseña esos módulos y
   cualquier otra ruta la devuelve al primero que tiene.

   Esto decide qué se dibuja, no qué se puede hacer: el servidor
   comprueba cada permiso por su cuenta, así que esconder una
   ruta acá es orden, no seguridad.
   ──────────────────────────────────────────────────────────── */

/** Rutas que no son de ningún módulo y cualquier cuenta del panel usa. */
const RUTAS_LIBRES = ['/perfil']

export interface AccesoPanel {
  /** Administración completa: todos los módulos, el inicio y la facturación. */
  completo: boolean
  /** La cuenta de dirección, la única que reparte accesos. */
  superAdmin: boolean
  modulos: ModuloAdmin[]
  /** A dónde lleva «Inicio»: el tablero, o el primer módulo delegado. */
  inicio: string | null
  /** ¿Puede abrir esta ruta del panel? */
  puedeVer: (ruta: string) => boolean
}

export function useAccesoPanel(): AccesoPanel {
  const { usuario } = useSesion()

  return useMemo(() => {
    const roles = usuario?.roles ?? []
    const completo = esAdminCompleto(roles)
    const modulos = modulosDe(roles)
    const primero = MODULOS_ADMIN.find(m => modulos.includes(m.clave))

    return {
      completo,
      superAdmin: esSuperAdmin(usuario),
      modulos,
      inicio: completo ? '/home' : (primero?.ruta ?? null),
      puedeVer: (ruta: string) => {
        const modulo = moduloDeRuta(ruta)
        if (modulo) return modulos.includes(modulo)
        return completo || RUTAS_LIBRES.includes(ruta)
      },
    }
  }, [usuario])
}
