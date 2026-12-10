/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Raíz del panel de la empresa (ingreso y registro de clientes). Por omisión, el puerto 5178 del mismo host. */
  readonly VITE_EMPRESA_URL?: string
}
