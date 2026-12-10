import { useEffect, useState } from 'react';
import {
  Linking,
  PanResponder,
  Pressable,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type ViewStyle,
} from 'react-native';
import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { X } from 'lucide-react-native';
import type { AnuncioVigente } from '@contrato';
import { api } from '@/api/endpoints';
import { fuenteArchivo } from '@/api/archivos';
import { useConsulta } from '@/consultas/useConsulta';
import { FUENTE, useTema } from '@/tema/tema';
import { Esqueleto } from '@/componentes/ui/Esqueleto';
import { Texto } from '@/componentes/ui/Texto';

/**
 * La cartelera del colegio arriba del inicio (`CarteleraDelPortal`): los
 * mismos anuncios que en la web, con cada pieza donde la ubicó el colegio.
 * Uno solo es una tarjeta; varios, un carrusel que avanza solo y se desliza.
 */

const ALTO = 136;
const MARGEN_X = 20;
const MARGEN_Y = 16;
const SEPARACION = 16;
const RESERVA_CIERRE = 28;
const ALTO_BOTON = 32;
const ESPACIO_BOTON = 12;
const INTERVALO_MS = 7000;
const AZUL_CLARO = '#2d6ef0';
const AZUL_OSCURO = '#5c8ff5';

/** El enlace reservado para abrir el chat de Nexa desde un anuncio. */
const ENLACE_NEXA = '/nexa';
type Portal = 'alumno' | 'docente' | 'apoderado';

/** Las rutas de cada portal web que tienen pantalla en la app. */
const RUTAS_APP: Record<Portal, Record<string, Href>> = {
  alumno: {
    '/home': '/alumno',
    '/tareas': '/alumno/tareas',
    '/horario': '/alumno/horario',
    '/notas': '/alumno/notas',
    '/mensajes': '/alumno/mensajes',
    '/perfil': '/alumno/perfil',
    '/foro': '/alumno/foro',
    '/evaluar-docentes': '/alumno/evaluar-docentes',
    [ENLACE_NEXA]: '/alumno/nexa',
  },
  docente: {
    '/home': '/docente',
    '/tareas': '/docente/tareas',
    '/horario': '/docente/horario',
    '/calificaciones': '/docente/calificaciones',
    '/mensajes': '/docente/mensajes',
    '/perfil': '/docente/perfil',
    '/foro': '/docente/foro',
    [ENLACE_NEXA]: '/docente/nexa',
  },
  apoderado: {
    '/home': '/apoderado',
    '/notas': '/apoderado/notas',
    '/horario': '/apoderado/horario',
    '/pagos': '/apoderado/pagos',
    '/mensajes': '/apoderado/mensajes',
    '/perfil': '/apoderado/perfil',
    [ENLACE_NEXA]: '/apoderado/nexa',
  },
};

