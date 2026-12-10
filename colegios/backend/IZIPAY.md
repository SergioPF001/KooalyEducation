# Operación de pagos en línea (Izipay Perú, formulario incrustado V4)

La integración de este proyecto usa `Charge/CreatePayment` de `api.micuentaweb.pe`, el formulario de `static.micuentaweb.pe` y la IPN del Back Office Vendedor. No mezclar estas credenciales con las de la API `api-pw.izipay.pe`: son productos e interfaces distintos.

## Habilitación

1. Mantener aplicada la migración `IntentosIzipaySeguros1757005200000` y configurar `SECRETOS_CLAVE` del backend antes de guardar credenciales (las claves privadas se cifran en la base). Usar HTTPS público para el backend y el portal.
2. En **Configuración → Cobros en línea** del portal administrador, cargar las cuatro credenciales REST de la **misma tienda y el mismo modo**: usuario, contraseña, clave pública y clave HMAC-SHA-256. Empezar con las de prueba. Activar la pasarela solo cuando estén completas.
3. En el Back Office Vendedor de Izipay, configurar **Configuración → Reglas de notificación → URL de notificación al final del pago** con `https://<dominio-publico-del-backend>/api/v1/tesoreria/pasarela/izipay/ipn` (usar la raíz real de API del despliegue; la pantalla de administración muestra la URL calculada). Comprobar que Izipay pueda acceder sin sesión y reciba HTTP 200 ante una notificación válida.
4. Ejecutar una transacción de prueba aprobada y otra rechazada desde web y mobile. Verificar monto, moneda PEN, una sola boleta, historial y saldo; después cerrar la pantalla antes del retorno y confirmar que la IPN registre el pago. Reenviar la misma IPN y verificar que no se emita otra boleta. Probar un retorno sin red: el cliente debe mostrar **pendiente**, no prometer que no hubo cargo.
5. Antes de habilitar producción, conciliar los resultados de prueba con el Back Office y repetir los casos anteriores con las credenciales productivas y una transacción controlada. Revisión contable y legal del comprobante, tributos y contracargos queda a cargo del operador del colegio.

## Incidencias

- Una orden pendiente bloquea un nuevo cobro para esa matrícula, incluido caja manual. No cambiarla a “rechazada” por tiempo transcurrido: un cargo bancario podría haberse realizado. Consultar la transacción en el Back Office y la entrega de la IPN. Si falta o falla la notificación, soporte debe conciliarla antes de reabrir el cobro.
- Los estados `PAID` y `UNPAID` se aceptan únicamente con firmas válidas. Un estado distinto conserva la orden pendiente. Una confirmación con importe o moneda diferentes detiene el registro y requiere investigación.
- El identificador de la orden, el identificador de transacción y la clave `izipay:<orden>` permiten contrastar Back Office, `pagos_en_linea`, `pagos` y la boleta. Una notificación repetida debe devolver OK sin duplicar el registro.
- La clave HMAC firma el resultado recibido desde el navegador; la contraseña REST firma la IPN. Nunca poner ambas en el cliente ni registrar el cuerpo completo de `kr-answer` en los logs.

Fuentes oficiales: [ejemplo de servidor de Izipay Perú](https://github.com/izipay-pe/Server-PaymentForm-NodeJS), [formulario incrustado de Izipay Perú](https://github.com/izipay-pe/Embedded-PaymentForm-React).
