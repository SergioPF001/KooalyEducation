# Seguridad del portal

## Controles implementados

- Login: contadores Redis atómicos. El quinto fallo (configurable solo hacia abajo) bloquea esa cuenta únicamente desde esa IP, con espera exponencial: no deja fuera a la cuenta desde otros lugares ni a las demás cuentas de la misma red. Una IP que falla contra muchas cuentas (100 por defecto, `LOGIN_INTENTOS_IP`) se bloquea entera. No se confía en cabeceras de IP enviadas directamente por clientes externos.
- OTP: generación criptográfica, huella HMAC ligada al sujeto y al propósito, caducidad máxima de 300 segundos, límite de intentos y consumo atómico de un solo uso. Las cuotas de envío son independientes: 3/h por cuenta y 30/h por IP por defecto, para no confundir varias cuentas detrás de una red compartida.
- Sesiones: JWT HS256 con emisor, audiencia e identificadores validados; comprobación de cuenta, sesión, institución, roles y permisos actuales en servidor. Refresco rotativo con bloqueo de fila y revocación de familia ante reutilización. Cookies HttpOnly y SameSite=Strict, Secure en producción HTTPS.
- Frontend: `ExigeSesion` espera la verificación de identidad y rol antes de montar contenido privado. Los controles del navegador no sustituyen la autorización del backend.
- Datos: consultas parametrizadas/ORM y validación del ámbito institucional y personal. Los padres acceden a sus hijos vigentes; docentes a sus asignaciones; administradores a su institución y permisos.
- Rol de base de datos: la aplicación se conecta con un rol propio (`npm run db:rol-app`) sin superusuario, sin `BYPASSRLS`, sin crear ni alterar tablas y sin escribir el historial de migraciones; no puede usar `COPY ... PROGRAM` ni leer `pg_authid`. Migraciones y semillas usan al dueño (`DB_MIGRACION_USER`). En producción el esquema de entorno rechaza `DB_USER=postgres`.
- RLS por colegio: política `aislamiento_colegio` en las tablas con `institucion_id` (usuarios, cursos, áreas, años lectivos, anuncios, becas, conceptos y medios de pago, ajustes de cobro, pagos en línea, sedes, conversaciones de Nexa). La aplicación fija `app.institucion_id` con `set_config(..., true)` al abrir cada transacción de una petición autenticada (local a la transacción, compatible con PgBouncer en modo transacción); las lecturas sueltas sobre esas tablas se envuelven en una. Sin colegio en contexto —inicio de sesión, colas, IPN— la política no filtra y rige el aislamiento de aplicación. Las filas compartidas (`NULL`) se leen desde cualquier colegio y no se escriben. Es defensa en profundidad: las tablas hijas (matrículas, notas, entregas) siguen protegidas por la aplicación y `GuardiaAlcanceRecursos`.
- Cifrado en reposo: DNI, teléfono, dirección y observaciones de salud con AES-256-GCM (`cifrado-datos.ts`), clave derivada de `SECRETOS_CLAVE`. El DNI lleva una huella HMAC para la unicidad y la búsqueda exacta. Las llaves de Izipay se cifran aparte, con otro dominio de la misma clave. Contraseñas con Argon2id; tokens de refresco y OTP solo como hash.
- Respuestas: cada endpoint arma su respuesta con los campos que usa la pantalla; además, un interceptor global (`FiltroCamposInternos`) quita hashes, huellas y llaves aunque se devuelva una entidad entera. Nexa no envía a Gemini teléfono, dirección ni fecha de nacimiento.
- Bots: prueba de trabajo SHA-256 al estilo ALTCHA (`GET /auth/desafio`) obligatoria para iniciar sesión y pedir el código de recuperación: firmada con HMAC, vence a los 10 minutos y sirve una sola vez (Redis). El cliente la resuelve mientras la persona escribe. Se suma a los límites por IP y cuenta; no se puede apagar en producción.
- Secretos: ningún `.env` con claves en el repositorio (`backend/.env` fuera de git); el CI corre gitleaks en cada push y PR. JWT, OTP y cifrado usan secretos distintos, obligatorios en producción.
- Archivos: límites en servidor, firmas binarias y coherencia de extensión/MIME; rechazo de ejecutables/scripts y contenedores peligrosos; nombres internos UUID y almacenamiento privado. Descargas autorizadas, sin publicar el directorio de almacenamiento. El código actual distingue imágenes (máximo 5 MiB) y documentos de trabajo (máximo 50 MiB); ambos límites pueden reducirse mediante configuración.
- HTTP: Helmet, CORS por orígenes exactos, verificación de Origin/Referer para escrituras con cookies, DTO estrictos, validación estructural de cuerpo/query, rechazo de claves de prototipo y tamaños/profundidad acotados. El HTML enriquecido usa saneamiento de dominio; los esquemas por sí solos no eliminan XSS.
- Portales: CSP compartida en los cuatro builds. Scripts iniciales autorizados por hash; sin `unsafe-inline` ni `unsafe-eval` para scripts en producción. Estilos inline y marcos HTTPS siguen permitidos por compatibilidad con el editor, materiales y pagos 3DS.
- Listados del panel (aulas, catálogo, cursos, áreas, niveles, ciclos, credencial QR): `@Personal()` los reserva a quien trabaja en el colegio; alumnos y apoderados reciben 403.
- WebSocket: validación del origen y de la sesión, salas administrativas separadas por institución, comprobación de pertenencia al unirse, límites de mensajes/salas y desconexión al vencer el JWT. Sesión y membresías se revisan cada 30 segundos; una revocación HTTP se comprueba en la siguiente petición.
- Base de datos: índices de búsqueda/uniones y propiedad explícita de catálogos. Registros históricos de propiedad ambigua permanecen compartidos de solo lectura; no se adjudican arbitrariamente a un colegio.

