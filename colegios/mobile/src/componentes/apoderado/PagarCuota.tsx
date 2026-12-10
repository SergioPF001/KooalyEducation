import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import * as Clipboard from 'expo-clipboard';
import { Building2, Check, CircleCheck, Copy, CreditCard, Smartphone } from 'lucide-react-native';
import type { FormasDePago, OrdenIzipay } from '@contrato';
import { ORIGEN_API } from '@/api/config';
import { api } from '@/api/endpoints';
import { mensajeAmable } from '@/api/errores';
import { Boton } from '@/componentes/portal/Botones';
import { Hoja } from '@/componentes/portal/Hoja';
import { Texto } from '@/componentes/ui/Texto';
import { FUENTE, useTema } from '@/tema/tema';

/**
 * Pagar una pensión (`PagarCuota` de padres).
 *
 * Arriba, el pago en línea con Izipay —tarjeta, Yape o Plin— si el colegio lo
 * activó: el servidor abre la orden, calcula el importe y entrega el token del
 * formulario. El formulario es el de Izipay, dentro de un WebView, así que los
 * datos de la tarjeta nunca pasan por la app. Al terminar, el resultado
 * firmado vuelve al servidor, que registra el pago con su boleta.
 *
 * Abajo, las cuentas, el Yape y el Plin del colegio para quien prefiere
 * transferir.
 */

type Etapa = 'inicio' | 'abriendo' | 'formulario' | 'verificando' | 'pendiente' | 'pagado' | 'rechazado';

/** Tema del formulario, el mismo que usan los ejemplos oficiales de Izipay (y la web). */
const TEMA_CSS = 'https://static.micuentaweb.pe/static/js/krypton-client/V4.0/ext/classic-reset.css';
const TEMA_JS = 'https://static.micuentaweb.pe/static/js/krypton-client/V4.0/ext/classic.js';

const soles = (n: number) => `S/ ${n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const atributo = (valor: string) => valor.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/**
 * La página del formulario. Es la integración «incrustada» de Izipay: el
 * script lee la clave pública de su etiqueta y pinta el formulario en
 * `.kr-embedded` con el token de la orden. Lo que pasa adentro sale por el
 * puente del WebView —en la revisión web, por el del `iframe`—.
 */
function paginaFormulario(orden: OrdenIzipay, oscuro: boolean): string {
  return `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<link rel="stylesheet" href="${TEMA_CSS}">
<script src="${atributo(orden.endpoint)}/static/js/krypton-client/V4.0/stable/kr-payment-form.min.js" kr-public-key="${atributo(orden.clavePublica)}" kr-language="es-ES"></script>
<script src="${TEMA_JS}"></script>
<style>
  html,body{margin:0;padding:0;background:transparent;color:${oscuro ? '#fff' : '#111'};font-family:-apple-system,system-ui,sans-serif}
  #caja{display:flex;justify-content:center;padding:4px 0 12px}
</style></head><body>
<div id="caja"><div class="kr-embedded" kr-form-token="${atributo(orden.formToken)}"></div></div>
<script>
  window.ReactNativeWebView=window.ReactNativeWebView||{postMessage:function(m){parent.postMessage(m,'*');}};
  function enviar(m){window.ReactNativeWebView.postMessage(JSON.stringify(m));}
  function medir(){enviar({tipo:'alto',valor:Math.ceil(document.getElementById('caja').getBoundingClientRect().height)});}
  if(window.ResizeObserver){new ResizeObserver(medir).observe(document.getElementById('caja'));}
  window.addEventListener('load',medir);
  function enlazar(){
    if(!window.KR){return setTimeout(enlazar,100);}
    KR.onError(function(e){enviar({tipo:'error',mensaje:e&&e.errorMessage||''});});
    if(KR.onFormReady){KR.onFormReady(function(){enviar({tipo:'listo'});medir();});}
    KR.onSubmit(function(r){
      enviar({tipo:'enviado',respuesta:{'kr-answer':r.rawClientAnswer,'kr-hash':r.hash,'kr-hash-algorithm':r.hashAlgorithm}});
      return false;
    });
  }
  enlazar();
