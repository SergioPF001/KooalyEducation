/**
 * Crea el primer administrador del panel de la empresa (o uno más).
 *
 *   npm run empresa:crear-admin -- --email ana@kooalyedu.com --nombre "Ana Torres"
 *
 * La contraseña se pide por la variable ADMIN_CONTRASENA o, si no está, se
 * genera una al azar y se muestra una sola vez en la consola.
 */
import { hash } from '@node-rs/argon2';
import { randomBytes } from 'node:crypto';
import { parseArgs } from 'node:util';
import { exigirContrasenaFuerte } from '../auth/contrasena';
import { crearPoolDueno } from '../bd/bd.service';
import { migrar } from '../bd/migraciones';
import { leerConfig } from '../config';

async function main() {
  const { values } = parseArgs({
    options: {
      email: { type: 'string' },
      nombre: { type: 'string' },
      rol: { type: 'string', default: 'admin' },
    },
  });
  const email = values.email?.trim().toLowerCase();
  const nombre = values.nombre?.trim();
  const rol = values.rol === 'asesor' ? 'asesor' : 'admin';
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !nombre) {
    throw new Error(
      'Uso: npm run empresa:crear-admin -- --email correo@dominio --nombre "Nombre Apellido" [--rol asesor]',
    );
  }
  const generada = !process.env.ADMIN_CONTRASENA;
  const contrasena = process.env.ADMIN_CONTRASENA ?? `${randomBytes(9).toString('base64url')}7k`;
  if (contrasena.length < 10) throw new Error('ADMIN_CONTRASENA necesita al menos 10 caracteres');

  exigirContrasenaFuerte(contrasena, email);

  const pool = crearPoolDueno(leerConfig());
  await migrar(pool);
  const { rowCount } = await pool.query(`SELECT 1 FROM usuarios WHERE email = $1`, [email]);
  if (rowCount) throw new Error(`Ya existe un usuario con ${email}`);
  await pool.query(`INSERT INTO usuarios (email, nombre, hash_contrasena, rol) VALUES ($1, $2, $3, $4)`, [
    email,
    nombre,
    await hash(contrasena),
    rol,
  ]);
  await pool.end();
  console.log(`\nCuenta de ${rol} creada: ${email}`);
  if (generada) console.log(`Contraseña (cámbiala al entrar, en Mi cuenta): ${contrasena}\n`);
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
