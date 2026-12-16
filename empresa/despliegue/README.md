# Despliegue de la empresa

Landing, panel y API de Kooaly en `kooalyedu.com`, con Docker detrás del nginx del servidor.

| Dirección | Qué es | Contenedor |
| --- | --- | --- |
| `https://kooalyedu.com/` | Landing | `web` → `127.0.0.1:18091` |
| `https://kooalyedu.com/panel/` | Panel de clientes y equipo | `web` → `127.0.0.1:18091` |
| `https://kooalyedu.com/api/v1/` | empresa-api | `api` → `127.0.0.1:18092` |
| — | PostgreSQL, sin puerto ni salida a internet | `bd` |

Los portales de los colegios no se instalan aquí. De `colegios/` solo se leen, al compilar, las fuentes que usa la landing (la marca y la demostración animada).

## Primera vez

```bash
cd /var/lib/proyectos
git clone --filter=blob:none --sparse https://github.com/SergioPF001/KooalyEducation.git
cd KooalyEducation
git sparse-checkout set --no-cone '/package.json' '/package-lock.json' '/empresa/' \
  '/colegios/packages/api/' '/colegios/apps/portal-alumnos/' '/colegios/apps/*/package.json' '/colegios/backend/package.json'

cd empresa/despliegue
umask 077
cp .env.bd.example .env.bd && cp .env.api.example .env.api   # y completarlos
docker compose up -d --build
```

Certificado y sitio:

```bash
mkdir -p /var/www/kooaly-acme
# 1. Con solo el bloque del puerto 80 activo:
certbot certonly --webroot -w /var/www/kooaly-acme -d kooalyedu.com --deploy-hook 'systemctl reload nginx'
# 2. El sitio completo:
cp nginx-kooalyedu.com.conf /etc/nginx/sites-available/kooalyedu.com
ln -s /etc/nginx/sites-available/kooalyedu.com /etc/nginx/sites-enabled/
nginx -t && systemctl reload nginx
```

Primer administrador (la contraseña se muestra una sola vez):

```bash
docker compose exec api node dist/scripts/crear-admin.js --email correo@dominio --nombre "Nombre Apellido"
```

## Actualizar

```bash
cd /var/lib/proyectos/KooalyEducation && git pull --ff-only
cd empresa/despliegue && docker compose up -d --build
```

Las migraciones se aplican al arrancar la API. Desde tu PC, comprueba lo que queda a la vista:

```bash
node colegios/despliegue/verificar-exposicion.mjs --empresa kooalyedu.com
```

## Activar la pasarela

Izipay (formulario inteligente de `micuentaweb.pe`, [guía oficial](https://secure.micuentaweb.pe/doc/es-PE/rest/V4.0/javascript/guide/presentation.html)). Todo se hace en el [Back Office Vendedor](https://secure.micuentaweb.pe/vads-merchant/):

1. **Notificación (IPN).** *Configuración → Reglas de notificaciones* → clic derecho en *URL de notificación al final del pago* → *Gestionar la regla*. En *URL de notificación de la API REST*, poner `https://kooalyedu.com/api/v1/pagos/izipay/ipn` tanto en modo TEST como en PRODUCTION, marcar *Reejecución automática en caso de fallo* y guardar.
2. **Claves de TEST.** *Configuración → Tienda → Claves de API REST*. En el servidor:

   ```bash
   cd /var/lib/proyectos/KooalyEducation/empresa/despliegue && ./configurar-izipay.sh
   ```

   Comprueba las claves con Izipay antes de guardarlas. Con las de TEST, el formulario solo lo ven las cuentas de `IZIPAY_CUENTAS_PRUEBA`: las tarjetas de prueba son públicas, y cualquier otro cliente daría su suscripción por pagada sin pagar.
3. **Las 4 pruebas obligatorias** que lista esa misma pestaña, pagando desde una cuenta de prueba. Al quedar en verde se habilita *Generar la contraseña y la clave HMAC-SHA-256 de producción*.
4. **Claves de PRODUCCIÓN.** Guardarlas en un lugar seguro (el Back Office las oculta tras el primer pago real) y correr otra vez `./configurar-izipay.sh`.
5. **Un pago real** de al menos S/ 7,80. En el detalle de la transacción, *Estado URL de notificación* tiene que decir *Enviado*. Después se puede anular desde *Gestión → Transacciones*.

### Yape, Plin y otros medios

- **Dentro de Izipay**, con confirmación automática: el formulario de `micuentaweb.pe` solo admite tarjetas. Yape, Plin Interbank y QR están en su otro producto, el [SDK Web Core](https://developers.izipay.pe/), con claves propias; todavía no está integrado.
- **Fuera de Izipay**: un administrador carga el Yape, el Plin y las cuentas bancarias en *Formas de pago*. El cliente paga, informa su número de operación y el equipo lo confirma en la suscripción. Informar no da el cobro por pagado.

## Copia de seguridad

```bash
docker compose exec -T bd pg_dump -U postgres -Fc kooaly_empresa > kooaly-$(date +%F).dump
```

## Seguridad

- **Puertos.** `18091` y `18092` solo existen en `127.0.0.1`; la base no publica ninguno. Lo único abierto a internet es el nginx del servidor.
- **API.** Todo exige sesión salvo el acceso, la IPN (autenticada por su firma) y la sonda de salud, que nginx oculta. Lo que cambia datos exige además venir de `https://kooalyedu.com`.
- **Contraseñas.** Cinco fallos frenan 15 minutos esa cuenta **solo desde esa IP**: la misma cuenta desde otro lugar y las demás cuentas de la misma red siguen entrando. Una IP con 50 fallos contra cuentas distintas se frena entera.
- **IP del cliente.** nginx reemplaza `X-Forwarded-For`, así que nadie elige con qué IP se le cuenta.
- **Base de datos.** Cada fila tiene dueño y PostgreSQL lo hace cumplir (RLS): un cliente solo tiene las suyas aunque una consulta olvide filtrar, y no puede escribir en sus cobros ni en su suscripción. La API entra con un rol que no es dueño de las tablas ni puede cambiar la estructura; no arranca si ese rol pudiera saltarse RLS.
- **Datos sensibles.** Contraseñas con Argon2id; tokens de sesión y de restablecimiento, solo su huella; tokens de tarjeta cifrados con AES-256-GCM. El número de tarjeta nunca pasa por aquí.
- **Contenedores.** Sin root, sin privilegios, disco de solo lectura y memoria limitada.
- **Secretos.** Solo en `.env.api` y `.env.bd` del servidor (permiso 600). No entran en git ni en las imágenes.
