# Landing de Kooaly

Página pública de presentación de Kooaly. Explica las experiencias web y móvil, sus funciones y los accesos por rol. No requiere iniciar sesión ni conectarse a la API.

## Desarrollo

Desde la raíz del proyecto:

```bash
npm run dev:landing
```

La página queda en `http://localhost:5177/`. `npm run dev` también la inicia junto con los portales y el backend. Para compilarla: `npm run build:landing`.

## Enlaces

En desarrollo, los accesos apuntan al mismo host en los puertos 5173–5176. En un despliegue, configura las URL completas en el entorno de Vite al compilar:

```text
VITE_PORTAL_ALUMNOS_URL=
VITE_PORTAL_PADRES_URL=
VITE_PORTAL_DOCENTES_URL=
VITE_PORTAL_ADMIN_URL=
VITE_CONTACT_EMAIL=
```

El correo de contacto predeterminado es `soporte@kooalyedu.com`, el remitente configurado en `backend/.env.example`. Si la atención comercial usa otra dirección, define `VITE_CONTACT_EMAIL`.
