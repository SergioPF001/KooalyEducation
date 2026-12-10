import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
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
import {
  CalendarClock,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Circle,
  CircleCheck,
  EllipsisVertical,
  Eye,
  FileText,
  ImageIcon,
  Repeat,
  Trash2,
  type LucideIcon,
} from 'lucide-react-native';
import { formatoPeso, subirArchivo, type ArchivoLocal } from '@/api/archivos';
import { ErrorApi, mensajeAmable } from '@/api/errores';
import { Boton } from '@/componentes/portal/Botones';
import { Hoja } from '@/componentes/portal/Hoja';
import { sePuedeVer, useVistaArchivo } from '@/componentes/portal/VisorArchivo';
import { OpcionAdjuntar } from '@/componentes/mensajeria/Redactor';
import { Texto } from '@/componentes/ui/Texto';
import type { ArchivoAdjunto, BloqueArchivo } from '@/datos/docente/material/tipos';
import { aFechaLocal, aIsoFecha } from '@/datos/docente/material/util';
import { FUENTE, useTema } from '@/tema/tema';
import { elegirDocumentos, elegirFotos, tomarFoto } from './elegir';

/**
 * Las piezas sueltas del editor de material (`packages/api/src/material/
 * piezas.tsx`): cabecera, botones, campos, adjuntos y fechas. Nada de esto
 * sabe qué se está editando.
 */

/**
 * La cabecera del lector: el estado y las acciones de la pieza. En la web van
 * en una fila; en el teléfono no caben, así que el estado y el menú van
 * arriba y los botones, a todo el ancho, debajo. En los formularios, la
 * etiqueta es el interruptor de la visibilidad.
 */
export function CabeceraLector({
  estado,
  publicado,
  alAlternar,
  menu,
  children,
  compacto = false,
}: {
  estado: string;
  publicado: boolean;
  alAlternar?: () => void;
  /** El menú de los tres puntos, a la derecha del estado. */
  menu?: ReactNode;
  children?: ReactNode;
  compacto?: boolean;
}) {
  const { c } = useTema();
  const tono = publicado
    ? { fondo: c.successContainer, texto: c.onSuccessContainer }
    : { fondo: c.surfaceContainer, texto: c.onSurfaceVariant };

  const contenido = (
    <>
      <View style={[estilos.punto, { backgroundColor: tono.texto }]} />
      <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 12, lineHeight: 14, color: tono.texto }}>
        {estado}
      </Texto>
    </>
  );

  return (
    <View style={[estilos.cabeceraLector, compacto && { flexDirection: 'row', alignItems: 'center', gap: 10 }]}>
      <View style={estilos.filaEstado}>
        {alAlternar ? (
          <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: publicado }}
            accessibilityHint={publicado ? 'Pulsá para pasarlo a borrador' : 'Pulsá para publicarlo'}
            onPress={alAlternar}
            hitSlop={8}
            style={({ pressed }) => [estilos.chipEstado, { backgroundColor: tono.fondo, opacity: pressed ? 0.8 : 1 }]}
          >
            {contenido}
          </Pressable>
        ) : (
          <View style={[estilos.chipEstado, { backgroundColor: tono.fondo }]}>{contenido}</View>
        )}
        {!compacto && menu}
      </View>
      {children && <View style={[estilos.accionesLector, compacto && { flex: 1 }]}>{children}</View>}
      {compacto && menu}
    </View>
  );
}

