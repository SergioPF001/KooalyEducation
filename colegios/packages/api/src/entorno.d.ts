/**
 * Lo que el paquete espera de `import.meta.env`.
 *
 * No se referencian los tipos de Vite (`vite/client`): este paquete lo
 * consumen cuatro aplicaciones que ya los traen, y depender de ellos aquí
 * obligaría a instalar Vite solo para comprobar tipos de un módulo que no
 * empaqueta nada.
 */
interface ImportMetaEnv {
  /** URL absoluta del login central. Por defecto: portal de administración + /login. */
  readonly VITE_ACCESO_URL?: string;
  /** Origen público de la landing, usado por los enlaces legales del acceso. */
  readonly VITE_LANDING_URL?: string;
  readonly VITE_API_URL?: string;

  /**
   * Cuál de los cuatro portales es esta aplicación.
   *
   * Lo declara cada una en su `.env`; sin él, el acceso no redirige a nadie
   * —no sabría desde dónde—.
   */
  readonly VITE_PORTAL?: 'alumno' | 'apoderado' | 'docente' | 'admin';

  /** Dónde vive cada portal. En desarrollo se usan los puertos de `npm run dev`. */
  readonly VITE_PORTAL_ALUMNOS?: string;
  readonly VITE_PORTAL_PADRES?: string;
  readonly VITE_PORTAL_PROFESORES?: string;
  readonly VITE_PORTAL_ADMIN?: string;

  /* Se indexa por nombre de variable al resolver el portal de un rol. */
  readonly [clave: string]: string | undefined;
}

interface ImportMeta {
  readonly env?: ImportMetaEnv;
}

/*
 * Lo que resuelve el empaquetador de cada portal y el visor de PDF usa: la
 * URL del trabajador de pdf.js y sus hojas de estilo. Sin esto, comprobar los
 * tipos del paquete por su cuenta falla aunque en los portales funcione.
 */
declare module '*?url' {
  const url: string;
  export default url;
}

declare module '*.css';