/** Qué hace el botón del anuncio en la app; `null` = no hay a dónde ir. */
function destinoDe(enlace: string | null, portal: Portal): (() => void) | null {
  if (!enlace) return null;
  if (/^https?:\/\//.test(enlace)) return () => void Linking.openURL(enlace);
  const ruta = RUTAS_APP[portal][enlace];
  return ruta ? () => router.push(ruta) : null;
}

/** `rgba()` del color del colegio con su intensidad; `factor` lo baja en oscuro. */
function difuminado(a: AnuncioVigente, color: string, factor: number): string {
  const n = Number.parseInt(color.slice(1), 16);
  const alfa = ((a.fondoIntensidad / 100) * factor).toFixed(3);
  const tono = `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alfa})`;
  const firme = 100 - a.fondoSuavidad;
  return `radial-gradient(ellipse ${a.fondoAlcance}% ${a.fondoAlcance * 2.25}% at ${a.fondoX}% ${a.fondoY}%, ${tono} 0%, ${tono} ${firme}%, transparent 100%)`;
}

/** Lo que cada anuncio cerrado deja de verse mientras la app siga abierta. */
const cerradosEnSesion = new Set<string>();

export function Cartelera({ estilo, portal }: { estilo?: ViewStyle; portal: Portal }) {
  const { datos } = useConsulta((senal) => api.anunciosVigentes(senal), [], { temas: ['contenido'] });
  const [cerrados, setCerrados] = useState(() => [...cerradosEnSesion]);

  const visibles = datos?.filter((a) => !cerrados.includes(a.id)) ?? [];
  if (visibles.length === 0) return null;

  const cerrar = (id: string) => {
    cerradosEnSesion.add(id);
    setCerrados([...cerradosEnSesion]);
  };

  return (
    <View style={estilo}>
      <Carrusel anuncios={visibles} alCerrar={cerrar} portal={portal} />
    </View>
  );
}

function Carrusel({ anuncios, alCerrar, portal }: { anuncios: AnuncioVigente[]; alCerrar: (id: string) => void; portal: Portal }) {
  const { c, oscuro } = useTema();
  const [elegido, setElegido] = useState(0);
  const [ancho, setAncho] = useState(0);
  const n = anuncios.length;
  const actual = Math.min(elegido, n - 1);
  const [pausado, setPausado] = useState(false);

  /* Mientras se arrastra no avanza solo; al soltar, el plazo empieza de nuevo. */
  useEffect(() => {
    if (n < 2 || pausado) return;
    const reloj = setInterval(() => setElegido((i) => (i + 1) % n), INTERVALO_MS);
    return () => clearInterval(reloj);
  }, [n, pausado]);

  /* Deslizar de lado cambia de anuncio; un toque sigue siendo un toque. */
  const [gesto] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderGrant: () => setPausado(true),
      onPanResponderRelease: (_, g) => {
        setPausado(false);
        if (g.dx <= -50) setElegido((i) => i + 1);
        else if (g.dx >= 50) setElegido((i) => i - 1);
      },
      onPanResponderTerminate: () => setPausado(false),
    }),
  );

  /* El índice puede salirse de rango al deslizar: se acota al pintar. */
  const indice = ((actual % n) + n) % n;
  const anuncio = anuncios[indice];
  if (!anuncio) return null;

  return (
    <View style={estilos.carrusel}>
      <View
        {...gesto.panHandlers}
        onLayout={(e: LayoutChangeEvent) => setAncho(e.nativeEvent.layout.width)}
        style={estilos.marco}
      >
        {ancho > 0 && <TarjetaAnuncio key={anuncio.id} anuncio={anuncio} ancho={ancho} alCerrar={() => alCerrar(anuncio.id)} portal={portal} />}
      </View>
      {n > 1 && (
        <View style={[estilos.puntos, { backgroundColor: oscuro ? c.surfaceContainer : c.surfaceContainerHigh }]}>
          {anuncios.map((a, i) => (
            <Pressable
              key={a.id}
              accessibilityRole="button"
              accessibilityLabel={`Ver el anuncio ${i + 1} de ${n}`}
              onPress={() => setElegido(i)}
              hitSlop={6}
              style={[
                estilos.punto,
                i === indice
                  ? { width: 28, backgroundColor: c.primary }
                  : { backgroundColor: oscuro ? 'rgba(160,160,170,0.5)' : '#ffffff' },
              ]}
            />
          ))}
        </View>
      )}
    </View>
  );
}

function TarjetaAnuncio({
  anuncio,
  ancho,
  alCerrar,
  portal,
}: {
  anuncio: AnuncioVigente;
  ancho: number;
  alCerrar: () => void;
  portal: Portal;
}) {
  if (anuncio.diseno === 'imagen') return <CartelDeImagen anuncio={anuncio} ancho={ancho} alCerrar={alCerrar} portal={portal} />;
  return <TarjetaLibre anuncio={anuncio} ancho={ancho} alCerrar={alCerrar} portal={portal} />;
}

/**
 * La tarjeta: el fondo con el difuminado de color, y la imagen, el texto y el
 * botón donde los ubicó el colegio. Las mismas cuentas que `ubicar` y
 * `ubicarJunto` de la web, hechas en píxeles sobre el ancho medido.
 */