/** El botón del lector: `h-9 rounded-[7px] px-4 text-[13px] font-semibold`. */
export function BotonLector({
  rotulo,
  alPulsar,
  principal = false,
  peligro = false,
  deshabilitado = false,
  cargando = false,
  Icono,
  style,
}: {
  rotulo: string;
  alPulsar: () => void;
  principal?: boolean;
  peligro?: boolean;
  deshabilitado?: boolean;
  cargando?: boolean;
  Icono?: LucideIcon;
  style?: StyleProp<ViewStyle>;
}) {
  const { c } = useTema();
  const color = principal ? c.onAction : peligro ? c.error : c.onSurface;
  const inactivo = deshabilitado || cargando;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inactivo, busy: cargando }}
      disabled={inactivo}
      onPress={alPulsar}
      style={({ pressed }) => [
        estilos.botonLector,
        principal
          ? { backgroundColor: pressed ? c.actionActive : c.action }
          : {
              borderWidth: 1,
              borderColor: peligro ? c.error : c.outlineVariant,
              backgroundColor: pressed ? (peligro ? c.errorContainer : c.surfaceContainer) : c.surface,
            },
        inactivo && { opacity: 0.4 },
        style,
      ]}
    >
      {cargando ? (
        <ActivityIndicator size="small" color={color} />
      ) : (
        Icono && <Icono size={15} strokeWidth={2} color={color} />
      )}
      <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 13, lineHeight: 20, color }}>{rotulo}</Texto>
    </Pressable>
  );
}

/** Etiqueta y control, con el espaciado que comparten todos los campos. */
export function Campo({
  etiqueta,
  children,
  style,
}: {
  etiqueta: string;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[estilos.campo, style]}>
      <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 13, lineHeight: 20 }}>{etiqueta}</Texto>
      {children}
    </View>
  );
}

/** El campo del formulario: `rounded-2xl border bg-surface-container-low px-4 py-3 text-sm`. */
export function CampoMaterial({ style, fondo, ...resto }: TextInputProps & { fondo?: 'bajo' | 'superficie' }) {
  const { c } = useTema();
  const [foco, setFoco] = useState(false);
  return (
    <TextInput
      placeholderTextColor={c.onSurfaceVariant}
      {...resto}
      onFocus={e => {
        setFoco(true);
        resto.onFocus?.(e);
      }}
      onBlur={e => {
        setFoco(false);
        resto.onBlur?.(e);
      }}
      style={[
        estilos.entrada,
        {
          color: c.onSurface,
          borderColor: foco ? c.primary : c.outlineVariant,
          backgroundColor: fondo === 'superficie' ? c.surface : c.surfaceContainerLow,
        },
        resto.multiline && { minHeight: 112, textAlignVertical: 'top', lineHeight: 22 },
        style,
      ]}
    />
  );
}

/**
 * Selector de tipo: una pastilla por opción, con su glifo. La elegida se
 * rellena con el contenedor de marca; el resto queda con borde de 1.
 */
