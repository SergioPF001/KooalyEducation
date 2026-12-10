import { createContext, use, useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import {
  Dimensions,
  Keyboard,
  Platform,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ViewInstance,
} from 'react-native';
import { WebView as WebViewGenerico, type WebViewMessageEvent } from 'react-native-webview';
import type { KeyboardAwareScrollViewRef } from 'react-native-keyboard-controller';
import { Boton } from '@/componentes/portal/Botones';
import { Hoja } from '@/componentes/portal/Hoja';
import { Texto } from '@/componentes/ui/Texto';
import { useTema, type Tema } from '@/tema/tema';
import { BotonLector, CampoMaterial } from './piezas';

/**
 * Editor de texto con formato (`EditorTextoEnriquecido` de la web): negrita,
 * cursiva, subrayado, listas y enlace.
 *
 * La web lo arma con `contentEditable` y `execCommand`; React Native no tiene
 * un campo que edite HTML, así que el mismo editor vive en un WebView sin
 * desplazamiento propio, que mide su contenido y le pasa el alto a la
 * pantalla. La barra va dentro del WebView: un botón nativo le robaría el
 * foco y con él la selección que el comando necesita.
 *
 * Guarda HTML en el mismo campo `texto`, con la marca `html`, como la web.
 */

/* react-native-webview 14 declara `WebView<P = undefined>`, y `WebViewProps &
   undefined` es `never`: ninguna prop pasaría el chequeo de tipos. Fijar `P`
   como lo hacía la 13 deja el componente igual. */
const WebView = WebViewGenerico<object>;

/**
 * Lo que la pantalla ofrece para llevar el cursor a la vista: el teclado no
 * sabe dónde está el cursor dentro de un WebView, así que se lo dice el editor.
 */
export const ContextoCursorVisible = createContext<((yVentana: number) => void) | null>(null);

/** La pantalla que tiene editores: su desplazamiento y cómo mostrar el cursor. */
export function useCursorVisible() {
  const ref = useRef<KeyboardAwareScrollViewRef>(null);
  const desplazado = useRef(0);
  const asegurar = useCallback((yVentana: number) => {
    const teclado = Keyboard.metrics();
    const limite = (teclado ? teclado.screenY : Dimensions.get('window').height) - 40;
    if (yVentana > limite) ref.current?.scrollTo({ y: desplazado.current + (yVentana - limite), animated: true });
  }, []);
  const props = {
    onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      desplazado.current = e.nativeEvent.contentOffset.y;
    },
    scrollEventThrottle: 32,
  };
  return { ref, asegurar, props };
}

const ALTO_MINIMO = 120;

type Mensaje =
  | { tipo: 'alto'; valor: number }
  | { tipo: 'cambio'; html: string }
  | { tipo: 'enlace'; vacio: boolean }
  | { tipo: 'cursor'; y: number }
  | { tipo: 'foco'; activo: boolean };

/** Un texto sin formato de antes de este editor, seguro para leerlo como HTML. */
const escapar = (texto: string) =>
  texto.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>');

