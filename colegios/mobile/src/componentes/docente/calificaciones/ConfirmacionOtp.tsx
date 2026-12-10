import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ShieldCheck } from 'lucide-react-native';
import { CodigoVerificacion } from '@/componentes/acceso/CodigoVerificacion';
import { Boton } from '@/componentes/portal/Botones';
import { Hoja } from '@/componentes/portal/Hoja';
import { Texto } from '@/componentes/ui/Texto';
import { FUENTE, useTema } from '@/tema/tema';

/**
 * El segundo paso antes de registrar notas (`ConfirmacionOtpModal`): el
 * código de seis dígitos que llega al correo del docente. En la web es un
 * diálogo; en el teléfono, una hoja con el campo que autocompleta el código.
 */
export function ConfirmacionOtp({
  abierto,
  alCerrar,
  alConfirmar,
}: {
  abierto: boolean;
  alCerrar: () => void;
  alConfirmar: (codigo: string) => Promise<void>;
}) {
  const { c } = useTema();
  const [codigo, setCodigo] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cerrar = () => {
    if (guardando) return;
    setCodigo('');
    setError(null);
    alCerrar();
  };

  const confirmar = async () => {
    if (codigo.length !== 6 || guardando) return;
    setGuardando(true);
    setError(null);
    try {
      await alConfirmar(codigo);
      setCodigo('');
      alCerrar();
    } catch {
      setError('No pudimos confirmar el código. Verifica los 6 dígitos o solicita uno nuevo.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Hoja visible={abierto} alCerrar={cerrar}>
      <View style={estilos.cuerpo}>
        <ShieldCheck size={24} strokeWidth={1.8} color={c.primary} />
        <View style={{ gap: 8 }}>
          <Texto accessibilityRole="header" style={{ fontFamily: FUENTE.seminegrita, fontSize: 18, lineHeight: 24 }}>
            Confirma el cambio de nota
          </Texto>
          <Texto tono="variante" style={{ lineHeight: 20 }}>
            Enviamos un código de seguridad a tu correo. Vence en 10 minutos y se usa una sola vez.
          </Texto>
        </View>
        <CodigoVerificacion
          etiqueta="Código de 6 dígitos"
          value={codigo}
          onChangeText={setCodigo}
          editable={!guardando}
          autoFocus
          onSubmitEditing={() => void confirmar()}
        />
        {error && (
          <Texto accessibilityRole="alert" style={{ fontFamily: FUENTE.media, fontSize: 12, lineHeight: 20, color: c.error }}>
            {error}
          </Texto>
        )}
        <Boton
          rotulo={guardando ? 'Confirmando…' : 'Confirmar y guardar'}
          cargando={guardando}
          disabled={codigo.length !== 6}
          onPress={() => void confirmar()}
        />
      </View>
    </Hoja>
  );
}

const estilos = StyleSheet.create({
  cuerpo: { gap: 18, paddingHorizontal: 4, paddingTop: 8, paddingBottom: 8 },
});