export function SelectorTipo<T extends string>({
  opciones,
  valor,
  alCambiar,
}: {
  opciones: readonly { id: T; rotulo: string; Icono?: LucideIcon }[];
  valor: T;
  alCambiar: (valor: NoInfer<T>) => void;
}) {
  const { c } = useTema();
  return (
    <View style={estilos.tipos}>
      {opciones.map(({ id, rotulo, Icono }) => {
        const activo = id === valor;
        const color = activo ? c.primary : c.onSurface;
        return (
          <Pressable
            key={id}
            accessibilityRole="radio"
            accessibilityState={{ checked: activo }}
            onPress={() => alCambiar(id)}
            style={({ pressed }) => [
              estilos.tipo,
              activo
                ? { borderColor: c.primary, backgroundColor: c.primaryContainer }
                : { borderColor: c.outlineVariant, backgroundColor: pressed ? c.surfaceContainer : c.surface },
            ]}
          >
            {Icono && <Icono size={16} strokeWidth={1.75} color={color} />}
            <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 13, lineHeight: 20, color }}>{rotulo}</Texto>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Casilla con glifo suelto, sin contenedor: el mismo gesto del temario. */
export function Casilla({ activo, alCambiar, children }: { activo: boolean; alCambiar: () => void; children: string }) {
  const { c } = useTema();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: activo }}
      onPress={alCambiar}
      style={({ pressed }) => [
        estilos.casilla,
        { borderColor: c.outlineVariant, backgroundColor: pressed ? c.surfaceContainer : c.surfaceContainerLow },
      ]}
    >
      {activo ? (
        <Check size={16} strokeWidth={2.5} color={c.success} />
      ) : (
        <Circle size={16} strokeWidth={2} color={c.onSurfaceVariant} />
      )}
      <Texto style={{ flex: 1, fontFamily: FUENTE.media }}>{children}</Texto>
    </Pressable>
  );
}

/** El alta punteada de los portales: «Añadir material», «Añadir criterio». */
export function BotonPunteado({
  rotulo,
  alPulsar,
  Icono,
  deshabilitado,
}: {
  rotulo: string;
  alPulsar: () => void;
  Icono?: LucideIcon;
  deshabilitado?: boolean;
}) {
  const { c } = useTema();
  return (
    <Pressable
      accessibilityRole="button"
      disabled={deshabilitado}
      onPress={alPulsar}
      style={({ pressed }) => [
        estilos.punteado,
        {
          borderColor: pressed ? c.primary : c.outlineVariant,
          backgroundColor: pressed ? c.surfaceContainer : 'transparent',
          opacity: deshabilitado ? 0.5 : 1,
        },
      ]}
    >
      {Icono && <Icono size={18} strokeWidth={1.75} color={c.primary} />}
      <Texto style={{ flexShrink: 1, textAlign: 'center', fontFamily: FUENTE.seminegrita, color: c.primary }}>
        {rotulo}
      </Texto>
    </Pressable>
  );
}

/** Botón cuadrado de los controles de un adjunto. */
export function BotonFila({
  etiqueta,
  Icono,
  alPulsar,
  peligro = false,
  activo = false,
}: {
  etiqueta: string;
  Icono: LucideIcon;
  alPulsar: () => void;
  peligro?: boolean;
  activo?: boolean;
}) {
  const { c } = useTema();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      hitSlop={4}
      onPress={alPulsar}
      style={({ pressed }) => [
        estilos.botonFila,
        activo && { backgroundColor: c.primaryContainer },
        pressed && { backgroundColor: peligro ? c.errorContainer : c.surfaceContainer },
      ]}
    >
      <Icono size={16} strokeWidth={2} color={activo ? c.primary : peligro ? c.error : c.onSurfaceVariant} />
    </Pressable>
  );
}

/** Un adjunto dentro del contenido: su ficha y los controles para moverlo o quitarlo. */
export function FilaAdjunto({
  bloque,
  alSubir,
  alBajar,
  alQuitar,
}: {
  bloque: BloqueArchivo;
  alSubir: () => void;
  alBajar: () => void;
  alQuitar: () => void;
}) {
  const { c } = useTema();
  const Icono = bloque.tipo === 'imagen' ? ImageIcon : FileText;
  const { abrir, vista } = useVistaArchivo(bloque.archivoId, bloque.nombre);
  const previsualizable = sePuedeVer(bloque.nombre) && Boolean(bloque.archivoId) && !bloque.subiendo;

  return (
    <View style={[estilos.filaAdjunto, { borderColor: c.outlineVariant, backgroundColor: c.surfaceContainerLow }]}>
      <Icono size={16} strokeWidth={1.75} color={c.onSurfaceVariant} />
      <View style={estilos.flex}>
        <Texto numberOfLines={1} style={{ fontFamily: FUENTE.seminegrita, fontSize: 13, lineHeight: 20 }}>
          {bloque.nombre}
        </Texto>
        <Texto
          numberOfLines={1}
          style={{ fontSize: 11, lineHeight: 16, color: bloque.fallo ? c.error : c.onSurfaceVariant }}
        >
          {bloque.fallo ?? (bloque.subiendo ? 'Subiendo…' : bloque.peso)}
        </Texto>
      </View>
      {previsualizable && <BotonFila etiqueta="Vista previa" Icono={Eye} alPulsar={() => void abrir()} />}
      <BotonFila etiqueta="Subir" Icono={ChevronUp} alPulsar={alSubir} />
      <BotonFila etiqueta="Bajar" Icono={ChevronDown} alPulsar={alBajar} />
      <BotonFila etiqueta="Quitar" Icono={Trash2} alPulsar={alQuitar} peligro />
      {vista}
    </View>
  );
}