function TarjetaLibre({ anuncio, ancho, alCerrar, portal }: { anuncio: AnuncioVigente; ancho: number; alCerrar: () => void; portal: Portal }) {
  const { c, oscuro, sombra } = useTema();
  const [proporcion, setProporcion] = useState(1);
  const [cargada, setCargada] = useState(false);
  const [fallida, setFallida] = useState(false);
  const [altoTexto, setAltoTexto] = useState(0);
  const [anchoBoton, setAnchoBoton] = useState(0);
  const [altoBoton, setAltoBoton] = useState(ALTO_BOTON);

  const accion = destinoDe(anuncio.enlace, portal);
  const conBoton = Boolean(anuncio.textoBoton && accion);
  const imagen = anuncio.imagenArchivoId && !fallida ? anuncio.imagenArchivoId : null;

  const altoImagen = ((ALTO - MARGEN_Y * 2) * anuncio.imagenTam) / 100;
  const anchoImagen = Math.min(altoImagen * proporcion, ancho - MARGEN_X * 2);
  const libreX = (pieza: number, x: number) => MARGEN_X + ((ancho - MARGEN_X * 2 - pieza) * x) / 100;
  const libreY = (pieza: number, y: number) => MARGEN_Y + ((ALTO - MARGEN_Y * 2 - pieza) * y) / 100;
  const bordeImagen = libreX(anchoImagen, anuncio.imagenX) + anchoImagen + SEPARACION;
  const junto = (x: number) => Boolean(imagen) && anuncio.imagenX <= x;

  /* En un teléfono el ancho que pidió el colegio puede no caber entre los
     márgenes: se acota para que el título corte con «…» dentro de la tarjeta. */
  const anchoTextoPedido = Math.min((ancho * anuncio.textoAncho) / 100, ancho - MARGEN_X * 2);
  let izquierdaTexto: number;
  let anchoTexto: number;
  if (junto(anuncio.textoX)) {
    izquierdaTexto = Math.max(libreX(anchoTextoPedido, anuncio.textoX), bordeImagen);
    anchoTexto = Math.min(anchoTextoPedido, ancho - izquierdaTexto - (MARGEN_X + RESERVA_CIERRE));
  } else {
    izquierdaTexto = libreX(anchoTextoPedido, anuncio.textoX);
    anchoTexto = anchoTextoPedido;
  }
  let arribaTexto = libreY(altoTexto, anuncio.textoY);

  let izquierdaBoton = junto(anuncio.botonX)
    ? Math.max(libreX(anchoBoton, anuncio.botonX), bordeImagen)
    : libreX(anchoBoton, anuncio.botonX);
  let arribaBoton = libreY(altoBoton, anuncio.botonY);

  /* Texto y botón a la derecha de la imagen, el botón debajo: en columna. */
  if (conBoton && altoTexto > 0 && junto(anuncio.textoX) && junto(anuncio.botonX) && anuncio.botonY >= anuncio.textoY) {
    const bloque = altoTexto + ESPACIO_BOTON + ALTO_BOTON;
    arribaTexto = MARGEN_Y + ((ALTO - MARGEN_Y * 2 - bloque) * anuncio.textoY) / 100;
    arribaBoton = arribaTexto + altoTexto + ESPACIO_BOTON;
  }
  izquierdaBoton = Math.min(izquierdaBoton, ancho - MARGEN_X - anchoBoton);

  return (
    <View
      style={[
        estilos.tarjeta,
        {
          backgroundColor: oscuro ? c.surfaceContainerLow : c.surface,
          boxShadow: oscuro ? undefined : sombra.sm,
        },
      ]}
    >
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            experimental_backgroundImage: difuminado(
              anuncio,
              anuncio.fondoColor ?? (oscuro ? AZUL_OSCURO : AZUL_CLARO),
              oscuro ? 0.8 : 1,
            ),
          },
        ]}
      />

      {imagen && (
        <View
          style={{
            position: 'absolute',
            left: libreX(anchoImagen, anuncio.imagenX),
            top: libreY(altoImagen, anuncio.imagenY),
            width: anchoImagen,
            height: altoImagen,
          }}
        >
          {!cargada && <Esqueleto ancho={altoImagen} alto={altoImagen} radio={12} style={StyleSheet.absoluteFill} />}
          <Image
            source={{ ...fuenteArchivo(imagen), isAnimated: anuncio.enlace === ENLACE_NEXA }}
            contentFit="contain"
            autoplay
            onLoad={(e) => {
              setCargada(true);
              const { width, height } = e.source;
              if (width && height) setProporcion(width / height);
            }}
            onError={() => setFallida(true)}
            style={{ width: '100%', height: '100%', opacity: cargada ? 1 : 0 }}
          />
        </View>
      )}

      <View
        onLayout={(e) => setAltoTexto(e.nativeEvent.layout.height)}
        style={{ position: 'absolute', left: izquierdaTexto, top: arribaTexto, width: Math.max(anchoTexto, 80), gap: 4 }}
      >
        <Texto numberOfLines={1} style={{ fontFamily: FUENTE.negrita, fontSize: 17, lineHeight: 22 }}>
          {anuncio.titulo}
        </Texto>
        {anuncio.descripcion ? (
          <Texto numberOfLines={2} tono="variante" style={{ fontFamily: FUENTE.media, fontSize: 13, lineHeight: 20 }}>
            {anuncio.descripcion}
          </Texto>
        ) : null}
      </View>

      {anuncio.enlace === ENLACE_NEXA && accion && (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="Abrir chat de Nexa IA"
          onPress={accion}
          style={StyleSheet.absoluteFill}
        />
      )}

      {conBoton && accion && (
        <Pressable
          accessibilityRole="button"
          onPress={accion}
          onLayout={(e) => {
            setAnchoBoton(e.nativeEvent.layout.width);
            setAltoBoton(e.nativeEvent.layout.height);
          }}
          style={({ pressed }) => [
            estilos.botonAnuncio,
            { left: izquierdaBoton, top: arribaBoton, backgroundColor: pressed ? c.actionActive : c.action },
          ]}
        >
          <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 13, color: c.onAction }}>{anuncio.textoBoton}</Texto>
        </Pressable>
      )}

      <BotonCerrar alCerrar={alCerrar} />
    </View>
  );
}

