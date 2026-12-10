import { useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, View } from 'react-native';
import { KeyRound, Mail, Monitor, MonitorSmartphone, ShieldCheck, Smartphone, Tablet, type LucideIcon } from 'lucide-react-native';
import type { PreferenciasSeguridad, SesionAbierta, TipoDispositivo } from '@contrato';
import { api } from '@/api/endpoints';
import { ErrorApi, mensajeAmable } from '@/api/errores';
import { useConsulta } from '@/consultas/useConsulta';
import { useSesion } from '@/sesion/ProveedorSesion';
import { FUENTE, useTema } from '@/tema/tema';
import { Esqueleto } from '@/componentes/ui/Esqueleto';
import { Texto } from '@/componentes/ui/Texto';
import { BotonContorno } from '../Botones';
import { AvisoFormulario, CampoClave, Interruptor, PieFormulario, TarjetaApartado } from '../Formulario';

/**
 * La seguridad de la cuenta, como en «Mi perfil» de la web: cambiar la
 * contraseña, la verificación en dos pasos, los avisos de inicio de sesión y
 * las sesiones abiertas. Todo se guarda en el servidor al pulsar.
 */

/* ── Contraseña ─────────────────────────────────────────────────── */

export function CambioContrasena() {
  const { salir } = useSesion();
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [repetida, setRepetida] = useState('');
  const [enCurso, setEnCurso] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function guardar() {
    setError(null);
    if (nueva.length < 10) return setError('La contraseña nueva debe tener al menos 10 caracteres.');
    if (nueva !== repetida) return setError('Las contraseñas nuevas no coinciden.');
    setEnCurso(true);
    try {
      await api.cambiarContrasena(actual, nueva);
      /* El servidor revoca todas las sesiones: se vuelve a entrar con la nueva. */
      await salir();
    } catch (problema) {
      setError(
        problema instanceof ErrorApi && problema.codigo === 'NO_AUTORIZADO'
          ? 'La contraseña actual no es correcta.'
          : problema instanceof ErrorApi && problema.codigo === 'SIN_CONEXION'
            ? 'No hay conexión con el servidor. Intentá de nuevo.'
            : 'No se pudo actualizar la contraseña. Intentá de nuevo.',
      );
    } finally {
      setEnCurso(false);
    }
  }

  return (
    <TarjetaApartado titulo="Contraseña">
      <Texto tono="variante">Al cambiarla cerraremos las sesiones abiertas para proteger tu cuenta.</Texto>
      <CampoConIcono etiqueta="Contraseña actual">
        <CampoClave valor={actual} alCambiar={setActual} deshabilitado={enCurso} />
      </CampoConIcono>
      <CampoConIcono etiqueta="Nueva contraseña">
        <CampoClave valor={nueva} alCambiar={setNueva} deshabilitado={enCurso} nueva placeholder="Al menos 10 caracteres" />
      </CampoConIcono>
      <CampoConIcono etiqueta="Repetir contraseña nueva">
        <CampoClave valor={repetida} alCambiar={setRepetida} deshabilitado={enCurso} nueva />
      </CampoConIcono>
      {error && <AvisoFormulario tipo="error">{error}</AvisoFormulario>}
      <PieFormulario
        rotulo="Cambiar contraseña"
        rotuloEnCurso="Actualizando…"
        enCurso={enCurso}
        deshabilitado={!actual || !nueva || !repetida}
        alPulsar={() => void guardar()}
      />
    </TarjetaApartado>
  );
}

function CampoConIcono({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  const { c } = useTema();
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <KeyRound size={16} strokeWidth={1.75} color={c.onSurfaceVariant} />
        <Texto variante="etiqueta">{etiqueta}</Texto>
      </View>
      {children}
    </View>
  );
}

/* ── Seguridad ──────────────────────────────────────────────────── */

export function TarjetaSeguridad() {
  const { datos, cargando, error, recargar } = useConsulta((senal) => api.seguridadCuenta(senal), [], { temas: [] });
  const [propias, setPropias] = useState<PreferenciasSeguridad | null>(null);
  const preferencias = propias ?? datos;

  return (
    <TarjetaApartado titulo="Seguridad">
      {cargando && !preferencias ? (
        <>
          <Esqueleto ancho="100%" alto={74} radio={12} />
          <Esqueleto ancho="100%" alto={74} radio={12} />
        </>
      ) : !preferencias ? (
        <FalloCarga mensaje={mensajeAmable(error)} reintentar={recargar} />
      ) : (
        <>
          <DosPasos preferencias={preferencias} alCambiar={setPropias} />
          <AvisosInicio preferencias={preferencias} alCambiar={setPropias} />
        </>
      )}
    </TarjetaApartado>
  );
}

