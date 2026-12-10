# Kooaly móvil

App de iOS y Android (Expo SDK 57, React Native 0.86, Expo Router) para los
portales de **alumnos**, **profesores** y **padres**. Usa la misma API, el mismo canal en
vivo (socket.io + Redis) y la misma caché del backend que los portales web: no
hay backend propio.

El portal de administración no existe en la app: no hay rutas, pantallas ni
enlaces, y una cuenta solo administrativa no puede iniciar sesión (ver
[Roles](#roles-y-acceso)).

## Arranque

```bash
# desde la raíz del monorepo
npm run movil              # backend + Metro + código QR, en una sola terminal
```

`npm run movil` instala `mobile/` si falta (no es un workspace), levanta el
backend si no hay uno ya en :3000, espera a que responda y abre Expo; Ctrl+C
cierra los dos. Por separado sería `npm run movil:instalar`, `npm run
dev:backend` y `npm run dev:movil`.

Escanea el QR con **Expo Go** (Android) o la cámara (iOS). Sin
`EXPO_PUBLIC_API_URL`, la app llama a `http://<IP de tu PC>:3000/api/v1`: la
misma IP con la que Expo sirve el proyecto, así funciona en un teléfono de la
misma red. Para otro servidor, copia `.env.example` a `.env.local`.

En un iPhone físico, Expo Go (SDK 57 en adelante) solo abre el proyecto si la
PC y el teléfono tienen iniciada sesión con la **misma cuenta de Expo**:
`npx expo login` en la PC (`npx expo whoami` para comprobarlo) y el icono de
cuenta de Expo Go en el teléfono. La primera vez, Expo Go también pide acceso a la
**red local**: hay que aceptarlo o no encuentra la PC. No uses `--tunnel`: el QR funcionaría, pero la
API seguiría apuntando a la IP de la PC.

> Expo Go de las tiendas abre un solo SDK. La app está en el 57; cuando Expo Go
> pase al 58 (anunciado el 15/10/2026, «en unas semanas») dejará de abrirla y
> habrá que subir con `npx expo install expo@^58.0.0 --fix`.

Otros comandos, dentro de `mobile/`:

| Comando | Para qué |
| --- | --- |
| `npm run typecheck` | TypeScript, incluido el contrato compartido con la web |
| `npm run lint` | ESLint de Expo (con las reglas de React Compiler) |
| `npm run doctor` | Dependencias y configuración de Expo |
| `npm run diseno` | Vuelve a copiar colores, logotipo e iconos de la web |
| `npx expo install <paquete>` | Añadir dependencias con la versión que pide el SDK |

Cómo se creó, por si hay que rehacerlo:

```bash
npx create-expo-app@latest mobile --template blank-typescript
cd mobile
npx expo install expo-router react-native-safe-area-context react-native-screens \
  expo-linking expo-constants expo-status-bar expo-secure-store expo-font \
  expo-splash-screen expo-system-ui @expo-google-fonts/plus-jakarta-sans react-native-svg
npx expo install react-dom react-native-web   # fija react-dom a la versión del SDK
npm install lucide-react-native socket.io-client
```

## Estructura

```
mobile/
├── app.json                  nombre, esquema kooaly://, splash, plugins
├── metro.config.js           aísla la app del node_modules de la raíz
├── tsconfig.json             alias @/ y @contrato (tipos de la web)
├── scripts/
│   └── sincronizar-diseno.mjs  index.css + logo + iconos de portal-alumnos (Pagos, de padres) → src/
└── src/
    ├── app/                  rutas (Expo Router): cada archivo es una pantalla
    │   ├── _layout.tsx       proveedores y guardias por rol
    │   ├── index.tsx         decide adónde va cada quien
    │   ├── +not-found.tsx    cualquier ruta desconocida vuelve al inicio
    │   ├── (acceso)/         iniciar-sesion (con OTP), recuperar
    │   ├── alumno/           (pestanas)/ + pantallas que se apilan encima
    │   ├── docente/          (pestanas)/ + pantallas que se apilan encima
    │   └── apoderado/        (pestanas)/ + pantallas que se apilan encima
    ├── api/                  cliente HTTP, tokens, auth y endpoints
    ├── sesion/               ProveedorSesion y la regla de roles
    ├── tiempo-real/          socket, salas y avisos de sincronización
    ├── consultas/            useConsulta / useAccion (mismo contrato que la web)
    ├── datos/                el puente API → pantalla de cada portal (alumno/, docente/, apoderado/)
    ├── tema/                 tokens generados + useTema()
    └── componentes/          portal/ (piezas comunes), curso/ (alumno), docente/,
                              apoderado/, notas/, foro/, mensajeria/, ui/,
                              navegacion/, acceso/, marca/
```

`datos/docente/material/` es el hermano de `packages/api/src/material/`: el
temario editable, cómo se guarda y sus formas. Foro, mensajería, perfil y
notas son las mismas pantallas en todos los portales que las tienen
(`componentes/foro`, `componentes/mensajeria`, `componentes/portal/perfil`,
`componentes/notas`); la ruta de cada portal solo dice cuál es y de quién.

## Sesión y tokens

La web guarda los JWT en cookies `HttpOnly`. Una app nativa no tiene ese
recurso, así que el backend tiene un **modo cliente móvil**:

- La app manda `X-Cliente: movil` en cada petición.
- `iniciar-sesion`, `verificar-mfa` y `refrescar` le devuelven
  `tokenAcceso`, `expiraAccesoEn`, `tokenRefresco` y `expiraRefrescoEn` en el
  cuerpo, y no ponen cookies.
- `refrescar` y `cerrar-sesion` leen el token de refresco del cuerpo.
- El servidor solo acepta este modo si la petición **no trae `Origin` ni
  cookies de sesión**. Un navegador siempre manda `Origin` en un POST, así que
  un guion inyectado en una página no puede pedir los tokens en el cuerpo.
  Lo cubren las pruebas de `backend/src/modules/iam/interface/auth.controller.spec.ts`.

En el teléfono:

- El **refresco** va al almacén seguro del sistema (`expo-secure-store`:
  Keychain / Keystore), solo para este dispositivo.
- El **acceso** (15 min) vive solo en memoria y viaja como
  `Authorization: Bearer`. Se renueva antes de vencer y, ante un 401, se
  renueva y se reintenta una vez.
- El refresco es de **vuelo único**: el backend rota el token en cada uso y
  revoca la sesión entera si ve uno reutilizado.
- Sin red al abrir la app no se cierra la sesión: se ofrece reintentar.

El OTP funciona igual que en la web: si la cuenta tiene la verificación en dos
pasos, `iniciar-sesion` responde 202 con un `desafioId`, la pantalla pide el
código de seis dígitos y `verificar-mfa` entrega los tokens. La recuperación de
contraseña usa los mismos tres endpoints OTP que `PantallaRecuperar`.

## Canal en vivo

El mismo gateway (`/tiempo-real`, ruta `/api/socket.io`). El JWT va en
`auth.token` del handshake, leído en cada reconexión. Cuando vence, el
servidor emite `sesion:renovar` y desconecta; la app renueva y reconecta.

- `sincronizacion:cambio` → `useConsulta` vuelve a pedir lo que esté abierto,
  filtrando por `temas` igual que en la web.
- `useSalaAsignacion`, `useSala('conversacion' | 'aula', …)` y
  `useSalaUsuario` son los hooks de la web, con nueva unión a la sala en cada
  reconexión.
- Al volver del segundo plano se reconecta y se recarga todo lo visible,
  porque los avisos de ese rato se perdieron.

## Roles y acceso

`src/sesion/roles.ts` decide el portal con la precedencia de la web, sin
administración: docente, apoderado y alumno. Una cuenta sin ninguno de esos
roles (solo administración) recibe «Esta app es para alumnos, docentes y
familias» y su sesión se cierra en el acto. El layout raíz
envuelve cada flujo en `Stack.Protected`, así que nadie llega a pantallas de
otro rol ni con un enlace profundo. El backend sigue siendo quien protege los
datos: comprueba roles y permisos en cada petición.

## Diseño

La fuente de verdad es `apps/portal-alumnos/src/index.css`. `npm run diseno`
genera `src/tema/tokens.generados.ts` (131 colores en claro y oscuro, sombras,
radios), el logotipo y los iconos propios de la navegación. **No se editan a
mano**: cambia la web y vuelve a correr el script.

Para trasladar una pantalla, las clases de Tailwind se leen así:

| Web (Tailwind) | App |
| --- | --- |
| `bg-surface`, `text-on-surface-variant` | `c.surface`, `c.onSurfaceVariant` (de `useTema()`) |
| `text-sm`, `text-sm font-medium` | `<Texto>`, `<Texto variante="etiqueta">` |
| `gap-4`, `px-6` | `espacio[4]`, `espacio[6]` |
| `rounded-[7px]`, `rounded-xl` | `radio.control`, `radio.xl` |
| `shadow-sm` | `boxShadow: sombra.sm` |
| `.dark` | el esquema del sistema (`useColorScheme`) |
| `TARJETA` / regla de superficies | `<Tarjeta>` |
| iconos lucide `strokeWidth={2}` gris | `lucide-react-native`, mismo criterio |

Botones y campos miden 44 de alto (36 en la web): es el mínimo táctil de iOS
y Android.

## Pantallas

Cada pantalla es la de la web adaptada al teléfono: la barra inferior es la
`MobileNav` de cada portal y lo demás del rail va al menú de cuenta. Lo que
en la web va lado a lado —temario y lector, corrección y entrega— aquí se
apila o se abre encima con «atrás».

**Alumnos** (`apps/portal-alumnos`) — pestañas Inicio, Horario, Tareas, Chat y Yo

- Mis cursos, tareas, curso (temario, lecciones, tareas, evaluaciones y
  anuncios), rendir evaluación, notas, horario y asistencia, mensajería,
  foro, evaluar docentes, perfil y seguridad, Nexa.

**Profesores** (`apps/portal-profesores`) — pestañas Clases, Tareas, Notas, Chat y Yo

- Mis clases (cartelera, filtros y actividades de la semana) y tareas por
  calificar (`/home`, `/tareas`).
- Material de la clase (`/clases/:id/material`): temario por bimestre,
  lectores, formulario de clase, tareas, evaluación con su cuestionario y
  anuncios, visibilidad y clase en vivo. El texto con formato se edita en un
  WebView: React Native no tiene un campo que edite HTML.
- Revisión de tareas y evaluaciones, alumno por alumno.
- Calificaciones: la matriz con la columna de alumnos fija, la rúbrica, las
  tareas en el promedio y el guardado con código. Las notas sin guardar
  quedan en un archivo del teléfono, como la web las deja en el navegador.
- Comentarios de tutoría con autoguardado, horario, mensajería, foro (solo
  tutores), perfil y seguridad, Nexa.
- **No se migran**: la sección «Administración» del rail web y
  `/tareas/:curso`, que en la web es una maqueta sin enlaces ni datos reales.

**Padres** (`apps/portal-padres`) — pestañas Cursos, Notas, Horario, Pagos y Chat

- Todo se lee desde un hijo: el selector de la barra superior («Cambiar
  estudiante») lo cambia en cualquier pantalla y la elección se recuerda por
  cuenta (`datos/apoderado/ContextoHijo.tsx`).
- Cursos del hijo (cartelera y tarjetas) y el curso de solo lectura: temario
  por bimestre, lecciones, anuncios y el seguimiento de cada tarea o
  evaluación con la entrega, la nota y el comentario del docente. El temario
  es el del alumno sin estados de entrega, que el índice no conoce.
- Notas y horario con asistencia: las pantallas del alumno en tercera persona.
- Pensiones: deuda, pagado en el año, próximo vencimiento, cuotas pendientes,
  historial con boletas (se abren en la hoja de compartir) y el pago en línea
  con Izipay, cuyo formulario incrustado corre en un WebView: los datos de la
  tarjeta no pasan por la app.
- Mensajería con los docentes de cada hijo (el tutor marcado), perfil con los
  estudiantes a cargo y seguridad, Nexa.
- **No se migra**: `/tareas/detalle`, que en la web solo se abre con datos de
  ejemplo y ningún enlace lleva a ella.

Pendiente de plataforma: notificaciones push.
