# Recorridos del producto

`portal-demo.html` es una entrada independiente de la landing. Importa el rail,
la cabecera, el temario, los lectores, la evaluación, mensajería, inicio y Nexa
desde `portal-alumnos` y `@kooaly/api`, junto con su CSS, tokens y tipografía.
No hay una segunda implementación de esas interfaces ni capturas de pantalla.

El marco evita que Tailwind y los estilos del portal alteren la landing.
`WorkflowFilm` usa Motion para la línea de tiempo y el encuadre; dentro del marco,
Motion mueve el cursor hasta las coordenadas de los controles reales y desplaza
el lector. El PDF es un documento sintético y usa el visor real de pdf.js.

`plugin.ts` sustituye exclusivamente los datos de los módulos del portal
importados en esta entrada. `transport.ts` intercepta toda petición a la API,
incluidas escrituras, sin reenviar cookies, archivos ni solicitudes al backend.
Los mensajes, respuestas, adjuntos y la cuenta son ficticios. La evaluación
termina en calificación, sin inventar una corrección instantánea. La clase en
vivo pulsa el botón real y pasa a una reunión ficticia con presentación y
participantes, como el destino externo de Meet. No conecta una llamada real.

El router y el marco del portal permanecen montados entre escenas: no hay un
fundido a una pantalla vacía. Cambiar de fase tampoco invalida las consultas;
la entrega se actualiza en segundo plano. Las fuentes y el módulo del visor
se preparan antes de arrancar y el cursor solo desplaza un control si queda
fuera del lector. El reloj se pausa únicamente al dejar de ver el marco o
al pulsar Pausar; al volver continúa desde el mismo punto.

Revisión determinista, solo en desarrollo: `/portal-demo.html?step=quiz&phase=3`.
Escenas: `task` (0–3), `quiz` (0–4), `message` (0–3), `live` (0–2),
`material` (0–3), `nexa` (0–6). Lienzo del portal: 1320 × 900; en teléfonos
el marco sigue el control activo y conserva las proporciones del diseño web.

La compilación comprueba también `tsconfig.demo.json`. Los cambios visuales
futuros del portal se reflejan en la próxima compilación de la landing.