function DosPasos({
  preferencias,
  alCambiar,
}: {
  preferencias: PreferenciasSeguridad;
  alCambiar: (p: PreferenciasSeguridad) => void;
}) {
  const { c } = useTema();
  const { activo, politica } = preferencias.dosPasos;
  const [confirmando, setConfirmando] = useState(false);
  const [contrasena, setContrasena] = useState('');
  const [enCurso, setEnCurso] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const descripcion =
    politica === 'obligatoria'
      ? 'Obligatoria en las cuentas con acceso administrativo: siempre te pedimos el código que enviamos a tu correo.'
      : politica === 'exenta'
        ? 'La cuenta principal de administración entra sin código.'
        : activo
          ? 'Te enviamos un código a tu correo cuando entras desde un dispositivo o una red que no usaste antes.'
          : 'Desactivada: basta tu contraseña para entrar desde cualquier lugar.';

  async function cambiar(nuevo: boolean, clave?: string) {
    setEnCurso(true);
    setError(null);
    try {
      alCambiar(await api.cambiarDosPasos(nuevo, clave));
      setConfirmando(false);
      setContrasena('');
    } catch (problema) {
      setError(mensajeAmable(problema));
    } finally {
      setEnCurso(false);
    }
  }

  return (
    <View style={[estilos.fila, { borderColor: c.outlineVariant, backgroundColor: c.surfaceContainerLow }]}>
      <Opcion
        icono={ShieldCheck}
        titulo="Verificación en dos pasos"
        descripcion={descripcion}
        activo={activo}
        bloqueado={politica !== 'opcional' || confirmando}
        enCurso={enCurso && !confirmando}
        alPulsar={() => {
          setError(null);
          /* Encenderla endurece el acceso y va directo; apagarla pide la contraseña. */
          if (activo) setConfirmando(true);
          else void cambiar(true);
        }}
      />
      {confirmando && (
        <View style={[estilos.confirmar, { borderTopColor: c.outlineVariant }]}>
          <Texto>Confirma con tu contraseña para desactivarla. Sin el código, cualquiera que la conozca podrá entrar.</Texto>
          <CampoClave valor={contrasena} alCambiar={setContrasena} deshabilitado={enCurso} placeholder="Tu contraseña" autoFocus />
          <View style={estilos.botones}>
            <BotonContorno
              rotulo="Cancelar"
              disabled={enCurso}
              onPress={() => {
                setConfirmando(false);
                setContrasena('');
                setError(null);
              }}
            />
            <Pressable
              accessibilityRole="button"
              disabled={enCurso || !contrasena}
              onPress={() => contrasena && void cambiar(false, contrasena)}
              style={({ pressed }) => [
                estilos.peligro,
                { backgroundColor: c.error, opacity: enCurso || !contrasena ? 0.5 : pressed ? 0.85 : 1 },
              ]}
            >
              <Texto style={{ fontFamily: FUENTE.negrita, fontSize: 14, color: c.onError }}>
                {enCurso ? 'Desactivando…' : 'Desactivar'}
              </Texto>
            </Pressable>
          </View>
        </View>
      )}
      {error && (
        <View style={{ marginTop: 12 }}>
          <AvisoFormulario tipo="error">{error}</AvisoFormulario>
        </View>
      )}
    </View>
  );
}

function AvisosInicio({
  preferencias,
  alCambiar,
}: {
  preferencias: PreferenciasSeguridad;
  alCambiar: (p: PreferenciasSeguridad) => void;
}) {
  const { c } = useTema();
  const activo = preferencias.avisosInicioSesion;
  const [enCurso, setEnCurso] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function cambiar() {
    setEnCurso(true);
    setError(null);
    try {
      alCambiar(await api.cambiarAvisosInicioSesion(!activo));
    } catch (problema) {
      setError(mensajeAmable(problema));
    } finally {
      setEnCurso(false);
    }
  }

  return (
    <View style={[estilos.fila, { borderColor: c.outlineVariant, backgroundColor: c.surfaceContainerLow }]}>
      <Opcion
        icono={Mail}
        titulo="Avisos de inicio de sesión"
        descripcion={
          activo
            ? 'Te escribimos al correo cuando alguien entra a tu cuenta desde una red que no habías usado.'
            : 'Desactivados: no te avisaremos de los inicios de sesión desde redes nuevas.'
        }
        activo={activo}
        enCurso={enCurso}
        alPulsar={() => void cambiar()}
      />
      {error && (
        <View style={{ marginTop: 12 }}>
          <AvisoFormulario tipo="error">{error}</AvisoFormulario>
        </View>
      )}
    </View>
  );
}

