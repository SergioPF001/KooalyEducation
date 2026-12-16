# Kooaly Education

El repositorio tiene dos partes que **no dependen una de la otra en ejecución**:

| Carpeta | Qué es | Dónde corre |
|---|---|---|
| [`colegios/`](colegios) | El producto que se entrega a cada institución: backend, los cuatro portales web (alumnos, profesores, padres y administración) y la app móvil. | Un despliegue **por cada colegio**, en su VPS y con su dominio. |
| [`empresa/`](empresa) | Lo que opera Kooaly: la landing, el panel de clientes y del equipo, y su API. | Un solo despliegue, en los servidores de Kooaly. |

Cada parte tiene su propia base de datos, su propio `.env` y sus propios puertos. Un fallo, una actualización o una migración de la plataforma de la empresa no toca a ningún colegio, y al VPS de un colegio solo se copia `colegios/`: nunca viajan datos de clientes, pagos ni credenciales de la empresa.

```
.
├── colegios/                 Producto por colegio
│   ├── backend/              API NestJS (Postgres + Redis)
│   ├── apps/
│   │   ├── portal-alumnos/
│   │   ├── portal-profesores/
│   │   ├── portal-padres/
│   │   └── portal-admin/
│   ├── packages/             Código compartido de los portales (@kooaly/api) y tipos
│   ├── mobile/               App Expo (docentes, alumnos y apoderados)
│   ├── scripts/              Arranque en red, app móvil y pruebas de carga y seguridad
│   └── proxy.js              Proxy para usar los portales desde otras computadoras de la red
│
├── empresa/                  Plataforma de Kooaly
│   ├── landing/              Sitio público (kooalyedu.com)
│   ├── landing-preview/      Herramienta para capturar las pantallas que muestra la landing
│   ├── web/                  Panel: ingreso, registro, área del cliente y tablero del equipo
│   └── api/                  API de la empresa (NestJS + Postgres propio)
│
└── package.json              Workspaces y comandos de ambas partes
```

> La landing importa pantallas reales de `colegios/apps/portal-alumnos` para su demostración interactiva. Es una dependencia **de compilación**, no de ejecución: la landing publicada es estática.

## Puertos en desarrollo

| Servicio | URL |
|---|---|
| Backend de colegios | http://localhost:3000/api/v1 |
| Portal de alumnos / padres / profesores / administración | :5173 / :5174 / :5175 / :5176 |
| Landing | http://localhost:5177 |
| Panel de la empresa | http://localhost:5178 |
| API de la empresa | http://localhost:3100/api/v1 |

## Primeros pasos

Requisitos: Node 20 o superior, PostgreSQL 16 y Redis 7 (Redis solo lo usan los colegios; `colegios/backend/docker-compose.yml` levanta ambos).

```bash
npm install
```

**Colegios**: copiar `colegios/backend/.env.example` a `colegios/backend/.env`, completar y migrar:

```bash
npm run db:migrar
npm run db:semillas          # datos de ejemplo (opcional)
```

**Empresa**: copiar `empresa/api/.env.example` a `empresa/api/.env`, completar, crear la base y el primer administrador:

```bash
npm run empresa:migrar
npm run empresa:crear-admin -- --email ana@kooalyedu.com --nombre "Ana Torres"
```