/** El cartel de solo imagen: la imagen entera y, si lo tiene, su botón encima. */
function CartelDeImagen({ anuncio, ancho, alCerrar, portal }: { anuncio: AnuncioVigente; ancho: number; alCerrar: () => void; portal: Portal }) {
  const { c } = useTema();
  const [cargada, setCargada] = useState(false);
  const [boton, setBoton] = useState({ ancho: 0, alto: 36 });
  const accion = destinoDe(anuncio.enlace, portal);
  const conBoton = Boolean(anuncio.textoBoton && accion);

  const fondo = anuncio.imagenArchivoId ? (
    <>
      {!cargada && <Esqueleto ancho="100%" alto={ALTO} radio={16} style={StyleSheet.absoluteFill} />}
      <Image
        source={{ ...fuenteArchivo(anuncio.imagenArchivoId), isAnimated: anuncio.enlace === ENLACE_NEXA }}
        contentFit="cover"
        autoplay
        accessibilityLabel={anuncio.titulo}
        onLoad={() => setCargada(true)}
        style={{ width: '100%', height: '100%', opacity: cargada ? 1 : 0 }}
      />
    </>
  ) : (
    <View style={{ flex: 1, backgroundColor: c.surfaceContainer }} />
  );

  return (
    <View style={[estilos.tarjeta, { backgroundColor: c.surfaceContainerLowest }]}>
      {accion && !conBoton ? (
        <Pressable accessibilityRole="link" accessibilityLabel={anuncio.titulo} onPress={accion} style={StyleSheet.absoluteFill}>
          {fondo}
        </Pressable>
      ) : (
        <View style={StyleSheet.absoluteFill}>{fondo}</View>
      )}
      {anuncio.enlace === ENLACE_NEXA && conBoton && accion && (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="Abrir chat de Nexa IA"
          onPress={accion}
          style={StyleSheet.absoluteFill}
        />
      )}
      {conBoton && accion && (
        <Pressable
          accessibilityRole="button"
          onPress={accion}
          onLayout={(e) => setBoton({ ancho: e.nativeEvent.layout.width, alto: e.nativeEvent.layout.height })}
          style={({ pressed }) => [
            estilos.botonAnuncio,
            {
              height: 36,
              left: MARGEN_X + ((ancho - MARGEN_X * 2 - boton.ancho) * anuncio.botonX) / 100,
              top: MARGEN_Y + ((ALTO - MARGEN_Y * 2 - boton.alto) * anuncio.botonY) / 100,
              backgroundColor: pressed ? c.actionActive : c.action,
              boxShadow: '0 4px 14px rgba(0,0,0,0.25)',
            },
          ]}
        >
          <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 13, color: c.onAction }}>{anuncio.textoBoton}</Texto>
        </Pressable>
      )}
      <BotonCerrar alCerrar={alCerrar} sobreImagen />
    </View>
  );
}

function BotonCerrar({ alCerrar, sobreImagen = false }: { alCerrar: () => void; sobreImagen?: boolean }) {
  const { c } = useTema();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Cerrar anuncio"
      onPress={alCerrar}
      hitSlop={8}
      style={({ pressed }) => [
        estilos.cerrar,
        sobreImagen && { backgroundColor: c.surface, opacity: 0.85 },
        pressed && { backgroundColor: c.surfaceContainer },
      ]}
    >
      <X size={16} strokeWidth={2} color={c.onSurfaceVariant} />
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  carrusel: { alignItems: 'center', gap: 12 },
  marco: { width: '100%', borderRadius: 16, overflow: 'hidden' },
  tarjeta: { height: ALTO, borderRadius: 16, overflow: 'hidden' },
  botonAnuncio: {
    position: 'absolute',
    height: ALTO_BOTON,
    paddingHorizontal: 16,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cerrar: {
    position: 'absolute',
    right: 10,
    top: 10,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  puntos: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, paddingHorizontal: 6, paddingVertical: 4 },
  punto: { height: 10, width: 10, borderRadius: 5 },
});