export function EditorTextoEnriquecido({
  valor,
  html,
  alCambiar,
  placeholder = 'Escribí lo que van a leer los alumnos…',
}: {
  valor: string;
  /** Si `valor` ya es HTML; sin la marca es texto plano y se escapa. */
  html?: boolean;
  alCambiar: (html: string) => void;
  placeholder?: string;
}) {
  const tema = useTema();
  const web = useRef<WebViewGenerico<object>>(null);
  /* En `expo start --web` —que solo sirve para revisar pantallas— no hay
     WebView: la misma página va en un `iframe`, con el mismo puente. */
  const marco = useRef<HTMLIFrameElement | null>(null);
  const caja = useRef<ViewInstance>(null);
  const asegurarVisible = use(ContextoCursorVisible);
  const [alto, setAlto] = useState(ALTO_MINIMO);
  const [enlace, setEnlace] = useState<'cerrado' | 'pedir' | 'sin-seleccion'>('cerrado');
  const [url, setUrl] = useState('https://');
  const enfocado = useRef(false);
  /* El HTML se fija una sola vez, al montar: el WebView manda mientras se
     escribe. Reescribirlo en cada tecla haría saltar el cursor al principio. */
  const [pagina] = useState(() => paginaEditor(html ? valor : escapar(valor), placeholder, colores(tema)));

  const inyectar = (codigo: string) => {
    if (Platform.OS === 'web') {
      (marco.current?.contentWindow as unknown as { eval?: (c: string) => unknown } | null)?.eval?.(codigo);
    } else {
      web.current?.injectJavaScript(`${codigo};true;`);
    }
  };

  /* Cambiar de tema no recarga el editor: solo cambian sus colores. */
  const firmaColores = JSON.stringify(colores(tema));
  const pintar = useEffectEvent((paleta: string) => inyectar(`window.aplicarColores && aplicarColores(${paleta})`));
  useEffect(() => pintar(firmaColores), [firmaColores]);

  /* Al abrirse el teclado el cursor puede quedar debajo: se vuelve a medir. */
  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidShow', () => {
      if (enfocado.current) web.current?.injectJavaScript('window.cursor && cursor();true;');
    });
    return () => sub.remove();
  }, []);

  const recibir = (datos: string) => {
    let mensaje: Mensaje;
    try {
      mensaje = JSON.parse(datos) as Mensaje;
    } catch {
      return;
    }
    switch (mensaje.tipo) {
      case 'alto':
        setAlto(Math.max(ALTO_MINIMO, Math.ceil(mensaje.valor)));
        break;
      case 'cambio':
        alCambiar(mensaje.html);
        break;
      case 'enlace':
        setUrl('https://');
        setEnlace(mensaje.vacio ? 'sin-seleccion' : 'pedir');
        break;
      case 'foco':
        enfocado.current = mensaje.activo;
        break;
      case 'cursor':
        if (enfocado.current && asegurarVisible) {
          caja.current?.measureInWindow((_x, y) => asegurarVisible(y + mensaje.y));
        }
        break;
    }
  };

  const recibirEnWeb = useEffectEvent((datos: string) => recibir(datos));
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const alMensaje = (e: MessageEvent) => {
      if (e.source === marco.current?.contentWindow && typeof e.data === 'string') recibirEnWeb(e.data);
    };
    globalThis.addEventListener?.('message', alMensaje);
    return () => globalThis.removeEventListener?.('message', alMensaje);
  }, []);

  const enlazar = () => {
    const direccion = url.trim();
    setEnlace('cerrado');
    if (!direccion || direccion === 'https://') return;
    inyectar(`window.enlazar && enlazar(${JSON.stringify(direccion)})`);
  };

  return (
    <View ref={caja} collapsable={false} style={{ height: alto }}>
      {Platform.OS === 'web' ? (
        <iframe
          ref={marco}
          srcDoc={pagina}
          title={placeholder}
          style={{ border: 0, width: '100%', height: '100%', background: 'transparent' }}
        />
      ) : (
      <WebView
        ref={web}
        originWhitelist={['*']}
        source={{ html: pagina }}
        onMessage={(evento: WebViewMessageEvent) => recibir(evento.nativeEvent.data)}
        scrollEnabled={false}
        nestedScrollEnabled={false}
        showsVerticalScrollIndicator={false}
        hideKeyboardAccessoryView
        keyboardDisplayRequiresUserAction={false}
        automaticallyAdjustContentInsets={false}
        allowsLinkPreview={false}
        dataDetectorTypes="none"
        textZoom={100}
        setSupportMultipleWindows={false}
        /* Un enlace dentro del texto no se abre mientras se edita. */
        onShouldStartLoadWithRequest={(pedido) => pedido.url.startsWith('about:') || pedido.url.startsWith('data:')}
        style={estilos.web}
        containerStyle={estilos.web}
      />
      )}
      <Hoja visible={enlace !== 'cerrado'} alCerrar={() => setEnlace('cerrado')} titulo="Enlace">
        {enlace === 'sin-seleccion' ? (
          <View style={estilos.hoja}>
            <Texto tono="variante">Primero seleccioná el texto que va a llevar el enlace.</Texto>
            <Boton rotulo="Entendido" onPress={() => setEnlace('cerrado')} />
          </View>
        ) : (
          <View style={estilos.hoja}>
            <Texto tono="variante">¿A qué dirección apunta?</Texto>
            <CampoMaterial
              value={url}
              onChangeText={setUrl}
              autoFocus
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              accessibilityLabel="Dirección del enlace"
              onSubmitEditing={enlazar}
            />
            <View style={estilos.acciones}>
              <BotonLector rotulo="Cancelar" alPulsar={() => setEnlace('cerrado')} />
              <BotonLector rotulo="Poner enlace" principal alPulsar={enlazar} />
            </View>
          </View>
        )}
      </Hoja>
    </View>
  );
}