## Excepciones de autenticación conservadas

Por decisión expresa del usuario se conservan las excepciones de la cuenta con rol `admin` y parte local del correo exactamente `admin`, y de IP confiable. La configuración de seguridad de cuenta incorporada en paralelo permite a alumnos, docentes y apoderados activar o desactivar el segundo factor desde su perfil; activado, solicita OTP al entrar desde una IP no verificada. Los roles administrativos adicionales obligan al segundo factor, salvo la cuenta administrativa exenta. La excepción `MFA_PERMITIR_SIN_CORREO_LOCAL` solo puede activarse fuera de producción. No debe presentarse el sistema como MFA obligatorio para todas las cuentas. Estas excepciones no eliminan la comprobación de contraseña, bloqueo de intentos, sesión, rol o propiedad de recursos.

La confianza de IP se conserva en Redis por cuenta con TTL deslizante de 30 días; volver desde una IP conocida renueva la lista completa, no solo esa IP. Mantener esta excepción implica aceptar el riesgo de equipos que comparten salida a Internet. Revisar además el interruptor operativo del proveedor de correo antes de desplegar.

El privilegio de dirección/superadministrador es un campo explícito en base de datos: cambiar un correo no concede ese privilegio. La excepción OTP y el privilegio administrativo son conceptos distintos.

## Verificación reproducible

Desde la raíz, con las dependencias instaladas:

```powershell
npm audit
npm run build:backend
npm test --workspace=backend -- --runInBand
node scripts/probar-seguridad-redis.cjs
npm run typecheck --workspace=@kooaly/api
npm run build:alumnos
npm run build:padres
npm run build:profesores
npm run build:admin
node scripts/probar-seguridad-portales.cjs
node scripts/probar-seguridad-http.cjs
```

El smoke HTTP requiere la API local en el puerto 3000 y datos de prueba con los roles pertinentes. Solo crea sesiones efímeras identificadas como prueba, realiza lecturas y retira esas sesiones al terminar; no cambia cuentas, notas ni pagos. Los casos sin datos adecuados se omiten explícitamente. Las pruebas Redis usan un prefijo aleatorio y eliminan únicamente sus claves. La prueba opt-in de catálogos utiliza tablas temporales PostgreSQL y rollback.

## Despliegue y operación

### Resolución de dependencias del monorepo

