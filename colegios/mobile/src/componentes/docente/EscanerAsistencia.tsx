import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, View } from 'react-native';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { useIsFocused } from 'expo-router';
import { CameraOff, CheckCircle2, Flashlight, FlashlightOff, ScanLine } from 'lucide-react-native';
import { api, type HorarioInstitucional, type RegistroAsistenciaQr } from '@/api/endpoints';
import { ErrorApi, mensajeAmable } from '@/api/errores';
import { Pagina } from '@/componentes/portal/Pagina';
import { Boton } from '@/componentes/ui/Boton';
import { Texto } from '@/componentes/ui/Texto';
import { FUENTE, useTema } from '@/tema/tema';
import { useSesion } from '@/sesion/ProveedorSesion';

type Etapa = 'listo' | 'guardando' | 'resultado' | 'error';

const sinPermiso = (fallo: unknown) => fallo instanceof ErrorApi && fallo.estado === 403;

export default function EscanerAsistencia() {
  const { c, radio } = useTema();
  const { actor, revalidar } = useSesion();
  const enfocado = useIsFocused();
  const [permiso, pedirPermiso] = useCameraPermissions();
  const [etapa, setEtapa] = useState<Etapa>('listo');
  const [resultado, setResultado] = useState<RegistroAsistenciaQr | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errorCamara, setErrorCamara] = useState<string | null>(null);
  const [linterna, setLinterna] = useState(false);
  const [movimiento, setMovimiento] = useState<'entrada' | 'salida'>('entrada');
  const bloqueo = useRef(false);
  const autorizado = !!actor?.docenteId && actor.roles.includes('admin_asistencia');
  const [consulta, setConsulta] = useState(0);
  const pedido = `${actor?.usuarioId}:${autorizado}:${enfocado}:${consulta}`;
  const [lectura, setLectura] = useState<{
    pedido: string;
    datos: HorarioInstitucional | null;
    error: string | null;
  } | null>(null);
  const horario = lectura?.pedido === pedido ? lectura.datos : null;
  const errorHorario = lectura?.pedido === pedido ? lectura.error : null;

  useEffect(() => {
    if (!autorizado || !enfocado) return;
    const control = new AbortController();
    void api.horarioAsistencia(control.signal).then(datos => {
      if (!control.signal.aborted) setLectura({ pedido, datos, error: null });
    }).catch(fallo => {
      if (control.signal.aborted) return;
      setLectura({ pedido, datos: null, error: mensajeAmable(fallo) });
      if (sinPermiso(fallo)) void revalidar();
    });
    return () => control.abort();
  }, [autorizado, enfocado, pedido, revalidar]);

  async function alEscanear({ data }: BarcodeScanningResult) {
    if (!autorizado || !enfocado || !horario?.horaEntrada || !horario.horaSalida || bloqueo.current || etapa !== 'listo') return;
    bloqueo.current = true;
    setEtapa('guardando');
    setError(null);
    try {
      const registro = await api.registrarAsistenciaQr(data, movimiento);
      setResultado(registro);
      setEtapa('resultado');
    } catch (fallo) {
      setError(mensajeAmable(fallo));
      setEtapa('error');
      /* Le quitaron Asistencia y el aviso en vivo no llegó: se relee la
         cuenta y la pantalla pasa a «no tienes habilitado…» sin cámara. */
      if (sinPermiso(fallo)) void revalidar();
    }
  }

  function continuar() {
    setResultado(null);
    setError(null);
    setEtapa('listo');
    bloqueo.current = false;
  }

  return (
    <Pagina migas={{ actual: 'Escanear asistencia' }} atras bordeInferior contenido={estilos.marcoPagina}>
      <View style={estilos.contenido}>
        <View style={estilos.introduccion}>
          <Texto variante="titulo">Escanea la credencial del alumno</Texto>
          <Texto tono="variante">Elige si registrarás la entrada o la salida. Se guardará la hora del colegio.</Texto>
        </View>

        {!autorizado ? (
          <View style={[estilos.aviso, { backgroundColor: c.surface, borderColor: c.outlineVariant, borderRadius: radio.control }]}>
            <CameraOff size={30} color={c.onSurfaceVariant} />
            <Texto>No tienes habilitado el registro de asistencia con QR.</Texto>
            <Texto tono="variante">Solicita a dirección acceso al módulo de Asistencia.</Texto>
          </View>
        ) : errorHorario || (horario && (!horario.horaEntrada || !horario.horaSalida)) ? (
          <View style={[estilos.aviso, { borderColor: c.outlineVariant, borderRadius: radio.control }]}>
            <Texto tono="variante">{errorHorario ?? 'Administración debe definir la entrada y salida en Configuración → Horario de asistencia.'}</Texto>
            <Boton rotulo="Volver a comprobar" onPress={() => setConsulta(valor => valor + 1)} />
          </View>
        ) : !horario || !permiso ? (
          <View style={estilos.espera}><ActivityIndicator color={c.primary} /><Texto tono="variante">Comprobando el acceso a la cámara…</Texto></View>
        ) : !permiso.granted ? (
          <View style={[estilos.aviso, { backgroundColor: c.surface, borderColor: c.outlineVariant, borderRadius: radio.control }]}>
            <CameraOff size={30} color={c.onSurfaceVariant} />
            <Texto>Necesitamos acceso a la cámara para leer los QR.</Texto>
            <Boton
              rotulo={permiso.canAskAgain ? 'Permitir cámara' : 'Abrir configuración'}
              onPress={() => { void (permiso.canAskAgain ? pedirPermiso() : Linking.openSettings()); }}
            />
          </View>
        ) : errorCamara ? (
          <View style={[estilos.aviso, { backgroundColor: c.surface, borderColor: c.outlineVariant, borderRadius: radio.control }]}>
            <CameraOff size={30} color={c.error} />
            <Texto tono="error">No se pudo iniciar la cámara.</Texto>
            <Texto tono="variante">{errorCamara}</Texto>
            <Boton rotulo="Reintentar" onPress={() => setErrorCamara(null)} />
          </View>
        ) : (
          <>
            <Texto tono="variante" style={estilos.ayuda}>
              Entrada {horario.horaEntrada?.slice(0, 5)} · Salida {horario.horaSalida?.slice(0, 5)} · {horario.zonaHoraria}
            </Texto>
            <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 10 }}>
              {(['entrada', 'salida'] as const).map((opcion) => (
                <Pressable
                  key={opcion}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: movimiento === opcion, disabled: etapa !== 'listo' }}
                  disabled={etapa !== 'listo'}
                  onPress={() => setMovimiento(opcion)}
                  style={{ flex: 1, minHeight: 44, borderRadius: 99, borderWidth: 1,
                    borderColor: movimiento === opcion ? c.primary : c.outlineVariant,
                    backgroundColor: movimiento === opcion ? c.primaryContainer : c.surface,
                    alignItems: 'center', justifyContent: 'center' }}
                >
                  <Texto style={{ fontFamily: FUENTE.seminegrita, color: movimiento === opcion ? c.primary : c.onSurface }}>
                    {opcion === 'entrada' ? 'Entrada' : 'Salida'}
                  </Texto>
                </Pressable>
              ))}
            </View>
            <View style={[estilos.visor, { borderRadius: radio.control }]}>
              {enfocado && (
                <CameraView
                  style={StyleSheet.absoluteFill}
                  facing="back"
                  enableTorch={linterna}
                  barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                  onBarcodeScanned={etapa === 'listo' ? (lectura) => { void alEscanear(lectura); } : undefined}
                  onMountError={(fallo) => setErrorCamara(fallo.message)}
                />
              )}
              <View pointerEvents="none" style={estilos.marco}>
                <ScanLine size={42} color="#FFFFFF" strokeWidth={1.5} />
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={linterna ? 'Apagar linterna' : 'Encender linterna'}
                onPress={() => setLinterna((actual) => !actual)}
                style={estilos.linterna}
              >
                {linterna ? <FlashlightOff size={20} color="#FFFFFF" /> : <Flashlight size={20} color="#FFFFFF" />}
              </Pressable>
            </View>

            {etapa === 'listo' && <Texto tono="variante" style={estilos.ayuda}>Coloca el QR del carné digital o impreso dentro del recuadro.</Texto>}
            {etapa === 'guardando' && <View style={estilos.progreso}><ActivityIndicator color={c.primary} /><Texto>Registrando asistencia…</Texto></View>}
            {etapa === 'resultado' && resultado && (
              <View style={[estilos.tarjeta, { backgroundColor: c.surface, borderColor: c.outlineVariant, borderRadius: radio.control }]}>
                <CheckCircle2 size={26} color={resultado.movimiento !== 'salida' && resultado.estado === 'tardanza' ? c.warning : c.success} />
                <View style={estilos.datos}>
                  <Texto style={estilos.nombre}>{resultado.alumno}</Texto>
                  <Texto tono="variante">{resultado.aula} · {resultado.fecha}</Texto>
                  <Texto tono={resultado.movimiento !== 'salida' && resultado.estado === 'tardanza' ? 'aviso' : 'exito'}>
                    {resultado.movimiento === 'salida' ? 'Salida registrada' : resultado.estado === 'tardanza' ? 'Tardanza' : 'Asistió'} · {(resultado.movimiento === 'salida' ? resultado.horaSalida : resultado.horaEntrada)?.slice(0, 8)}
                  </Texto>
                  {resultado.yaRegistrado && <Texto tono="variante">{resultado.movimiento === 'salida' ? 'Esta salida ya estaba registrada.' : 'Esta entrada ya estaba registrada.'}</Texto>}
                </View>
              </View>
            )}
            {etapa === 'error' && <Texto tono="error" style={estilos.mensajeError}>{error}</Texto>}
            {(etapa === 'resultado' || etapa === 'error') && (
              <Boton rotulo={etapa === 'resultado' ? 'Escanear otro alumno' : 'Volver a escanear'} onPress={continuar} />
            )}
          </>
        )}
      </View>
    </Pagina>
  );
}

const estilos = StyleSheet.create({
  marcoPagina: { paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0 },
  contenido: { paddingHorizontal: 24, paddingTop: 24, paddingBottom: 24, gap: 18 },
  introduccion: { gap: 7 },
  visor: { height: 350, overflow: 'hidden', backgroundColor: '#151B28', justifyContent: 'center', alignItems: 'center' },
  marco: { width: 230, height: 230, maxWidth: '75%', maxHeight: '70%', borderWidth: 2, borderColor: '#FFFFFF', borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  linterna: { position: 'absolute', right: 16, bottom: 16, width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' },
  ayuda: { textAlign: 'center' },
  progreso: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  tarjeta: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 16, borderWidth: 1 },
  datos: { flex: 1, gap: 5 },
  nombre: { fontFamily: FUENTE.seminegrita, fontSize: 16 },
  mensajeError: { textAlign: 'center' },
  aviso: { alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24, borderWidth: 1 },
  espera: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
});
