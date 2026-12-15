# Publicar un colegio en su VPS

Qué se ve desde Internet y qué no:

```
Internet ──443──▶ nginx ──▶ archivos de los 4 portales
                    │
                    └──127.0.0.1:3000──▶ backend ──▶ PostgreSQL (127.0.0.1)
                                                └──▶ Redis      (127.0.0.1)
```

Solo el propio servidor habla con el backend, la base y Redis. La API **sí** responde a
través de nginx en `https://api.<dominio>`, porque quien la llama es el navegador o el
teléfono de cada alumno, docente y familia: no se puede limitar a la IP del VPS sin dejar a
todos fuera. Lo que la protege ahí es que cada ruta exige sesión, rol y pertenencia.

Archivos de esta carpeta:

| Archivo | Va en |
| --- | --- |
| `nginx-colegio.conf` | `/etc/nginx/conf.d/kooaly.conf` |
| `portal-estatico.conf` | `/etc/nginx/snippets/kooaly-portal.conf` |
| `kooaly-backend.service` | `/etc/systemd/system/` |
| `verificar-exposicion.mjs` | Se corre desde tu PC, no desde el VPS |

La plataforma de la empresa (landing, panel y su API) tiene su propia guía, con Docker: [`empresa/despliegue/`](../../empresa/despliegue/README.md).

## 1. Firewall

```bash
ufw default deny incoming
ufw default allow outgoing
ufw limit OpenSSH      # entra antes que nada, o te quedas fuera
ufw allow 80/tcp
ufw allow 443/tcp
ufw enable
```

Si el proveedor del VPS ofrece su propio firewall, repite ahí las mismas tres reglas. Docker se
salta `ufw`: si se usa el `docker-compose.yml` del backend, sus puertos ya salen solo en
`127.0.0.1`; no los cambies.

En SSH, entra con llave y desactiva la contraseña (`PasswordAuthentication no`).

## 2. PostgreSQL y Redis

- `postgresql.conf`: `listen_addresses = 'localhost'`
- `redis.conf`: `bind 127.0.0.1 -::1`, `protected-mode yes` y `requirepass <clave larga>`; la misma
  clave en `REDIS_PASSWORD`.

## 3. `.env` del backend

```bash
NODE_ENV=production          # API solo en 127.0.0.1, cookies Secure y sin documentación pública
PORT=3000                    # API_HOST no se define: la API no arranca si se intenta abrir
CORS_ORIGINS=https://admin.<dominio>,https://alumnos.<dominio>,https://profesores.<dominio>,https://padres.<dominio>
```

`JWT_SECRETO`, `OTP_SECRETO` y `SECRETOS_CLAVE`: tres claves distintas
(`openssl rand -base64 48`). El archivo, solo para el servicio: `chmod 600` y dueño `kooaly`.

**Límites por IP.** Todo el colegio navega detrás de una sola IP, así que los valores por
defecto (300 escrituras y 3 000 lecturas por minuto) se quedan cortos. Para unos 500 alumnos:

```bash
THROTTLE_LIMITE=3000
THROTTLE_LECTURAS_LIMITE=30000
OTP_MAX_SOLICITUDES_IP_HORA=500
```

Cada cuenta conserva su propio tope (`THROTTLE_USUARIO_LIMITE`), que es el que frena un abuso.

## 4. Portales

Con `VITE_API_URL=https://api.<dominio>/api/v1` y los cuatro `VITE_PORTAL_*` con sus direcciones
`https://`, compilar y copiar cada `dist/` a `/var/www/kooaly/{admin,alumnos,profesores,padres}`.
La app móvil usa `EXPO_PUBLIC_API_URL=https://api.<dominio>/api/v1`.

## 5. Certificado y arranque

nginx no arranca sin el certificado, así que la primera vez se emite con nginx detenido:

```bash
mkdir -p /var/www/certbot
systemctl stop nginx
certbot certonly --standalone --cert-name <dominio> \
  -d api.<dominio> -d admin.<dominio> -d alumnos.<dominio> -d profesores.<dominio> -d padres.<dominio>
systemctl enable --now kooaly-backend
nginx -t && systemctl start nginx
# Las renovaciones, sin cortar el servicio:
certbot reconfigure --cert-name <dominio> --webroot -w /var/www/certbot --deploy-hook "systemctl reload nginx"
```

## 6. Comprobar desde afuera

```bash
node colegios/despliegue/verificar-exposicion.mjs <dominio>
node colegios/despliegue/verificar-exposicion.mjs --empresa kooalyedu.com
```

Tiene que terminar en «Todo cerrado salvo lo que tiene que estar abierto». Corre esto desde tu
PC: desde el VPS los puertos internos se ven abiertos, y es correcto.

## Cosas que parecen buena idea y rompen algo

- **Limitar `admin.<dominio>` a la IP del colegio.** Ahí vive el inicio de sesión de los cuatro
  portales: nadie entraría desde su casa.
- **Cerrar la ruta `…/izipay/ipn`.** Izipay avisa ahí los pagos desde sus servidores. No lleva sesión;
  la autentica su firma.
- **Poner Cloudflare u otro proxy delante sin más.** nginx vería la IP del proxy y todos los usuarios
  contarían como uno. Hay que configurar antes `set_real_ip_from` y `real_ip_header`.