El segundo comando muestra una contraseña generada una sola vez (o usa la de `ADMIN_CONTRASENA`). Desde el panel, un administrador puede crear más cuentas del equipo en **Equipo**.

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run dev` | Levanta todo: colegios y empresa. |
| `npm run dev:colegios` | Backend y los cuatro portales. |
| `npm run dev:empresa` | API de la empresa, panel y landing. |
| `npm run movil` | App móvil con Expo (levanta el backend si hace falta). |
| `npm run dev:network` | Portales accesibles desde otras computadoras de la red local. |
| `npm test` | Pruebas de los portales y del paquete compartido (Vitest). |
| `npm run test:backend` / `test:empresa` / `test:movil` | Pruebas de cada servicio (Jest). |
| `npm run typecheck` | Tipos de todos los workspaces. |

## Plataforma de la empresa

El botón **Ingresar** de la landing lleva al panel (`empresa/web`). Ahí entran dos tipos de cuenta:

- **Clientes** (dueños o directivos de instituciones): se registran solos.
- **Equipo de Kooaly**: asesores y administradores, creados por un administrador.

Se ingresa con correo y contraseña o con **Continuar con Google**. Ese botón aparece solo si `empresa/api/.env` tiene `GOOGLE_CLIENT_ID`: un «ID de cliente de OAuth» de tipo *Aplicación web* creado en Google Cloud Console, con la URL del panel en «Orígenes autorizados de JavaScript». La API verifica el token de Google y vincula la cuenta por su correo verificado o, si no existe, crea la del cliente.

### Del registro a los portales en línea

> **Compra directa.** Los planes Mensual y Anual se compran desde la web sin esperar una aprobación: landing → carrito (`/carrito`) → checkout (`/panel/checkout`) → pago. El checkout crea la cuenta, la suscripción y su primer cobro, y sigue en el paso 4. Los precios que se cobran están en `empresa/api/src/compras/catalogo.ts` y los que se muestran en `empresa/landing/src/planes.ts`; una prueba comprueba que coinciden. El plan Personalizado sigue el camino de la solicitud:

1. **Registro.** El cliente crea su cuenta con correo y contraseña.
2. **Solicitud.** Completa el formulario de su institución en cinco pasos: tipo (colegio, instituto, universidad o academia) y datos de la institución; encargados; si tiene dominio institucional y RUC (validado con su dígito verificador; sin RUC no se puede integrar el cobro de pensiones en línea); si viene de otro proveedor; plan de interés y datos de contacto. Se guarda como borrador en cada paso.
3. **Revisión.** La solicitud queda *en revisión*. Un asesor la toma, contacta al cliente por WhatsApp o correo, deja notas internas y puede:
   - **pedir una corrección**: vuelve al cliente con un mensaje;
   - **no aprobarla**, con un motivo;
   - **aprobarla** con el plan, el ciclo y el monto acordados. Esto crea la suscripción y su primer cobro (vence en 7 días) y le avisa al cliente por correo.
4. **Pago.** El cliente paga desde su panel con el formulario incrustado de Izipay. También puede pagar por Yape, Plin o transferencia a las cuentas que un administrador carga en **Formas de pago**: informa el número de operación y el equipo lo confirma. El equipo puede registrar además pagos en efectivo o por depósito.
5. **Implementación (1 a 3 días hábiles).** Con el pago confirmado, la suscripción pasa a *en implementación*. El equipo marca los pasos (servidor, DNS, despliegue, datos iniciales y pruebas; el cliente los ve avanzar), carga las direcciones de los cuatro portales y pulsa **Entregar portales**. Desde ese día corre el primer periodo y el cliente recibe las direcciones por correo.
6. **Renovaciones y recordatorios.** Cada hora, la API genera el cobro de renovación unos días antes del fin del periodo, envía los recordatorios programados (por omisión 7, 3 y 1 días antes, el mismo día, y 1, 3 y 7 días después) y marca como *vencida* la suscripción con un pago atrasado. Un administrador ajusta el calendario en **Recordatorios**; desde cada suscripción se puede mandar un recordatorio manual, suspender, reactivar o cancelar.
7. **Soporte.** El cliente abre tickets; el equipo responde, asigna, prioriza y cierra. Cada respuesta del equipo le llega al cliente por correo.
8. **Facturación.** Cada pago genera un comprobante numerado (`K001-000123`) que el cliente y el equipo descargan en PDF, con los datos de facturación (razón social, RUC, dirección) que el cliente edita en su suscripción. El emisor se configura con `EMPRESA_RAZON_SOCIAL`, `EMPRESA_RUC`, `EMPRESA_DIRECCION` y `EMPRESA_CORREO`. El PDF acredita el pago; el comprobante electrónico ante SUNAT se emite aparte.
9. **Tarjetas guardadas.** El cliente agrega, elige la predeterminada y elimina tarjetas en **Facturación**, y paga con una guardada en un paso. Solo se guarda el token de Izipay (marca, últimos 4 y vencimiento para reconocerla); el número nunca pasa por Kooaly.
10. **Cancelación.** El cliente puede cancelar: si ya pagó el periodo, el servicio sigue hasta su fin y no se renueva (puede reanudarla antes); si no, se cancela al instante. El equipo recibe el aviso para dar de baja los portales.
11. **Notificaciones.** La campana de la barra superior avisa al cliente (aprobación, pagos, portales listos, respuestas de soporte, recordatorios) y al equipo (solicitudes, pagos, tickets y cancelaciones).

### Pagos con Izipay

La empresa cobra con **su propia** cuenta de Izipay (formulario incrustado V4, `api.micuentaweb.pe`), distinta de las cuentas con las que cada colegio cobra sus pensiones.

- En desarrollo, `PAGOS_MODO=simulado`: el cliente ve un botón que confirma el pago sin cobrar. La API no arranca con ese modo en producción.
- Producción sin credenciales todavía, `PAGOS_MODO=inactivo`: nadie puede pagar en línea; el cliente ve cómo pagar por transferencia y el equipo registra el pago.
- En producción, `PAGOS_MODO=izipay` con las cuatro credenciales de la tienda (`IZIPAY_*`). Los pasos en el Back Office y las pruebas obligatorias están en [`empresa/despliegue/`](empresa/despliegue/README.md#activar-la-pasarela).

### Correos

Se envían con Resend (`RESEND_API_KEY`). Sin clave no sale nada: cada correo queda en el log y en el historial del panel como *solo en log*. `CORREO_EQUIPO` recibe los avisos de solicitudes, pagos y tickets nuevos.

## Despliegue

**Empresa** (una vez): landing en `https://kooalyedu.com/`, panel en `/panel/` y API en `/api/v1/`, con Docker y nginx. La guía completa está en [`empresa/despliegue/`](empresa/despliegue/README.md).

**Cada colegio** (lo que el panel registra como pasos de implementación):

1. Preparar el VPS siguiendo [`colegios/despliegue/`](colegios/despliegue/README.md) (firewall, nginx con HTTPS, servicio) y copiar **solo** `colegios/` más el `package.json` y el `package-lock.json` de la raíz.
2. Apuntar los subdominios del colegio (por ejemplo `alumnos.`, `profesores.`, `padres.` y `admin.` de su dominio) y emitir los certificados.
3. Configurar `colegios/backend/.env` y los `.env` de cada portal con esas direcciones, instalar, compilar, migrar y levantar el backend como servicio.
4. Crear la institución y las cuentas iniciales; si el colegio tiene RUC, cargar sus credenciales de Izipay en **Configuración → Cobros en línea** del portal de administración (ver `colegios/backend/IZIPAY.md`).
5. Correr desde tu PC `node colegios/despliegue/verificar-exposicion.mjs <dominio>`, probar el acceso a los cuatro portales y entregarlos desde el panel de la empresa.

Las notas de seguridad del producto están en [`colegios/SEGURIDAD.md`](colegios/SEGURIDAD.md).
