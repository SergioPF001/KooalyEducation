import { useEffect, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { CalendarDays, Check, Eye, EyeOff, Lock, type LucideIcon } from 'lucide-react-native';
import { FUENTE, useTema } from '@/tema/tema';
import { Texto } from '@/componentes/ui/Texto';
import { Boton } from './Botones';
import { Hoja } from './Hoja';

/**
 * Las piezas de formulario de los portales —las del perfil y de las
 * entregas—: tarjeta de apartado, campo con su icono, valor de solo lectura
 * con candado, campo de texto, interruptor, contraseña y fecha.
 */

/** Apartado: el canto lo dibuja la sombra; la única línea es la del título. */
export function TarjetaApartado({
  titulo,
  subtitulo,
  children,
  style,
}: {
  titulo: string;
  subtitulo?: string;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { c, oscuro, sombra } = useTema();
  return (
    <View
      style={[
        estilos.apartado,
        { backgroundColor: oscuro ? c.surfaceContainerLow : c.surface, boxShadow: oscuro ? undefined : sombra.sm },
        style,
      ]}
    >
      <View style={[estilos.cabeceraApartado, { borderBottomColor: c.outlineVariant }]}>
        <Texto accessibilityRole="header" style={{ fontFamily: FUENTE.seminegrita, fontSize: 16, lineHeight: 24 }}>
          {titulo}
        </Texto>
        {subtitulo && (
          <Texto tono="variante" style={{ marginTop: 4 }}>
            {subtitulo}
          </Texto>
        )}
      </View>
      <View style={estilos.cuerpoApartado}>{children}</View>
    </View>
  );
}

export function Campo({ icono: Icono, etiqueta, children }: { icono: LucideIcon; etiqueta: string; children: ReactNode }) {
  const { c } = useTema();
  return (
    <View style={estilos.campo}>
      <View style={estilos.etiqueta}>
        <Icono size={16} strokeWidth={1.75} color={c.onSurfaceVariant} />
        <Texto variante="etiqueta">{etiqueta}</Texto>
      </View>
      {children}
    </View>
  );
}

/** Lo que registra el colegio: con candado, porque no se cambia desde aquí. */
export function SoloLectura({ children }: { children: ReactNode }) {
  const { c } = useTema();
  return (
    <View style={[estilos.caja, estilos.soloLectura, { borderColor: c.outlineVariant, backgroundColor: c.surfaceContainerLow }]}>
      <Texto numberOfLines={1} style={{ flex: 1 }}>
        {children}
      </Texto>
      <Lock size={13} strokeWidth={1.75} color={c.onSurfaceVariant} />
    </View>
  );
}

export function CampoTexto({ style, ...resto }: TextInputProps) {
  const { c } = useTema();
  const [foco, setFoco] = useState(false);
  return (
    <TextInput
      placeholderTextColor={c.onSurfaceVariant}
      onFocus={(e) => {
        setFoco(true);
        resto.onFocus?.(e);
      }}
      onBlur={(e) => {
        setFoco(false);
        resto.onBlur?.(e);
      }}
      style={[
        estilos.caja,
        estilos.texto,
        {
          color: c.onSurface,
          borderColor: foco ? c.primary : c.outlineVariant,
          backgroundColor: c.surfaceContainerLow,
        },
        resto.multiline && { minHeight: 104, textAlignVertical: 'top', paddingTop: 10 },
        style,
      ]}
      {...resto}
    />
  );
}

/** Contraseña con el ojo para verla, sin mayúscula ni corrector (iOS los pone). */
export function CampoClave({
  valor,
  alCambiar,
  placeholder = '••••••••',
  deshabilitado,
  nueva = false,
  autoFocus,
}: {
  valor: string;
  alCambiar: (v: string) => void;
  placeholder?: string;
  deshabilitado?: boolean;
  nueva?: boolean;
  autoFocus?: boolean;
}) {
  const { c } = useTema();
  const [ver, setVer] = useState(false);
  return (
    <View>
      <TextInput
        value={valor}
        onChangeText={alCambiar}
        secureTextEntry={!ver}
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        autoFocus={autoFocus}
        textContentType={nueva ? 'newPassword' : 'password'}
        autoComplete={nueva ? 'new-password' : 'current-password'}
        editable={!deshabilitado}
        placeholder={placeholder}
        placeholderTextColor={c.onSurfaceVariant}
        style={[
          estilos.caja,
          estilos.texto,
          {
            paddingRight: 44,
            color: c.onSurface,
            borderColor: c.outlineVariant,
            backgroundColor: c.surfaceContainer,
            borderRadius: 7,
            opacity: deshabilitado ? 0.6 : 1,
          },
        ]}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={ver ? 'Ocultar contraseña' : 'Mostrar contraseña'}
        hitSlop={8}
        onPress={() => setVer((v) => !v)}
        style={estilos.ojo}
      >
        {ver ? <EyeOff size={17} strokeWidth={1.8} color={c.onSurfaceVariant} /> : <Eye size={17} strokeWidth={1.8} color={c.onSurfaceVariant} />}
      </Pressable>
    </View>
  );
}

/** El interruptor de los portales: `h-6 w-11`, primario encendido. */
export function Interruptor({
  activo,
  alCambiar,
  deshabilitado,
  ocupado,
  etiqueta,
}: {
  activo: boolean;
  alCambiar: () => void;
  deshabilitado?: boolean;
  ocupado?: boolean;
  etiqueta: string;
}) {
  const { c } = useTema();
  const [posicion] = useState(() => new Animated.Value(activo ? 1 : 0));
  useEffect(() => {
    Animated.timing(posicion, { toValue: activo ? 1 : 0, duration: 150, useNativeDriver: true }).start();
  }, [activo, posicion]);

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={etiqueta}
      accessibilityState={{ checked: activo, disabled: deshabilitado, busy: ocupado }}
      disabled={deshabilitado || ocupado}
      onPress={alCambiar}
      hitSlop={8}
      style={[
        estilos.interruptor,
        { backgroundColor: activo ? c.primary : c.surfaceContainerHighest, opacity: deshabilitado ? 0.5 : ocupado ? 0.7 : 1 },
      ]}
    >
      <Animated.View
        style={[
          estilos.perilla,
          { backgroundColor: c.surface, transform: [{ translateX: posicion.interpolate({ inputRange: [0, 1], outputRange: [0, 20] }) }] },
        ]}
      />
    </Pressable>
  );
}

/** El aviso bajo un formulario: error en rojo o confirmación en verde. */
export function AvisoFormulario({ tipo, children }: { tipo: 'ok' | 'error'; children: ReactNode }) {
  const { c } = useTema();
  if (tipo === 'ok') {
    return (
      <View accessibilityRole="alert" style={estilos.ok}>
        <Check size={15} strokeWidth={2.25} color={c.tertiary} />
        <Texto style={{ fontFamily: FUENTE.media, color: c.tertiary }}>{children}</Texto>
      </View>
    );
  }
  return (
    <View accessibilityRole="alert" style={[estilos.error, { backgroundColor: c.errorContainer }]}>
      <Texto style={{ color: c.error }}>{children}</Texto>
    </View>
  );
}

/** Botón principal con su estado de carga, alineado a la derecha tras un filete. */
export function PieFormulario({
  rotulo,
  enCurso,
  rotuloEnCurso,
  deshabilitado,
  alPulsar,
  aviso,
}: {
  rotulo: string;
  enCurso: boolean;
  rotuloEnCurso: string;
  deshabilitado?: boolean;
  alPulsar: () => void;
  aviso?: ReactNode;
}) {
  const { c } = useTema();
  return (
    <View style={[estilos.pie, { borderTopColor: c.outlineVariant }]}>
      {aviso}
      <Boton rotulo={enCurso ? rotuloEnCurso : rotulo} disabled={deshabilitado || enCurso} onPress={alPulsar} />
    </View>
  );
}

const FORMATO_FECHA = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'long', year: 'numeric' });

