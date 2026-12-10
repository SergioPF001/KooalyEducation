import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import { Maximize2 } from 'lucide-react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { prepararArchivo } from '@/api/archivos';
import { useVistaArchivo } from '@/componentes/portal/VisorArchivo';
import { Texto } from '@/componentes/ui/Texto';
import { FUENTE, useTema } from '@/tema/tema';

/* ────────────────────────────────────────────────────────────
   Vista previa del material de clase: el archivo se ve en la
   lección, sin tocar «Abrir».

   En iPhone lo dibuja el propio WebView, que lee PDF, Word, Excel
   y PowerPoint. El de Android no lee ninguno: ahí los PDF van por
   pdf.js (`assets/pdfjs/visor-pdf.html`, empaquetado en la app) y
   los de Office se quedan con su ficha y su botón.
   ──────────────────────────────────────────────────────────── */

/** Más que esto se descarga solo si lo piden: es material, no hay que gastarle los datos. */
const MAXIMO_AUTOMATICO = 15 * 1024 * 1024;

const ES_PDF = /\.pdf$/i;
const ES_OFFICE = /\.(docx?|xlsx?|pptx?)$/i;

const VISOR_PDF = require('../../../assets/pdfjs/visor-pdf.html');

const UNIDADES: Record<string, number> = { B: 1, KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3 };

/** `2,4 MB`, `850 KB`: el peso como lo escribe `formatoPeso`. */
function bytesDe(peso?: string): number | null {
  const [, cantidad, unidad] = /^([\d.,]+)\s*(B|KB|MB|GB)$/i.exec(peso?.trim() ?? '') ?? [];
  const factor = unidad ? UNIDADES[unidad.toUpperCase()] : undefined;
  return cantidad && factor ? Number(cantidad.replace(',', '.')) * factor : null;
}

/** Si este teléfono puede mostrar el archivo dentro de la lección. */
export function sePuedePrevisualizar(nombre: string, peso?: string): boolean {
  const bytes = bytesDe(peso);
  if (bytes !== null && bytes > MAXIMO_AUTOMATICO) return false;
  if (Platform.OS === 'ios') return ES_PDF.test(nombre) || ES_OFFICE.test(nombre);
  if (Platform.OS === 'android') return ES_PDF.test(nombre);
  return false;
}