function colores({ c }: Tema) {
  return {
    texto: c.onSurface,
    variante: c.onSurfaceVariant,
    borde: c.outlineVariant,
    barra: c.surfaceContainerLow,
    activo: c.primary,
    activoFondo: c.primaryContainer,
    presionado: c.surfaceContainer,
    foco: c.surfaceContainerLow,
  };
}

/* Los glifos de lucide, en línea: el WebView no carga nada de fuera. */
const SVG = (cuerpo: string) =>
  `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${cuerpo}</svg>`;

const GLIFOS = {
  bold: SVG('<path d="M6 12h9a4 4 0 0 1 0 8H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h7a4 4 0 0 1 0 8"/>'),
  italic: SVG('<line x1="19" x2="10" y1="4" y2="4"/><line x1="14" x2="5" y1="20" y2="20"/><line x1="15" x2="9" y1="4" y2="20"/>'),
  underline: SVG('<path d="M6 4v6a6 6 0 0 0 12 0V4"/><line x1="4" x2="20" y1="20" y2="20"/>'),
  insertUnorderedList: SVG(
    '<path d="M3 12h.01"/><path d="M3 18h.01"/><path d="M3 6h.01"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M8 6h13"/>',
  ),
  insertOrderedList: SVG(
    '<path d="M10 12h11"/><path d="M10 18h11"/><path d="M10 6h11"/><path d="M4 10h2"/><path d="M4 6h1v4"/><path d="M6 18H4c0-1 2-2 2-3s-1-1.5-2-1"/>',
  ),
  enlace: SVG(
    '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  ),
};

function paginaEditor(inicial: string, placeholder: string, paleta: ReturnType<typeof colores>): string {
  /* `</` partiría el `<script>`: se escapa para incrustar el texto como JSON. */
  const json = (v: unknown) => JSON.stringify(v).replace(/<\//g, '<\\/');
  const boton = (cmd: string, etiqueta: string, glifo: string) =>
    `<button type="button" data-cmd="${cmd}" aria-label="${etiqueta}">${glifo}</button>`;
  return `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<style>
html,body{margin:0;padding:0;background:transparent;-webkit-text-size-adjust:100%;}
body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;}
#barra{display:flex;align-items:center;gap:2px;padding:4px 8px;border-bottom:1px solid var(--borde);background:var(--barra);}
#barra button{width:36px;height:36px;border:0;border-radius:6px;background:transparent;color:var(--variante);display:flex;align-items:center;justify-content:center;padding:0;-webkit-tap-highlight-color:transparent;}
#barra button.activo{background:var(--activoFondo);color:var(--activo);}
#barra button:active{background:var(--presionado);}
.sep{width:1px;height:16px;background:var(--borde);margin:0 4px;}
#editor{min-height:72px;padding:12px 16px;font-size:14px;line-height:24px;color:var(--texto);outline:none;word-wrap:break-word;}
#editor:focus{background:var(--foco);}
#editor:empty:before{content:attr(data-placeholder);color:var(--variante);}
#editor ul{list-style:disc;padding-left:20px;margin:0;} #editor ol{list-style:decimal;padding-left:20px;margin:0;}
#editor p{margin:0;} #editor a{color:var(--activo);}
</style></head><body>
<div id="barra" role="toolbar" aria-label="Formato de texto">
${boton('bold', 'Negrita', GLIFOS.bold)}${boton('italic', 'Cursiva', GLIFOS.italic)}${boton('underline', 'Subrayado', GLIFOS.underline)}
<span class="sep"></span>
${boton('insertUnorderedList', 'Lista con viñetas', GLIFOS.insertUnorderedList)}${boton('insertOrderedList', 'Lista numerada', GLIFOS.insertOrderedList)}
<span class="sep"></span>
${boton('enlace', 'Enlace', GLIFOS.enlace)}
</div>
<div id="editor" contenteditable="true" role="textbox" aria-multiline="true" aria-label=${json(placeholder)} data-placeholder=${json(placeholder)}></div>
<script>
(function(){
  /* En el WebView el puente ya existe; en el iframe de la revisión web, se arma. */
  window.ReactNativeWebView=window.ReactNativeWebView||{postMessage:function(m){parent.postMessage(m,'*');}};
  var editor=document.getElementById('editor');
  editor.innerHTML=${json(inicial)};
  var rango=null;
  function enviar(m){window.ReactNativeWebView.postMessage(JSON.stringify(m));}
  window.aplicarColores=function(p){var r=document.documentElement.style;for(var k in p){r.setProperty('--'+k,p[k]);}};
  aplicarColores(${json(paleta)});
  function alto(){enviar({tipo:'alto',valor:document.body.scrollHeight});}
  function guardarRango(){var s=window.getSelection();if(s&&s.rangeCount&&editor.contains(s.anchorNode)){rango=s.getRangeAt(0).cloneRange();}}
  function restaurar(){editor.focus();if(!rango)return;var s=window.getSelection();s.removeAllRanges();s.addRange(rango);}
  function activos(){var b=document.querySelectorAll('#barra button[data-cmd]');for(var i=0;i<b.length;i++){var c=b[i].getAttribute('data-cmd');if(c==='enlace')continue;var on=false;try{on=document.queryCommandState(c);}catch(e){}b[i].classList.toggle('activo',on);}}
  window.cursor=function(){var s=window.getSelection();if(!s||!s.rangeCount)return;var r=s.getRangeAt(0).getBoundingClientRect();if(!r||(!r.height&&!r.bottom)){var n=s.anchorNode&&(s.anchorNode.nodeType===1?s.anchorNode:s.anchorNode.parentElement);if(n)r=n.getBoundingClientRect();}if(r)enviar({tipo:'cursor',y:r.bottom});};
  function cambio(){enviar({tipo:'cambio',html:editor.innerHTML});alto();activos();}
  function comando(c,v){restaurar();document.execCommand(c,false,v);guardarRango();cambio();}
  window.enlazar=function(url){comando('createLink',url);};
  function pulsar(e){e.preventDefault();var c=e.currentTarget.getAttribute('data-cmd');
    if(c==='enlace'){guardarRango();enviar({tipo:'enlace',vacio:!rango||rango.collapsed});return;}
    comando(c);}
  var b=document.querySelectorAll('#barra button[data-cmd]');
  for(var i=0;i<b.length;i++){b[i].addEventListener('touchstart',pulsar,{passive:false});b[i].addEventListener('mousedown',pulsar);}
  editor.addEventListener('input',cambio);
  editor.addEventListener('focus',function(){enviar({tipo:'foco',activo:true});setTimeout(window.cursor,50);});
  editor.addEventListener('blur',function(){enviar({tipo:'foco',activo:false});});
  document.addEventListener('selectionchange',function(){guardarRango();activos();window.cursor();});
  if(window.ResizeObserver){new ResizeObserver(alto).observe(document.body);}
  window.addEventListener('load',alto);
  alto();
})();
</script></body></html>`;
}

const estilos = StyleSheet.create({
  web: { flex: 1, backgroundColor: 'transparent' },
  hoja: { gap: 12, paddingBottom: 8 },
  acciones: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
});