/** `AAAA-MM-DD` ↔ `Date` a mediodía local: así ningún huso lo corre de día. */
const aFecha = (iso: string) => (iso ? new Date(`${iso}T12:00:00`) : new Date(2010, 0, 1, 12));
const aIso = (fecha: Date) =>
  `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`;

/**
 * Una fecha (`SelectorFecha` en modo fecha): el calendario del sistema, que es
 * lo que espera quien usa un teléfono. En iOS sube en una hoja; en Android, el
 * diálogo propio.
 */
export function SelectorFecha({
  valor,
  alCambiar,
  maximo,
  etiqueta,
}: {
  valor: string;
  alCambiar: (iso: string) => void;
  maximo?: Date;
  etiqueta: string;
}) {
  const { c, oscuro } = useTema();
  const [abierto, setAbierto] = useState(false);
  const [borrador, setBorrador] = useState(() => aFecha(valor));

  if (Platform.OS === 'web') {
    return <CampoTexto value={valor} onChangeText={alCambiar} placeholder="AAAA-MM-DD" accessibilityLabel={etiqueta} />;
  }

  const abrir = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: aFecha(valor),
        mode: 'date',
        maximumDate: maximo,
        onChange: (evento, fecha) => {
          if (evento.type === 'set' && fecha) alCambiar(aIso(fecha));
        },
      });
      return;
    }
    setBorrador(aFecha(valor));
    setAbierto(true);
  };

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${etiqueta}: ${valor ? FORMATO_FECHA.format(aFecha(valor)) : 'sin elegir'}`}
        onPress={abrir}
        style={[estilos.caja, estilos.soloLectura, { borderColor: c.outlineVariant, backgroundColor: c.surfaceContainerLow }]}
      >
        <Texto style={{ flex: 1, color: valor ? c.onSurface : c.onSurfaceVariant }}>
          {valor ? FORMATO_FECHA.format(aFecha(valor)) : 'Elegir fecha'}
        </Texto>
        <CalendarDays size={16} strokeWidth={1.75} color={c.onSurfaceVariant} />
      </Pressable>
      <Hoja visible={abierto} alCerrar={() => setAbierto(false)} titulo={etiqueta}>
        <DateTimePicker
          value={borrador}
          mode="date"
          display="inline"
          maximumDate={maximo}
          locale="es-PE"
          themeVariant={oscuro ? 'dark' : 'light'}
          accentColor={c.primary}
          onChange={(_, fecha) => fecha && setBorrador(fecha)}
        />
        <Boton
          rotulo="Listo"
          onPress={() => {
            alCambiar(aIso(borrador));
            setAbierto(false);
          }}
        />
      </Hoja>
    </>
  );
}

/** Una vuelta de rueda en línea, para lo que se carga dentro de una tarjeta. */
export function Girando() {
  const { c } = useTema();
  return <ActivityIndicator size="small" color={c.primary} />;
}

const estilos = StyleSheet.create({
  apartado: { borderRadius: 16, padding: 20 },
  cabeceraApartado: { borderBottomWidth: 1, paddingBottom: 14, marginBottom: 18 },
  cuerpoApartado: { gap: 16 },
  campo: { gap: 8 },
  etiqueta: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  caja: { minHeight: 42, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12 },
  soloLectura: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 9 },
  texto: { fontFamily: FUENTE.normal, fontSize: 14, paddingVertical: 9 },
  ojo: { position: 'absolute', right: 0, top: 0, bottom: 0, width: 42, alignItems: 'center', justifyContent: 'center' },
  interruptor: { width: 44, height: 24, borderRadius: 12, padding: 2, justifyContent: 'center' },
  perilla: { width: 20, height: 20, borderRadius: 10 },
  ok: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  error: { borderRadius: 7, paddingHorizontal: 12, paddingVertical: 8 },
  pie: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 16,
    borderTopWidth: 1,
    paddingTop: 16,
  },
});
