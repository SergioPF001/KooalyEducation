# Revisión de las páginas legales de KooalyEdu

Versión preparada: 5 de noviembre de 2026. Rutas locales: `/terminos-y-condiciones` y `/politica-de-privacidad`.

El usuario confirmó el nombre KooalyEdu y que todavía no están definidos el RUC y el domicilio legal. Ambas páginas muestran su condición de versión para revisión y llevan `noindex, nofollow`; no deben presentarse como una certificación de cumplimiento ni como condiciones finales de contratación.

## Pendientes para una publicación definitiva

- Identificar a la persona natural o jurídica titular del servicio, su RUC y domicilio. Confirmar que soporte@kooalyedu.com es un canal monitoreado para derechos de datos y consultas contractuales.
- Revisar con asesoría peruana el contrato de servicio y de encargo: representación del colegio, impuestos, renovación, cancelación, soporte, exportación y supresión. No se inventaron condiciones de reembolso ni un SLA.
- Inventariar los bancos de datos propios y de los colegios, sus inscripciones y obligaciones correspondientes. Evaluar la exigencia y cronograma de oficial de datos personales.
- Confirmar proveedores efectivos, países y subencargados. El código contempla Gemini, Resend, Calendar/Meet, Izipay y almacenamiento configurable; no se dedujeron ubicaciones a partir de valores por defecto ni se consultaron secretos.
- Resolver el tratamiento por Gemini antes de habilitarlo con datos reales de menores: plan contratado, condiciones de entrenamiento y retención, transferencias y habilitación legal. Eliminar una conversación actualmente realiza borrado lógico; no equivale a purga inmediata de base, respaldos o proveedor externo.
- Definir y ejecutar un calendario real de retención y supresión por categoría, respaldos y salida de clientes. Acordar formatos y plazos de exportación.
- Implementar o comprobar los avisos y registros de consentimiento específicos, información para menores, verificación de representantes, acceso restringido a salud y procedimiento de derechos e incidentes. Publicar una política no implementa por sí mismo estos procesos.
- Habilitar el Libro de Reclamaciones y aviso accesible antes de comercializar cuando corresponda, con registro, copia y atención legal. El correo de soporte no se presenta como sustituto.
- Auditar recursos externos, cookies y proveedores de fuentes en el despliegue real. Pedir consentimiento antes de incorporar publicidad o analítica no esencial que lo requiera.
- Configurar `VITE_LANDING_URL` en los portales si producción utiliza un dominio distinto; el servidor estático debe devolver `index.html` en las dos rutas legales. Retirar el aviso de revisión y `noindex` solo después de completar la identificación y la revisión operativa y jurídica.

## Fuentes revisadas

Referencias de estructura (sin reproducción de sus textos ni aplicación de derecho argentino):
- https://www.coderhouse.com/ar/proteccion-de-datos
- https://www.coderhouse.com/ar/legales

Normativa y orientación primaria peruana:
- Ley 29733: https://www.gob.pe/institucion/congreso-de-la-republica/normas-legales/243470-29733
- Reglamento vigente, DS 016-2024-JUS: https://www.gob.pe/institucion/anpd/normas-legales/6554453-16-2024-jus
- Texto oficial del reglamento (arts. 22–25, 34–35, 69): https://www3.congreso.gob.pe/Docs/DGP/DIDP/files/ds_016-2024-jus.pdf
- Derechos ARCO: https://www.gob.pe/9269-iniciar-procedimiento-para-el-ejercicio-de-derechos-de-acceso-rectificacion-cancelacion-y-oposicion
- Código del Consumidor: https://www.gob.pe/institucion/indecopi/normas-legales/1244218-29571/
- Ley 32323 y consentimiento comercial: https://www.gob.pe/institucion/indecopi/noticias/1173297-comunicado
- Libro de Reclamaciones: https://consumidor.gob.pe/libro-de-reclamaciones/
- Derecho de autor, DL 822: https://www.gob.pe/institucion/pcm/normas-legales/1670023-822
