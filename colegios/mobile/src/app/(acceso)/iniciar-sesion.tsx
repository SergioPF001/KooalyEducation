import { useEffect, useRef, useState } from 'react';
import { StyleSheet, type TextInputInstance } from 'react-native';
import { Link } from 'expo-router';
import { prepararDesafio } from '@/api/desafio';
import { ErrorApi } from '@/api/errores';
import { BotonAcceso } from '@/componentes/acceso/BotonAcceso';
import { MarcoAcceso } from '@/componentes/acceso/MarcoAcceso';
import { CodigoVerificacion } from '@/componentes/acceso/CodigoVerificacion';
import { OpcionesSociales } from '@/componentes/acceso/OpcionesSociales';
import { Campo } from '@/componentes/ui/Campo';
import { AvisoError } from '@/componentes/ui/Superficies';
import { Texto } from '@/componentes/ui/Texto';
import { useSesion } from '@/sesion/ProveedorSesion';

/**
 * Acceso: la pantalla de `PantallaAcceso` de los portales en una columna.
 *
 * Dos pasos en la misma pantalla, como en la web: correo y contraseña, y si
 * la cuenta tiene la verificación en dos pasos, el código de seis dígitos que
 * llegó al correo. No hay que navegar al terminar: al abrirse la sesión, el
 * guardia de `(acceso)` deja de cumplirse y la app va sola al portal.
 */
export default function IniciarSesion() {
  /* La verificación anti-bots se resuelve mientras la persona escribe. */
  useEffect(() => prepararDesafio(), []);
  const { entrar, verificarMfa } = useSesion();

  const [email, setEmail] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [desafio, setDesafio] = useState<string | null>(null);
  const [codigo, setCodigo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const refClave = useRef<TextInputInstance>(null);

  const incompleto = desafio ? codigo.length !== 6 : !email.trim() || !contrasena;

  async function continuar() {
    if (incompleto || enviando) return;
    setEnviando(true);
    setError(null);
    try {
      if (desafio) {
        await verificarMfa(desafio, codigo);
      } else {
        const reto = await entrar(email.trim(), contrasena);
        if (reto) {
          setDesafio(reto.desafioId);
          setCodigo('');
          setEnviando(false);
        }
      }
      /* Con sesión, esta pantalla se desmonta: no hace falta soltar el botón. */
    } catch (problema: unknown) {
      setError(
        problema instanceof ErrorApi
          ? problema.codigo === 'SIN_CONEXION'
            ? '¡Tenemos problemas de conexión! Vuelve a intentarlo más tarde.'
            : problema.message
          : desafio
            ? 'No se pudo verificar el código'
            : 'No se pudo iniciar sesión',
      );
      setEnviando(false);
    }
  }

  const rotulo = enviando
    ? desafio
      ? 'Verificando…'
      : 'Entrando…'
    : desafio
      ? 'Verificar código'
      : 'Continuar';

  return (
    <MarcoAcceso
      titulo={desafio ? 'Verifica tu identidad' : undefined}
      descripcion={desafio ? `Ingresa el código de seis dígitos que enviamos a ${email}.` : 'Ingresa tus datos'}
      centrarContenido={!desafio}
      alVolver={desafio ? () => { setDesafio(null); setError(null); } : undefined}
      pie={
        <>
          <BotonAcceso rotulo={rotulo} cargando={enviando} disabled={incompleto} onPress={continuar} />
          {desafio && (
            <Texto tono="variante" style={estilos.ayuda}>
              Revisa también la carpeta de correo no deseado.
            </Texto>
          )}
        </>
      }
    >
      {desafio ? (
        <CodigoVerificacion
          etiqueta="Código de verificación"
          value={codigo}
          onChangeText={setCodigo}
          autoFocus
          editable={!enviando}
          onSubmitEditing={continuar}
        />
      ) : (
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
            returnKeyType="next"
            editable={!enviando}
            onSubmitEditing={() => refClave.current?.focus()}
          />
          <Campo
            acceso
            ref={refClave}
            etiqueta="Contraseña"
            clave
            value={contrasena}
            onChangeText={setContrasena}
            placeholder="••••••••"
            textContentType="password"
            autoComplete="current-password"
            returnKeyType="go"
            editable={!enviando}
            onSubmitEditing={continuar}
          />
          <Link href="/recuperar" asChild>
            <Texto tono="principal" variante="etiqueta" style={estilos.recuperar}>
              ¿Olvidaste tu contraseña?
            </Texto>
          </Link>
          <OpcionesSociales />
        </>
      )}
      {error && <AvisoError>{error}</AvisoError>}
    </MarcoAcceso>
  );
}

const estilos = StyleSheet.create({
  recuperar: { alignSelf: 'center', minHeight: 44, paddingVertical: 12, textDecorationLine: 'underline' },
  ayuda: { textAlign: 'center', fontSize: 13, lineHeight: 20 },
});