/**
 * La hoja de adjuntar: galería, cámara o documentos, lo que en la web es el
 * diálogo de archivos del navegador.
 */
export function HojaAdjuntar({
  visible,
  alCerrar,
  alElegir,
  soloPdf = false,
  multiple = true,
}: {
  visible: boolean;
  alCerrar: () => void;
  alElegir: (archivos: ArchivoLocal[]) => void;
  soloPdf?: boolean;
  multiple?: boolean;
}) {
  const tomar = (origen: () => Promise<ArchivoLocal[]>) => {
    alCerrar();
    /* La hoja se cierra antes de abrir el selector del sistema: dos modales
       a la vez se pisan en iOS. */
    setTimeout(() => {
      void origen().then(archivos => archivos.length > 0 && alElegir(archivos));
    }, 350);
  };
  return (
    <Hoja visible={visible} alCerrar={alCerrar} titulo={soloPdf ? 'Subir PDF' : 'Adjuntar'}>
      {!soloPdf && (
        <>
          <OpcionAdjuntar
            icono={ImageIcon}
            rotulo="Fotos"
            detalle="De la galería"
            alPulsar={() => tomar(() => elegirFotos(multiple))}
          />
          <OpcionAdjuntar
            icono={Camera}
            rotulo="Cámara"
            detalle="Tomar una foto ahora"
            alPulsar={() => tomar(tomarFoto)}
          />
        </>
      )}
      <OpcionAdjuntar
        icono={FileText}
        rotulo="Documento"
        detalle={soloPdf ? 'Un archivo PDF' : 'PDF, Word, Excel, PowerPoint o ZIP'}
        alPulsar={() => tomar(() => elegirDocumentos({ multiple, soloPdf }))}
      />
    </Hoja>
  );
}

const describirError = (problema: unknown, nombre: string) =>
  problema instanceof ErrorApi
    ? mensajeAmable(problema)
    : problema instanceof Error
      ? problema.message
      : `No se pudo subir ${nombre}`;

let siguiente = 0;

/**
 * Lista de adjuntos con sus dos gestos: reemplazar uno y sumar más. Cada
 * archivo sube en cuanto se elige y su ficha se completa al terminar; si
 * falla, se retira: dejarla haría creer que quedó adjunto.
 */
