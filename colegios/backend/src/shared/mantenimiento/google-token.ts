/**
 * Obtiene el GOOGLE_REFRESH_TOKEN de la cuenta que organiza las clases en vivo.
 *
 *   npm run google:token -w backend
 *
 * Lee GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET del .env del backend, abre el
 * consentimiento de Google, recibe el código en http://localhost:5555 y
 * muestra el refresh token para pegarlo en el .env. Se hace una sola vez:
 * Google lo entrega solo la primera vez que la cuenta da permiso (por eso
 * `prompt: consent`, que lo fuerza aunque ya se haya dado antes).
 *
 * El cliente OAuth tiene que ser de tipo «Aplicación web» y llevar
 * http://localhost:5555/oauth2callback como URI de redirección autorizada.
 */
import 'dotenv/config';
import { createServer } from 'node:http';
import { google } from 'googleapis';

const PUERTO = 5555;
const REDIRECCION = `http://localhost:${PUERTO}/oauth2callback`;
/* Lo justo para las clases en vivo: crear y borrar sus eventos, ver quién
   está dentro de la reunión de Meet y saber qué cuenta es la anfitriona (su
   id, por `openid`). No lee el correo ni el resto del calendario. */
const ALCANCES = [
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/meetings.space.readonly',
  'openid',
];

const id = process.env.GOOGLE_CLIENT_ID;
const secreto = process.env.GOOGLE_CLIENT_SECRET;
if (!id || !secreto) {
  console.error(
    'Faltan GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET en backend/.env',
  );
  process.exit(1);
}

const oauth = new google.auth.OAuth2(id, secreto, REDIRECCION);
const url = oauth.generateAuthUrl({
  access_type: 'offline',
  prompt: 'consent',
  scope: ALCANCES,
});

const servidor = createServer((pedido, respuesta) => {
  void (async () => {
    const direccion = new URL(pedido.url ?? '/', REDIRECCION);
    if (direccion.pathname !== '/oauth2callback') {
      respuesta.writeHead(404).end();
      return;
    }
    const codigo = direccion.searchParams.get('code');
    if (!codigo) {
      respuesta.writeHead(400).end('Falta el código de Google.');
      return;
    }
    try {
      const { tokens } = await oauth.getToken(codigo);
      respuesta
        .writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' })
        .end('Listo: volvé a la terminal y copiá el refresh token.');
      if (!tokens.refresh_token) {
        console.error(
          '\nGoogle no devolvió refresh token. Quitá el acceso de la app en https://myaccount.google.com/permissions y volvé a correr el script.',
        );
      } else {
        console.log('\nPegá esto en backend/.env:\n');
        console.log(`GOOGLE_REFRESH_TOKEN=${tokens.refresh_token}\n`);
      }
    } catch (causa) {
      respuesta.writeHead(500).end('No se pudo canjear el código.');
      console.error('No se pudo canjear el código:', causa);
    } finally {
      servidor.close();
    }
  })();
});

servidor.listen(PUERTO, () => {
  console.log(
    'Abrí este enlace, entrá con la cuenta @gmail que organiza las clases y aceptá:\n',
  );
  console.log(url);
});
