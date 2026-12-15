# Landing de Kooaly

Página pública de presentación de Kooaly. Explica las experiencias web y móvil, sus funciones y los accesos por rol. No requiere iniciar sesión ni conectarse a la API.

## Desarrollo

Desde la raíz del proyecto:

```bash
npm run dev:landing
```

La página queda en `http://localhost:5177/`. `npm run dev` también la inicia junto con los portales y el backend. Para compilarla: `npm run build:landing`.

## Enlaces

Se configuran en el entorno de Vite al compilar:

```text
VITE_EMPRESA_URL=    # raíz del panel («Ingresar»); en producción, /panel
VITE_ACCESO_URL=     # acceso a los portales de un colegio; sin él, /portales
VITE_CONTACT_EMAIL=
```

En desarrollo, sin variables, apuntan al mismo host en los puertos 5178 y 5176.

El correo de contacto predeterminado es `soporte@kooalyedu.com`, el remitente configurado en `backend/.env.example`. Si la atención comercial usa otra dirección, define `VITE_CONTACT_EMAIL`.