export function CamposArchivos({
  archivos,
  alCambiar,
  etiqueta,
  textoVacio = 'Subir archivo (imagen, PDF, Office o ZIP)',
}: {
  archivos: ArchivoAdjunto[];
  alCambiar: (archivos: ArchivoAdjunto[]) => void;
  etiqueta?: string;
  textoVacio?: string;
}) {
  const { c } = useTema();
  const [hoja, setHoja] = useState(false);
  const [reemplazandoId, setReemplazandoId] = useState<string | null>(null);
  const [fallo, setFallo] = useState<string | null>(null);
  const [avances, setAvances] = useState<Record<string, number>>({});

  /* La lista vigente se lee por referencia: entre que arranca una subida y
     termina, puede haberse elegido otro archivo. */
  const enCurso = useRef(archivos);
  useEffect(() => {
    enCurso.current = archivos;
  }, [archivos]);
  const cambiar = (lista: ArchivoAdjunto[]) => {
    enCurso.current = lista;
    alCambiar(lista);
  };

  const tomar = (elegidos: ArchivoLocal[]) => {
    setFallo(null);
    const fichas: ArchivoAdjunto[] = elegidos.map(a => ({
      id: `local-${Date.now()}-${++siguiente}`,
      nombre: a.nombre,
      peso: formatoPeso(a.bytes),
      local: a.uri,
    }));
    const primera = fichas[0];
    if (reemplazandoId && primera) cambiar(enCurso.current.map(a => (a.id === reemplazandoId ? primera : a)));
    else cambiar([...enCurso.current, ...fichas]);
    setReemplazandoId(null);

    elegidos.forEach((archivo, i) => {
      const ficha = fichas[i];
      if (!ficha) return;
      void subirArchivo('contenido', archivo, {
        alAvanzar: avance => setAvances(previos => ({ ...previos, [ficha.id]: avance })),
      })
        .then(guardado =>
          cambiar(
            enCurso.current.map(a =>
              a.id === ficha.id ? { ...a, archivoId: guardado.id, peso: formatoPeso(guardado.bytes) } : a
            )
          )
        )
        .catch((problema: unknown) => {
          setFallo(describirError(problema, archivo.nombre));
          cambiar(enCurso.current.filter(a => a.id !== ficha.id));
        });
    });
  };

  return (
    <Campo etiqueta={etiqueta ?? (archivos.length > 1 ? 'Archivos adjuntos' : 'Archivo adjunto')}>
      {fallo && (
        <Texto accessibilityRole="alert" style={{ fontFamily: FUENTE.media, fontSize: 12, color: c.error }}>
          {fallo}
        </Texto>
      )}
      {archivos.map(a => (
        <FilaArchivo
          key={a.id}
          archivo={a}
          avance={avances[a.id]}
          alReemplazar={() => {
            setReemplazandoId(a.id);
            setHoja(true);
          }}
          alQuitar={() => cambiar(archivos.filter(x => x.id !== a.id))}
        />
      ))}
      <BotonPunteado
        rotulo={archivos.length > 0 ? 'Añadir otro archivo' : textoVacio}
        alPulsar={() => {
          setReemplazandoId(null);
          setHoja(true);
        }}
      />
      <HojaAdjuntar visible={hoja} alCerrar={() => setHoja(false)} alElegir={tomar} multiple={!reemplazandoId} />
    </Campo>
  );
}

function FilaArchivo({
  archivo,
  avance,
  alReemplazar,
  alQuitar,
}: {
  archivo: ArchivoAdjunto;
  avance?: number;
  alReemplazar: () => void;
  alQuitar: () => void;
}) {
  const { c } = useTema();
  const { abrir, vista } = useVistaArchivo(archivo.archivoId ?? '', archivo.nombre);
  const listo = Boolean(archivo.archivoId);
  return (
    <View style={[estilos.archivo, { borderColor: c.outlineVariant, backgroundColor: c.surfaceContainerLow }]}>
      <FileText size={16} strokeWidth={1.5} color={c.onSurfaceVariant} />
      <View style={estilos.flex}>
        <Texto numberOfLines={1} style={{ fontFamily: FUENTE.media }}>
          {archivo.nombre}
        </Texto>
        <Texto variante="detalle" tono="variante">
          {listo ? archivo.peso : `Subiendo${avance ? ` ${avance}%` : '…'}`}
        </Texto>
      </View>
      {listo && sePuedeVer(archivo.nombre) && (
        <BotonFila etiqueta="Vista previa" Icono={Eye} alPulsar={() => void abrir()} />
      )}
      <BotonFila etiqueta={`Reemplazar ${archivo.nombre}`} Icono={Repeat} alPulsar={alReemplazar} />
      <BotonFila etiqueta={`Quitar ${archivo.nombre}`} Icono={Trash2} alPulsar={alQuitar} peligro />
      {vista}
    </View>
  );
}