function Opcion({
  icono: Icono,
  titulo,
  descripcion,
  activo,
  bloqueado = false,
  enCurso,
  alPulsar,
}: {
  icono: LucideIcon;
  titulo: string;
  descripcion: string;
  activo: boolean;
  bloqueado?: boolean;
  enCurso: boolean;
  alPulsar: () => void;
}) {
  const { c } = useTema();
  return (
    <View style={estilos.opcion}>
      <Icono size={18} strokeWidth={2} color={c.onSurfaceVariant} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Texto style={{ fontFamily: FUENTE.media, fontSize: 14, lineHeight: 18 }}>{titulo}</Texto>
        <Texto tono="variante" style={{ marginTop: 4, fontSize: 11, lineHeight: 15 }}>
          {descripcion}
        </Texto>
      </View>
      <Interruptor activo={activo} alCambiar={alPulsar} deshabilitado={bloqueado} ocupado={enCurso} etiqueta={titulo} />
    </View>
  );
}

/* ── Sesiones ───────────────────────────────────────────────────── */

const SESIONES_VISIBLES = 5;

const ICONO: Record<TipoDispositivo, LucideIcon> = {
  computadora: Monitor,
  celular: Smartphone,
  tablet: Tablet,
  otro: MonitorSmartphone,
};

export function TarjetaSesiones() {
  const { c } = useTema();
  const { datos, cargando, error, recargar } = useConsulta(
    async (senal) => ({ sesiones: await api.sesionesAbiertas(senal), ahora: Date.now() }),
    [],
    { temas: [] },
  );
  const [cerrando, setCerrando] = useState<string | null>(null);
  const [fallo, setFallo] = useState<string | null>(null);
  const [desplegada, setDesplegada] = useState(false);

  /* Una sesión abierta en otro dispositivo mientras la app estaba en segundo
     plano aparece al volver. */
  useEffect(() => {
    const suscripcion = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') recargar();
    });
    return () => suscripcion.remove();
  }, [recargar]);

  async function cerrar(id: string | 'otras') {
    setCerrando(id);
    setFallo(null);
    try {
      if (id === 'otras') await api.cerrarOtrasSesiones();
      else await api.cerrarSesionAbierta(id);
      recargar();
    } catch (problema) {
      if (problema instanceof ErrorApi && problema.codigo === 'NO_ENCONTRADO') recargar();
      else setFallo(mensajeAmable(problema));
    } finally {
      setCerrando(null);
    }
  }

  const sesiones = datos?.sesiones ?? [];
  const otras = sesiones.filter((s) => !s.actual).length;
  const ocultas = sesiones.length - SESIONES_VISIBLES;
  const mostradas = desplegada ? sesiones : sesiones.slice(0, SESIONES_VISIBLES);

  return (
    <TarjetaApartado
      titulo="Sesiones"
      subtitulo="Los dispositivos donde tu cuenta sigue abierta. Si no reconoces alguno, ciérralo y cambia tu contraseña."
    >
      {cargando && !datos ? (
        <>
          <Esqueleto ancho="100%" alto={74} radio={12} />
          <Esqueleto ancho="100%" alto={74} radio={12} />
        </>
      ) : !datos ? (
        <FalloCarga mensaje={mensajeAmable(error)} reintentar={recargar} />
      ) : (
        <>
          {mostradas.map((s) => (
            <FilaSesion
              key={s.id}
              sesion={s}
              ahora={datos.ahora}
              cerrando={cerrando === s.id || cerrando === 'otras'}
              deshabilitado={cerrando !== null}
              alCerrar={() => void cerrar(s.id)}
            />
          ))}
          {ocultas > 0 && (
            <Pressable accessibilityRole="button" onPress={() => setDesplegada((v) => !v)}>
              <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 13, color: c.primary }}>
                {desplegada ? 'Ver menos' : `Ver ${ocultas} ${ocultas === 1 ? 'sesión más' : 'sesiones más'}`}
              </Texto>
            </Pressable>
          )}
          {otras === 0 && (
            <Texto tono="variante" style={{ fontSize: 13 }}>
              No tienes otras sesiones abiertas.
            </Texto>
          )}
          {fallo && <AvisoFormulario tipo="error">{fallo}</AvisoFormulario>}
          {otras > 1 && (
            <View style={[estilos.cerrarOtras, { borderTopColor: c.outlineVariant }]}>
              <BotonContorno
                tono="peligro"
                rotulo={cerrando === 'otras' ? 'Cerrando…' : 'Cerrar las demás sesiones'}
                disabled={cerrando !== null}
                onPress={() => void cerrar('otras')}
              />
            </View>
          )}
        </>
      )}
    </TarjetaApartado>
  );
}