export function VistaPreviaMaterial({
  archivoId,
  nombre,
  peso,
  icono,
  alFallar,
}: {
  archivoId: string;
  nombre: string;
  peso?: string;
  icono: ReactNode;
  /** Sin vista previa —sin conexión, un PDF dañado—, vuelve la ficha con «Abrir». */
  alFallar: () => void;
}) {
  const { c } = useTema();
  const { height } = useWindowDimensions();
  const { abrir, abriendo, vista } = useVistaArchivo(archivoId, nombre);
  const [local, setLocal] = useState<string | null>(null);
  const fallarDescarga = useEffectEvent(alFallar);

  useEffect(() => {
    let vigente = true;
    prepararArchivo(archivoId, nombre)
      .then((uri) => { if (vigente) setLocal(uri); })
      .catch(() => { if (vigente) fallarDescarga(); });
    return () => { vigente = false; };
  }, [archivoId, nombre]);

  /* Alto para leer una página entera sin ocupar toda la pantalla: debajo
     sigue la lección. */
  const alto = Math.round(Math.min(620, Math.max(320, height * 0.6)));

  return (
    <View style={[estilos.marco, { borderColor: c.outlineVariant, backgroundColor: c.surfaceContainerLow }]}>
      <View style={estilos.cabecera}>
        {icono}
        <View style={{ flex: 1, minWidth: 0 }}>
          <Texto numberOfLines={1} style={{ fontFamily: FUENTE.seminegrita, fontSize: 14, lineHeight: 20 }}>
            {nombre}
          </Texto>
          {peso ? (
            <Texto variante="detalle" tono="variante">
              {peso}
            </Texto>
          ) : null}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Ver ${nombre} en pantalla completa`}
          onPress={() => void abrir()}
          style={({ pressed }) => [estilos.ampliar, { borderColor: c.outlineVariant, backgroundColor: pressed ? c.surfaceContainer : c.surface }]}
        >
          {abriendo ? <ActivityIndicator size="small" color={c.onSurface} /> : <Maximize2 size={15} strokeWidth={2} color={c.onSurface} />}
          <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 12 }}>Ampliar</Texto>
        </Pressable>
      </View>

      <View style={[estilos.hoja, { height: alto, borderTopColor: c.outlineVariant }]}>
        {!local ? (
          <Cargando />
        ) : Platform.OS === 'ios' ? (
          <WebView
            source={{ uri: local }}
            allowingReadAccessToURL={local}
            originWhitelist={['file://*']}
            onShouldStartLoadWithRequest={soloElArchivo}
            startInLoadingState
            renderLoading={() => <Cargando />}
            onError={alFallar}
            style={{ flex: 1, backgroundColor: c.surfaceContainerLow }}
          />
        ) : (
          <PdfAndroid uri={local} alFallar={alFallar} />
        )}
      </View>
      {vista}
    </View>
  );
}

/** Un enlace dentro del documento se abre en el navegador, no en el recuadro. */
function soloElArchivo({ url }: { url: string }): boolean {
  if (url.startsWith('file://') || url === 'about:blank') return true;
  if (/^https?:\/\//i.test(url)) void Linking.openURL(url);
  return false;
}

function Cargando() {
  const { c } = useTema();
  return (
    <View style={[StyleSheet.absoluteFill, estilos.cargando, { backgroundColor: c.surfaceContainerLow }]}>
      <ActivityIndicator color={c.primary} />
      <Texto variante="detalle" tono="variante">
        Cargando vista previa…
      </Texto>
    </View>
  );
}

/**
 * El PDF en Android: la página de pdf.js avisa que está «preparada», recibe
 * el archivo en base64 y avisa «listo» con la primera página dibujada.
 */
function PdfAndroid({ uri, alFallar }: { uri: string; alFallar: () => void }) {
  const { c } = useTema();
  /* `WebView` sin parámetro deja sus props en `never` (`WebViewProps & undefined`). */
  const web = useRef<WebView<object>>(null);
  const [visor, setVisor] = useState<string | null>(null);
  const [listo, setListo] = useState(false);
  const fallarCarga = useEffectEvent(alFallar);

  useEffect(() => {
    let vigente = true;
    Asset.fromModule(VISOR_PDF)
      .downloadAsync()
      .then((asset) => { if (vigente) setVisor(asset.localUri ?? asset.uri); })
      .catch(() => { if (vigente) fallarCarga(); });
    return () => { vigente = false; };
  }, []);

  const enviarPdf = async () => {
    try {
      const base64 = await new File(uri).base64();
      /* La hoja va blanca también en oscuro: el PDF se diseñó sobre papel. */
      const colores = { fondo: c.surfaceContainerLow, hoja: '#ffffff' };
      web.current?.injectJavaScript(`window.kooalyMostrar(${JSON.stringify(base64)}, ${JSON.stringify(colores)}); true;`);
    } catch {
      alFallar();
    }
  };

  const alMensaje = (evento: WebViewMessageEvent) => {
    let mensaje: { tipo?: string } = {};
    try { mensaje = JSON.parse(evento.nativeEvent.data) as { tipo?: string }; } catch { return; }
    if (mensaje.tipo === 'preparado') void enviarPdf();
    else if (mensaje.tipo === 'listo') setListo(true);
    else if (mensaje.tipo === 'error') alFallar();
  };

  return (
    <View style={{ flex: 1 }}>
      {visor && (
        <WebView
          ref={web}
          source={{ uri: visor }}
          originWhitelist={['file://*']}
          allowFileAccess
          nestedScrollEnabled
          onShouldStartLoadWithRequest={soloElArchivo}
          onMessage={alMensaje}
          onError={alFallar}
          style={{ flex: 1, backgroundColor: c.surfaceContainerLow }}
        />
      )}
      {!listo && <Cargando />}
    </View>
  );
}

const estilos = StyleSheet.create({
  marco: { borderWidth: 1, borderRadius: 16, overflow: 'hidden' },
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10 },
  ampliar: { height: 34, flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 7, paddingHorizontal: 10 },
  hoja: { borderTopWidth: StyleSheet.hairlineWidth },
  cargando: { alignItems: 'center', justifyContent: 'center', gap: 10 },
});