const FORMATO = new Intl.DateTimeFormat('es-PE', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

/**
 * Fecha y hora (`SelectorFecha` en modo `fechaHora`): el selector del
 * sistema. El valor viaja como `AAAA-MM-DDTHH:mm` en hora local, igual que el
 * `datetime-local` de la web.
 */
export function SelectorFechaHora({
  valor,
  alCambiar,
  etiqueta,
  placeholder,
  minimo,
}: {
  valor: string;
  alCambiar: (valor: string) => void;
  etiqueta: string;
  placeholder: string;
  minimo?: string;
}) {
  const { c, oscuro } = useTema();
  const [abierto, setAbierto] = useState(false);
  const iso = aIsoFecha(valor);
  const minimoIso = minimo ? aIsoFecha(minimo) : null;
  const inicial = () => (iso ? new Date(iso) : minimoIso ? new Date(minimoIso) : new Date());
  const [borrador, setBorrador] = useState(inicial);

  if (Platform.OS === 'web') {
    return (
      <CampoMaterial
        value={valor}
        onChangeText={alCambiar}
        placeholder="AAAA-MM-DDTHH:mm"
        accessibilityLabel={etiqueta}
      />
    );
  }

  const abrir = () => {
    if (Platform.OS === 'android') {
      const base = inicial();
      DateTimePickerAndroid.open({
        value: base,
        mode: 'date',
        minimumDate: minimoIso ? new Date(minimoIso) : undefined,
        onChange: (evento, fecha) => {
          if (evento.type !== 'set' || !fecha) return;
          DateTimePickerAndroid.open({
            value: base,
            mode: 'time',
            is24Hour: true,
            onChange: (eventoHora, hora) => {
              if (eventoHora.type !== 'set' || !hora) return;
              const elegida = new Date(fecha);
              elegida.setHours(hora.getHours(), hora.getMinutes(), 0, 0);
              alCambiar(aFechaLocal(elegida.toISOString()));
            },
          });
        },
      });
      return;
    }
    setBorrador(inicial());
    setAbierto(true);
  };

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${etiqueta}: ${iso ? FORMATO.format(new Date(iso)) : 'sin elegir'}`}
        onPress={abrir}
        style={({ pressed }) => [
          estilos.entrada,
          estilos.selectorFecha,
          { borderColor: pressed ? c.primary : c.outlineVariant, backgroundColor: c.surfaceContainerLow },
        ]}
      >
        <Texto numberOfLines={1} style={{ flex: 1, color: iso ? c.onSurface : c.onSurfaceVariant }}>
          {iso ? FORMATO.format(new Date(iso)) : placeholder}
        </Texto>
        <CalendarClock size={16} strokeWidth={1.75} color={c.onSurfaceVariant} />
      </Pressable>
      <Hoja visible={abierto} alCerrar={() => setAbierto(false)} titulo={etiqueta}>
        <DateTimePicker
          value={borrador}
          mode="datetime"
          display="inline"
          minimumDate={minimoIso ? new Date(minimoIso) : undefined}
          locale="es-PE"
          themeVariant={oscuro ? 'dark' : 'light'}
          accentColor={c.primary}
          onChange={(_, fecha) => fecha && setBorrador(fecha)}
        />
        <View style={estilos.pieFecha}>
          {valor !== '' && (
            <BotonLector
              rotulo="Quitar fecha"
              alPulsar={() => {
                alCambiar('');
                setAbierto(false);
              }}
            />
          )}
          <Boton
            rotulo="Listo"
            style={estilos.flex}
            onPress={() => {
              alCambiar(aFechaLocal(borrador.toISOString()));
              setAbierto(false);
            }}
          />
        </View>
      </Hoja>
    </>
  );
}

/**
 * El menú de los tres puntos del lector: si la pieza la ven los alumnos o
 * sigue en borrador, planteado como las dos opciones con una marca en la
 * vigente. Elegir la vigente no llama al servidor.
 */
export function MenuEstado({ publicado, alCambiar }: { publicado: boolean; alCambiar: (publicado: boolean) => void }) {
  const { c } = useTema();
  const [abierto, setAbierto] = useState(false);
  const elegir = (valor: boolean) => {
    setAbierto(false);
    if (valor !== publicado) alCambiar(valor);
  };
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Más opciones"
        onPress={() => setAbierto(true)}
        style={({ pressed }) => [
          estilos.tresPuntos,
          { borderColor: c.outlineVariant, backgroundColor: pressed ? c.surfaceContainer : c.surface },
        ]}
      >
        <EllipsisVertical size={18} strokeWidth={1.5} color={c.onSurfaceVariant} />
      </Pressable>
      <Hoja visible={abierto} alCerrar={() => setAbierto(false)} titulo="Visibilidad">
        <OpcionEstado
          activa={publicado}
          titulo="Publicado"
          detalle="Los alumnos lo ven dentro del curso."
          alPulsar={() => elegir(true)}
        />
        <OpcionEstado
          activa={!publicado}
          titulo="Borrador"
          detalle="Queda oculto hasta que lo publiques."
          alPulsar={() => elegir(false)}
        />
      </Hoja>
    </>
  );
}

function OpcionEstado({
  activa,
  titulo,
  detalle,
  alPulsar,
}: {
  activa: boolean;
  titulo: string;
  detalle: string;
  alPulsar: () => void;
}) {
  const { c } = useTema();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: activa }}
      onPress={alPulsar}
      style={({ pressed }) => [estilos.opcionEstado, (pressed || activa) && { backgroundColor: c.surfaceContainer }]}
    >
      <View style={estilos.flex}>
        <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 15 }}>{titulo}</Texto>
        <Texto variante="detalle" tono="variante">
          {detalle}
        </Texto>
      </View>
      {activa && <Check size={18} strokeWidth={2} color={c.primary} />}
    </Pressable>
  );
}

/** Qué salió mal al guardar, en la caja roja del formulario. */
export function AvisoFallo({ children }: { children: string }) {
  const { c } = useTema();
  return (
    <View
      accessibilityRole="alert"
      style={[estilos.aviso, { borderColor: c.outlineVariant, backgroundColor: c.errorContainer }]}
    >
      <Texto style={{ fontFamily: FUENTE.media, fontSize: 13, color: c.onErrorContainer }}>{children}</Texto>
    </View>
  );
}

/** La confirmación del último guardado, para que se vea que se guardó. */
export function AvisoGuardado({ children }: { children: string }) {
  const { c } = useTema();
  return (
    <View accessibilityRole="alert" style={[estilos.guardado, { backgroundColor: c.successContainer }]}>
      <CircleCheck size={16} strokeWidth={2} color={c.onSuccessContainer} />
      <Texto style={{ flex: 1, fontFamily: FUENTE.media, fontSize: 13, color: c.onSuccessContainer }}>{children}</Texto>
    </View>
  );
}

const estilos = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  cabeceraLector: { gap: 12 },
  filaEstado: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  chipEstado: {
    height: 26,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    borderRadius: 13,
  },
  punto: { width: 7, height: 7, borderRadius: 4 },
  accionesLector: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  botonLector: {
    minHeight: 40,
    paddingHorizontal: 16,
    borderRadius: 7,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  campo: { gap: 8 },
  entrada: {
    minHeight: 46,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontFamily: FUENTE.normal,
    fontSize: 14,
  },
  tipos: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tipo: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    borderRadius: 7,
    borderWidth: 1,
  },
  casilla: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  punteado: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
    borderRadius: 7,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  botonFila: { width: 34, height: 34, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  filaAdjunto: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    paddingLeft: 16,
    paddingRight: 8,
    paddingVertical: 8,
  },
  archivo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 16,
    paddingLeft: 16,
    paddingRight: 6,
    paddingVertical: 8,
  },
  selectorFecha: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pieFecha: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 8 },
  tresPuntos: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  opcionEstado: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  aviso: { borderWidth: 1, borderRadius: 16, padding: 12 },
  guardado: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 7,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
});