</script></body></html>`;
}

type MensajeFormulario =
  | { tipo: 'alto'; valor: number }
  | { tipo: 'listo' }
  | { tipo: 'error'; mensaje: string }
  | { tipo: 'enviado'; respuesta: { 'kr-answer': string; 'kr-hash': string; 'kr-hash-algorithm'?: string } };

export function PagarCuota({
  matriculaId,
  cargo,
  formas,
  alPagar,
  alCerrar,
}: {
  matriculaId: string;
  /** La cuota elegida, o null con la hoja cerrada. */
  cargo: { id: string; titulo: string; monto: string } | null;
  formas: FormasDePago | null | undefined;
  alPagar: () => void;
  alCerrar: () => void;
}) {
  return (
    <Hoja visible={cargo !== null} alCerrar={alCerrar} titulo={cargo ? `Pagar ${cargo.titulo}` : undefined}>
      {/* Montado solo con la hoja abierta: cerrar descarta la orden a medias. */}
      {cargo && <Contenido key={cargo.id} matriculaId={matriculaId} cargo={cargo} formas={formas} alPagar={alPagar} />}
    </Hoja>
  );
}

function Contenido({
  matriculaId,
  cargo,
  formas,
  alPagar,
}: {
  matriculaId: string;
  cargo: { id: string; titulo: string; monto: string };
  formas: FormasDePago | null | undefined;
  alPagar: () => void;
}) {
  const { c, oscuro } = useTema();
  const [etapa, setEtapa] = useState<Etapa>('inicio');
  const [orden, setOrden] = useState<OrdenIzipay | null>(null);
  const [fallo, setFallo] = useState<string | null>(null);
  const [listo, setListo] = useState(false);
  const [alto, setAlto] = useState(420);
  const marco = useRef<HTMLIFrameElement | null>(null);
  const pagoAvisado = useRef(false);

  async function abrirOrden() {
    setEtapa('abriendo');
    setFallo(null);
    setListo(false);
    try {
      const nueva = await api.crearOrdenIzipay({ matriculaId, cargoId: cargo.id });
      setOrden(nueva);
      setEtapa(nueva.reutilizada ? 'pendiente' : 'formulario');
    } catch (problema) {
      setFallo(mensajeAmable(problema));
      setEtapa('inicio');
    }
  }

  async function confirmar(respuesta: Extract<MensajeFormulario, { tipo: 'enviado' }>['respuesta']) {
    setEtapa('verificando');
    try {
      const { estado } = await api.retornoIzipay(respuesta);
      if (estado === 'pagado') {
        setEtapa('pagado');
        if (!pagoAvisado.current) { pagoAvisado.current = true; alPagar(); }
      } else if (estado === 'rechazado') {
        setEtapa('rechazado');
      } else {
        setEtapa('pendiente');
      }
    } catch (problema) {
      setFallo(`No se pudo verificar el resultado: ${mensajeAmable(problema)}`);
      setEtapa('pendiente');
    }
  }

  useEffect(() => {
    if (etapa !== 'pendiente' || !orden) return;
    let vigente = true;
    const consultar = async () => {
      try {
        const resultado = await api.estadoOrdenIzipay(orden.ordenId);
        if (!vigente) return;
        if (resultado.estado === 'pagado') {
          setEtapa('pagado');
          if (!pagoAvisado.current) { pagoAvisado.current = true; alPagar(); }
        } else if (resultado.estado === 'rechazado') setEtapa('rechazado');
      } catch { /* La IPN todavía puede confirmar el pago. */ }
    };
    void consultar();
    const intervalo = setInterval(() => void consultar(), 5000);
    return () => { vigente = false; clearInterval(intervalo); };
  }, [etapa, orden, alPagar]);

  const recibir = (datos: string) => {
    let mensaje: MensajeFormulario;
    try {
      mensaje = JSON.parse(datos) as MensajeFormulario;
    } catch {
      return;
    }
    if (mensaje.tipo === 'alto' && mensaje.valor > 0) setAlto(mensaje.valor);
    else if (mensaje.tipo === 'listo') setListo(true);
    else if (mensaje.tipo === 'error') {
      /* El formulario ya contestó, aunque sea con un error: fuera el indicador. */
      setListo(true);
      setFallo(mensaje.mensaje || 'El formulario de pago devolvió un error.');
    }
    else if (mensaje.tipo === 'enviado') void confirmar(mensaje.respuesta);
  };

  /* En `expo start --web` no hay WebView: la página va en un `iframe`. */
  const recibirEnWeb = useEffectEvent((datos: string) => recibir(datos));
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const alMensaje = (e: MessageEvent) => {
      if (e.source === marco.current?.contentWindow && typeof e.data === 'string') recibirEnWeb(e.data);
    };
    globalThis.addEventListener?.('message', alMensaje);
    return () => globalThis.removeEventListener?.('message', alMensaje);
  }, []);

  const hayOtras = Boolean(formas && (formas.cuentasBancarias.length || formas.yape || formas.plin));
  const pagina = orden ? paginaFormulario(orden, oscuro) : '';

  return (
    <View style={estilos.cuerpo}>
      <Texto tono="variante" style={{ fontSize: 13, lineHeight: 18, marginTop: -2 }}>
        Saldo de esta cuota: {cargo.monto}
      </Texto>

      {/* ── En línea ─────────────────────────────── */}
      {formas?.pagoEnLinea && (
        <View style={estilos.seccion}>
          {etapa === 'inicio' || etapa === 'abriendo' ? (
            <>
              <Texto tono="variante" style={estilos.texto}>
                Pagá ahora con tarjeta, Yape o Plin. Al confirmarse el pago, verás la boleta en tu historial.
              </Texto>
              <Boton
                rotulo={etapa === 'abriendo' ? 'Preparando el pago…' : 'Pagar en línea'}
                Icono={CreditCard}
                cargando={etapa === 'abriendo'}
                onPress={() => void abrirOrden()}
              />
            </>
          ) : etapa === 'pagado' ? (
            <View style={estilos.exito}>
              <CircleCheck size={40} strokeWidth={1.75} color={c.tertiary} />
              <Texto style={{ fontFamily: FUENTE.negrita, fontSize: 15 }}>Pago registrado</Texto>
              <Texto tono="variante" style={[estilos.texto, { textAlign: 'center' }]}>
                Tu boleta ya está en el historial de pagos.
              </Texto>
            </View>
          ) : etapa === 'rechazado' ? (
            <>
              <Texto style={[estilos.texto, { fontFamily: FUENTE.media, color: c.error }]}>
                Izipay rechazó este intento. Podés intentarlo de nuevo.
              </Texto>
              <Boton rotulo="Intentar de nuevo" onPress={() => void abrirOrden()} />
            </>
          ) : etapa === 'pendiente' ? (
            <View style={[estilos.conceptos, { backgroundColor: c.surfaceContainerLow }]}>
              <Texto style={estilos.texto}>
                Estamos verificando este pago. No inicies otro cobro hasta que aparezca en el historial o tesorería confirme el resultado.
              </Texto>
            </View>
          ) : (
            <>
              {orden && (
                <View style={[estilos.conceptos, { backgroundColor: c.surfaceContainerLow }]}>
                  {orden.conceptos.length > 1 && (
                    <Texto tono="variante" style={{ fontSize: 11, lineHeight: 15, paddingBottom: 8 }}>
                      Los pagos se aplican desde la cuota más antigua, así que también se salda lo anterior:
                    </Texto>
                  )}
                  {orden.conceptos.map((concepto, i) => (
                    <View key={i} style={estilos.concepto}>
                      <Texto numberOfLines={1} tono="variante" style={{ flex: 1, fontSize: 13 }}>
                        {concepto.concepto}
                      </Texto>
                      <Texto style={{ fontSize: 13, fontVariant: ['tabular-nums'] }}>{soles(concepto.saldo)}</Texto>
                    </View>
                  ))}
                  <View style={[estilos.concepto, estilos.total, { borderTopColor: c.outlineVariant }]}>
                    <Texto style={{ flex: 1, fontFamily: FUENTE.negrita, fontSize: 13 }}>Total</Texto>
                    <Texto style={{ fontFamily: FUENTE.negrita, fontSize: 13, fontVariant: ['tabular-nums'] }}>
                      {soles(orden.monto)}
                    </Texto>
                  </View>
                </View>
              )}

              {etapa === 'verificando' ? (
                <View style={estilos.esperando}>
                  <ActivityIndicator size="small" color={c.onSurfaceVariant} />
                  <Texto tono="variante" style={estilos.texto}>
                    Confirmando el pago…
                  </Texto>
                </View>
              ) : (
                <View style={{ height: alto }}>
                  {!listo && (
                    <View style={[StyleSheet.absoluteFill, estilos.cargandoFormulario]}>
                      <ActivityIndicator color={c.primary} />
                    </View>
                  )}
                  {Platform.OS === 'web' ? (
                    <iframe
                      ref={marco}
                      srcDoc={pagina}
                      title="Formulario de pago de Izipay"
                      style={{ border: 0, width: '100%', height: '100%', background: 'transparent' }}
                    />
                  ) : (
                    <WebView
                      originWhitelist={['*']}
                      source={{ html: pagina, baseUrl: ORIGEN_API }}
                      onMessage={(evento: WebViewMessageEvent) => recibir(evento.nativeEvent.data)}
                      scrollEnabled={false}
                      nestedScrollEnabled={false}
                      automaticallyAdjustContentInsets={false}
                      setSupportMultipleWindows={false}
                      allowsLinkPreview={false}
                      textZoom={100}
                      /* Yape y Plin abren su app: lo que no es una página se le pasa al teléfono. */
                      onShouldStartLoadWithRequest={(pedido) => {
                        if (/^(https?|about|data|blob):/i.test(pedido.url)) return true;
                        void Linking.openURL(pedido.url).catch(() => undefined);
                        return false;
                      }}
                      style={estilos.web}
                      containerStyle={estilos.web}
                    />
                  )}
                </View>
              )}
            </>
          )}
          {fallo && (
            <Texto accessibilityRole="alert" style={{ fontSize: 12, lineHeight: 16, fontFamily: FUENTE.media, color: c.error }}>
              {fallo}
            </Texto>
          )}
        </View>
      )}

      {/* ── Otras formas ─────────────────────────── */}
      {hayOtras && formas ? (
        <View style={estilos.seccion}>
          {formas.pagoEnLinea && <View style={{ height: 1, backgroundColor: c.outlineVariant }} />}
          <Texto style={{ fontFamily: FUENTE.negrita, fontSize: 13 }}>
            {formas.pagoEnLinea ? 'O transferí a las cuentas del colegio' : 'Cómo pagar'}
          </Texto>

          {formas.cuentasBancarias.map((cuenta, i) => (
            <View key={i} style={[estilos.medio, { backgroundColor: c.surfaceContainerLow }]}>
              <View style={estilos.medioTitulo}>
                <Building2 size={15} strokeWidth={1.75} color={c.onSurfaceVariant} />
                <Texto style={{ flex: 1, fontFamily: FUENTE.seminegrita, fontSize: 13 }}>
                  {cuenta.banco} · {cuenta.tipo === 'ahorros' ? 'Ahorros' : 'Corriente'} en{' '}
                  {cuenta.moneda === 'PEN' ? 'soles' : 'dólares'}
                </Texto>
              </View>
              <Dato rotulo="Cuenta" valor={cuenta.numero} />
              {cuenta.cci && <Dato rotulo="CCI" valor={cuenta.cci} />}
              <Texto tono="variante" style={{ fontSize: 12 }}>
                Titular: {cuenta.titular}
              </Texto>
            </View>
          ))}

          {[
            { nombre: 'Yape', billetera: formas.yape },
            { nombre: 'Plin', billetera: formas.plin },
          ].map(({ nombre, billetera }) =>
            billetera ? (
              <View key={nombre} style={[estilos.medio, { backgroundColor: c.surfaceContainerLow }]}>
                <View style={estilos.medioTitulo}>
                  <Smartphone size={15} strokeWidth={1.75} color={c.onSurfaceVariant} />
                  <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 13 }}>{nombre}</Texto>
                </View>
                <Dato rotulo="Número" valor={billetera.numero} />
                <Texto tono="variante" style={{ fontSize: 12 }}>
                  A nombre de {billetera.titular}
                </Texto>
              </View>
            ) : null,
          )}

          {formas.instrucciones && (
            <Texto tono="variante" style={{ fontSize: 12, lineHeight: 20 }}>
              {formas.instrucciones}
            </Texto>
          )}
        </View>
      ) : (
        !formas?.pagoEnLinea && (
          <Texto tono="variante" style={[estilos.texto, { paddingVertical: 16 }]}>
            El colegio todavía no publicó cómo pagar en línea. Consultá con tesorería.
          </Texto>
        )
      )}
    </View>
  );
}

/** Un número que se copia con un toque: cuenta, CCI o celular. */
function Dato({ rotulo, valor }: { rotulo: string; valor: string }) {
  const { c } = useTema();
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    if (!copiado) return;
    const t = setTimeout(() => setCopiado(false), 1500);
    return () => clearTimeout(t);
  }, [copiado]);

  return (
    <View style={estilos.dato}>
      <Texto tono="variante" style={{ fontSize: 13 }}>
        {rotulo}
      </Texto>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Copiar ${rotulo} ${valor}`}
        hitSlop={8}
        onPress={() => void Clipboard.setStringAsync(valor).then(() => setCopiado(true))}
        style={estilos.copiar}
      >
        <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 13, fontVariant: ['tabular-nums'] }}>{valor}</Texto>
        {copiado ? (
          <Check size={13} strokeWidth={2} color={c.tertiary} />
        ) : (
          <Copy size={13} strokeWidth={1.75} color={c.onSurfaceVariant} />
        )}
      </Pressable>
    </View>
  );
}

const estilos = StyleSheet.create({
  cuerpo: { gap: 20, paddingHorizontal: 4, paddingBottom: 12 },
  seccion: { gap: 12 },
  texto: { fontSize: 13, lineHeight: 19 },
  exito: { alignItems: 'center', gap: 8, paddingVertical: 24 },
  conceptos: { borderRadius: 10, padding: 12, gap: 4 },
  concepto: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  total: { borderTopWidth: 1, marginTop: 4, paddingTop: 8 },
  esperando: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8 },
  cargandoFormulario: { alignItems: 'center', justifyContent: 'center' },
  web: { flex: 1, backgroundColor: 'transparent' },
  medio: { borderRadius: 10, padding: 12, gap: 6 },
  medioTitulo: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dato: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  copiar: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