const DIA = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short' });

/** «hace un momento», «hace 5 min», «ayer», «el 2 oct». */
function haceCuanto(iso: string, ahora: number): string {
  const minutos = Math.max(0, Math.round((ahora - new Date(iso).getTime()) / 60_000));
  if (minutos < 2) return 'hace un momento';
  if (minutos < 60) return `hace ${minutos} min`;
  const horas = Math.round(minutos / 60);
  if (horas < 24) return `hace ${horas} h`;
  const dias = Math.round(horas / 24);
  if (dias === 1) return 'ayer';
  if (dias < 7) return `hace ${dias} días`;
  return `el ${DIA.format(new Date(iso))}`;
}

const describirIp = (ip: string | null) =>
  !ip ? null : ip === '::1' || ip === '127.0.0.1' ? 'Este equipo' : `IP ${ip}`;

function FilaSesion({
  sesion,
  ahora,
  cerrando,
  deshabilitado,
  alCerrar,
}: {
  sesion: SesionAbierta;
  ahora: number;
  cerrando: boolean;
  deshabilitado: boolean;
  alCerrar: () => void;
}) {
  const { c } = useTema();
  const Icono = ICONO[sesion.tipo];
  const detalle = [sesion.actual ? 'Esta sesión' : `Activa ${haceCuanto(sesion.ultimaActividadEn, ahora)}`, describirIp(sesion.ip)]
    .filter(Boolean)
    .join(' · ');

  return (
    <View style={[estilos.fila, estilos.opcion, { borderColor: c.outlineVariant, backgroundColor: c.surfaceContainerLow }]}>
      <Icono size={18} strokeWidth={2} color={c.onSurfaceVariant} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Texto numberOfLines={1} style={{ fontFamily: FUENTE.media, fontSize: 14, lineHeight: 18 }}>
          {sesion.dispositivo}
        </Texto>
        <Texto numberOfLines={1} tono="variante" style={{ fontSize: 11, lineHeight: 15 }}>
          {detalle}
        </Texto>
      </View>
      {sesion.actual ? (
        <View style={[estilos.activa, { backgroundColor: c.primaryContainer }]}>
          <Texto style={{ fontFamily: FUENTE.negrita, fontSize: 11, color: c.primary }}>Activa</Texto>
        </View>
      ) : (
        <BotonContorno rotulo={cerrando ? 'Cerrando…' : 'Cerrar'} disabled={deshabilitado} onPress={alCerrar} />
      )}
    </View>
  );
}

function FalloCarga({ mensaje, reintentar }: { mensaje: string; reintentar: () => void }) {
  const { c } = useTema();
  return (
    <View style={[estilos.fallo, { borderColor: c.outlineVariant }]}>
      <Texto tono="variante" style={{ flex: 1 }}>
        {mensaje}
      </Texto>
      <BotonContorno rotulo="Reintentar" onPress={reintentar} />
    </View>
  );
}

const estilos = StyleSheet.create({
  fila: { borderRadius: 12, borderWidth: 1, padding: 16 },
  opcion: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  confirmar: { marginTop: 16, borderTopWidth: 1, paddingTop: 16, gap: 12 },
  botones: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  peligro: { height: 40, paddingHorizontal: 16, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  cerrarOtras: { alignItems: 'flex-end', borderTopWidth: 1, paddingTop: 16 },
  activa: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 },
  fallo: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderStyle: 'dashed', borderRadius: 12, padding: 16 },
});
