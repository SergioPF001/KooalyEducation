import { useEffect, useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Link, router } from 'expo-router';
import * as auth from '@/api/auth';
import { prepararDesafio } from '@/api/desafio';
import { ErrorApi } from '@/api/errores';
import { BotonAcceso } from '@/componentes/acceso/BotonAcceso';
import { MarcoAcceso } from '@/componentes/acceso/MarcoAcceso';
import { CodigoVerificacion } from '@/componentes/acceso/CodigoVerificacion';
import { Campo } from '@/componentes/ui/Campo';
import { AvisoError } from '@/componentes/ui/Superficies';
import { Texto } from '@/componentes/ui/Texto';

type Paso = 'email' | 'codigo' | 'contrasena' | 'listo';

const SIN_CONEXION = '¡Tenemos problemas de conexión! Vuelve a intentarlo más tarde.';
const CODIGO_INVALIDO =
  'El código no es válido o ya venció. Solicita uno nuevo e inténtalo otra vez.';

/**
 * «No puedo entrar»: el mismo flujo OTP de `PantallaRecuperar` en la web.
 *
 * Correo → código de seis dígitos → contraseña nueva. El servidor responde
 * igual exista o no el correo, así que la pantalla tampoco lo distingue.
 */
export default function Recuperar() {
  /* La verificación anti-bots del pedido de código, resuelta de antemano. */
  useEffect(() => prepararDesafio(), []);
  const [paso, setPaso] = useState<Paso>('email');
  const [email, setEmail] = useState('');
  const [codigo, setCodigo] = useState('');
  const [autorizacion, setAutorizacion] = useState<string | null>(null);
  const [nueva, setNueva] = useState('');
  const [repetida, setRepetida] = useState('');
  const [enCurso, setEnCurso] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  async function intentar(accion: () => Promise<void>, siFalla: (e: unknown) => string) {
    setEnCurso(true);
    setError(null);
    setAviso(null);
    try {
      await accion();
    } catch (problema: unknown) {
      setError(
        problema instanceof ErrorApi && problema.codigo === 'SIN_CONEXION'
          ? SIN_CONEXION
          : siFalla(problema),
      );
    } finally {
      setEnCurso(false);
    }
  }

  const enviarCorreo = () => {
    if (!email.trim() || enCurso) return;
    return intentar(
      async () => {
        await auth.pedirCodigoRecuperacion(email.trim());
        setPaso('codigo');
      },
      () => 'No se pudo enviar la solicitud',
    );
  };

  const verificarCodigo = () => {
    if (codigo.length !== 6 || enCurso) return;
    return intentar(
      async () => {
        const resultado = await auth.verificarCodigoRecuperacion(email.trim(), codigo);
        setAutorizacion(resultado.autorizacion);
        setCodigo('');
        setPaso('contrasena');
      },
      () => CODIGO_INVALIDO,
    );
  };

  const reenviarCodigo = () =>
    intentar(
      async () => {
        await auth.pedirCodigoRecuperacion(email.trim());
        setAviso('Enviamos un código nuevo. Revisa tu correo.');
      },
      () => 'No se pudo reenviar el código',
    );

  const restablecer = () => {
    if (!autorizacion) {
      setPaso('codigo');
      setError('Confirma primero el código de seguridad.');
      return;
    }
    if (nueva !== repetida) {
      setError('Las contraseñas no coinciden.');
      return;
    }
    return intentar(
      async () => {
        await auth.restablecerContrasena(autorizacion, nueva);
        setPaso('listo');
      },
      () => CODIGO_INVALIDO,
    );
  };

  const volver = () => {
    setError(null);
    setAviso(null);
    if (paso === 'email') {
      router.replace('/iniciar-sesion');
    } else if (paso === 'codigo') {
      setCodigo('');
      setPaso('email');
    } else if (paso === 'contrasena') {
      setAutorizacion(null);
      setCodigo('');
      setPaso('codigo');
    }
  };

  if (paso === 'listo') {
    return (
      <MarcoAcceso
        titulo="Contraseña actualizada"
        descripcion="Tu acceso está listo. Cerramos las sesiones anteriores para proteger tu cuenta."
        pie={
          <Link href="/iniciar-sesion" replace asChild>
            <BotonAcceso rotulo="Volver a iniciar sesión" />
          </Link>
        }
      >
        <Texto tono="variante" style={estilos.ayuda}>Ya puedes ingresar con tu nueva contraseña.</Texto>
      </MarcoAcceso>
    );
  }

  return (
    <MarcoAcceso
      titulo={paso === 'email' ? 'Recupera tu acceso' : paso === 'codigo' ? 'Revisa tu correo' : 'Nueva contraseña'}
      descripcion={
        paso === 'email'
          ? 'Ingresa tu correo y te enviaremos un código de seguridad.'
          : paso === 'codigo'
            ? `Escribe el código de seis dígitos que enviamos a ${email}.`
            : 'Código confirmado. Elige una contraseña nueva para tu cuenta.'
      }
      alVolver={volver}
      pie={
        paso === 'email' ? (
          <>
            <BotonAcceso
              rotulo={enCurso ? 'Enviando…' : 'Enviar código'}
              cargando={enCurso}
              disabled={!email.trim()}
              onPress={enviarCorreo}
            />
            <Texto tono="variante" style={estilos.ayuda}>
              ¿Ya la recordaste?{' '}
              <Link href="/iniciar-sesion" replace asChild>
                <Texto tono="primario" variante="etiqueta" style={estilos.enlace}>Inicia sesión</Texto>
              </Link>
            </Texto>
          </>
        ) : paso === 'codigo' ? (
          <>
            <BotonAcceso
              rotulo={enCurso ? 'Verificando…' : 'Continuar'}
              cargando={enCurso}
              disabled={codigo.length !== 6}
              onPress={verificarCodigo}
            />
            <Pressable
              accessibilityRole="button"
              disabled={enCurso}
              onPress={() => { void reenviarCodigo(); }}
              style={estilos.enlaceAyuda}
            >
              <Texto tono="variante" style={estilos.ayuda}>
                ¿No recibiste el código?{' '}
                <Texto tono="primario" variante="etiqueta" style={estilos.enlace}>Enviar uno nuevo</Texto>
              </Texto>
            </Pressable>
          </>
        ) : (
          <BotonAcceso
            rotulo={enCurso ? 'Actualizando…' : 'Restablecer contraseña'}
            cargando={enCurso}
            disabled={nueva.length < 10 || repetida.length < 10}
            onPress={restablecer}
          />
        )
      }
    >
      {paso === 'email' && (
        <>
          <Campo
            acceso
            etiqueta="Correo electrónico"
            value={email}
            onChangeText={setEmail}
            placeholder="correo@kooaly.edu.pe"
            keyboardType="email-address"
            textContentType="username"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect={false}
            autoFocus
            editable={!enCurso}
            onSubmitEditing={enviarCorreo}
          />
          {error && <AvisoError>{error}</AvisoError>}
        </>
      )}

      {paso === 'codigo' && (
        <>
          <CodigoVerificacion
            etiqueta="Código de seguridad"
            value={codigo}
            onChangeText={setCodigo}
            autoFocus
            editable={!enCurso}
            onSubmitEditing={verificarCodigo}
          />
          {error && <AvisoError>{error}</AvisoError>}
          {aviso && <Texto tono="primario" style={estilos.ayuda}>{aviso}</Texto>}
        </>
      )}

      {paso === 'contrasena' && (
        <>
          <Campo
            acceso
            etiqueta="Nueva contraseña"
            clave
            value={nueva}
            onChangeText={setNueva}
            placeholder="••••••••"
            textContentType="newPassword"
            autoComplete="new-password"
            editable={!enCurso}
          />
          <Texto tono="variante" style={estilos.ayudaCampo}>Mínimo 10 caracteres.</Texto>
          <Campo
            acceso
            etiqueta="Repetir nueva contraseña"
            clave
            value={repetida}
            onChangeText={setRepetida}
            placeholder="••••••••"
            textContentType="newPassword"
            autoComplete="new-password"
            editable={!enCurso}
            onSubmitEditing={restablecer}
          />
          {error && <AvisoError>{error}</AvisoError>}
        </>
      )}
    </MarcoAcceso>
  );
}

const estilos = StyleSheet.create({
  ayuda: { textAlign: 'center', fontSize: 13, lineHeight: 20, paddingVertical: 8 },
  enlaceAyuda: { minHeight: 44, justifyContent: 'center' },
  enlace: { textDecorationLine: 'underline' },
  ayudaCampo: { fontSize: 12, lineHeight: 18, marginTop: -10 },
});