`@nestjs/swagger` y `exceljs` están anclados también con versiones exactas en las dependencias de desarrollo de la raíz. Es un workaround del gestor: en este árbol, npm 11.6.2 y 11.21.0 pierden los `overrides` al atravesar los enlaces de los workspaces. El anclaje crea una arista directa que permite aplicar `js-yaml@5.4.2` y `uuid@11.1.1` sin actualizar Swagger de versión mayor ni degradar ExcelJS; sus dependencias de producción en backend/admin se mantienen. No retirar esos anclajes sin comprobar el árbol resuelto y repetir `npm audit --omit=dev` después de instalar desde el lockfile. La [documentación de npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides) exige declarar los overrides en la raíz.

1. Respaldar PostgreSQL y archivos privados antes de migrar. Revisar las migraciones pendientes del proyecto y ejecutar el procedimiento de despliegue habitual; no activar `synchronize` en producción. Las migraciones de propiedad no tienen reversión automática cuando no puede reconstruirse el dueño original.
2. Servir frontend y API mediante HTTPS, preferiblemente bajo el mismo origen. Configurar `NODE_ENV=production`, `CORS_ORIGINS` con los orígenes HTTPS exactos y `VITE_API_URL` correspondiente antes de compilar. No abrir comodines para resolver problemas de acceso.
3. En producción la API escucha solo en `127.0.0.1` y no arranca si `API_HOST` la abre al exterior: se publica con nginx según [`despliegue/`](despliegue/README.md), que reemplaza `X-Forwarded-For`, oculta sondas, métricas y documentación, y responde 404 a lo demás. La configuración solo confía en el proxy de loopback; una topología diferente requiere revisar explícitamente ese límite de confianza. Tras desplegar, correr `despliegue/verificar-exposicion.mjs` desde fuera del servidor.
4. Añadir CSP como cabecera en el servidor de archivos estáticos, especialmente `frame-ancestors 'self'`, además de HSTS, nosniff y política de Referer. `frame-ancestors` no funciona en una etiqueta meta. La CSP incluida en el build no configura por sí misma el servidor de producción.
5. Mantener secretos largos y separados para JWT (`JWT_SECRETO`), OTP (`OTP_SECRETO`) y cifrado (`SECRETOS_CLAVE`), fuera del repositorio, en el gestor de secretos del despliegue. Rotar `JWT_SECRETO` cierra todas las sesiones; rotar `SECRETOS_CLAVE` exige volver a cifrar datos personales y llaves de Izipay con la clave nueva antes de retirar la vieja, porque sin ella son ilegibles. Respaldar `SECRETOS_CLAVE` aparte de la base. No registrar contraseñas, códigos, tokens ni cuerpos completos.
   Tras migrar en una base nueva, crear el rol de la aplicación con `npm run db:rol-app` (con `DB_MIGRACION_*` del dueño) y volver a correrlo si una migración agrega tablas creadas por otro rol.
6. Redis y PostgreSQL son dependencias de seguridad; el readiness responde no disponible si alguno falla. Protegerlos con firewall, autenticación, backups y TLS donde corresponda. `DB_SSL=true` exige un certificado verificable; no desactivar su validación para ocultar errores.
7. Mantener el almacenamiento fuera de `public`/`dist`. Para múltiples instancias usar un volumen privado compartido o implementar y validar el adaptador S3; la selección `s3` no implica que exista un proveedor operativo. Aplicar cuotas y retención de archivos.
8. La validación de firmas y contenedores no sustituye un antivirus/CDR. No se ha integrado un motor antimalware externo. Revisar documentos de terceros con una solución de cuarentena/escaneo antes de habilitar escenarios de mayor riesgo.
9. El refresco entre pestañas se coordina mediante Web Locks cuando está disponible y las pestañas comparten origen. Preferir HTTPS y origen unificado; portales en orígenes distintos no comparten ese bloqueo.
10. Repetir auditoría, pruebas de permisos y controles de carga en cada actualización. Una auditoría sin alertas conocidas no garantiza ausencia de vulnerabilidades ni sustituye una prueba de penetración independiente.

Referencias: [OWASP CSRF](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html), [OWASP WebSocket](https://cheatsheetseries.owasp.org/cheatsheets/WebSocket_Security_Cheat_Sheet.html), [validación en NestJS](https://docs.nestjs.com/techniques/validation).
