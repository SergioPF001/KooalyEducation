import { useEffect, useState, type ReactNode } from 'react';
import { Linking, Pressable, StyleSheet, TextInput, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import {
  BookOpen,
  BriefcaseBusiness,
  CalendarDays,
  Check,
  Copy,
  ExternalLink,
  GraduationCap,
  Hash,
  MapPin,
  User,
  Users,
} from 'lucide-react-native';
import type { MiPerfil, RedSocial, RedesSociales } from '@contrato';
import { api } from '@/api/endpoints';
import { mensajeAmable } from '@/api/errores';
import { useConsulta } from '@/consultas/useConsulta';
import { FUENTE, useTema } from '@/tema/tema';
import { Esqueleto, ZonaEsqueleto } from '@/componentes/ui/Esqueleto';
import { Texto } from '@/componentes/ui/Texto';
import { EstadoCarga } from '../EstadoCarga';
import {
  AvisoFormulario,
  Campo,
  CampoTexto,
  PieFormulario,
  SelectorFecha,
  SoloLectura,
  TarjetaApartado,
} from '../Formulario';
import { LogoDiscord, LogoGithub, LogoInstagram, LogoLinkedin, LogoX } from './LogosRedes';

/**
 * La pestaña «General» del perfil (`PerfilGeneral` de `@kooaly/api`). Lo que
 * registra el colegio va con candado; lo que la persona cuenta de sí misma
 * —biografía, fecha de nacimiento, dirección y redes— se edita aquí y se
 * guarda con «Guardar cambios».
 */

type Papel = 'alumno' | 'docente' | 'apoderado';

interface Borrador {
  biografia: string;
  fechaNacimiento: string;
  direccion: string;
  /** Solo apoderados: el colegio lo pide para el domicilio de la familia. */
  distrito: string;
  redes: Record<RedSocial, string>;
}

const REDES: {
  red: RedSocial;
  nombre: string;
  descripcion: string;
  prefijo: string | null;
  enlace: ((u: string) => string) | null;
  placeholder: string;
  Logo: typeof LogoGithub;
  ficha: { claro: string; oscuro: string };
  logo: { claro: string; oscuro: string };
}[] = [
  {
    red: 'github',
    nombre: 'GitHub',
    descripcion: 'Tu usuario público en GitHub',
    prefijo: 'github.com/',
    enlace: (u) => `https://github.com/${u}`,
    placeholder: 'tu-usuario',
    Logo: LogoGithub,
    ficha: { claro: 'rgba(24,23,23,0.07)', oscuro: 'rgba(255,255,255,0.1)' },
    logo: { claro: '#181717', oscuro: '#ffffff' },
  },
  {
    red: 'linkedin',
    nombre: 'LinkedIn',
    descripcion: 'Tu perfil profesional',
    prefijo: 'linkedin.com/in/',
    enlace: (u) => `https://www.linkedin.com/in/${u}`,
    placeholder: 'tu-perfil',
    Logo: LogoLinkedin,
    ficha: { claro: 'rgba(10,102,194,0.1)', oscuro: 'rgba(10,102,194,0.2)' },
    logo: { claro: '#0A66C2', oscuro: '#5B9BE6' },
  },
  {
    red: 'instagram',
    nombre: 'Instagram',
    descripcion: 'Tu cuenta de Instagram',
    prefijo: 'instagram.com/',
    enlace: (u) => `https://www.instagram.com/${u}`,
    placeholder: 'tu-usuario',
    Logo: LogoInstagram,
    ficha: { claro: 'rgba(225,48,108,0.1)', oscuro: 'rgba(225,48,108,0.2)' },
    logo: { claro: '#E1306C', oscuro: '#F06292' },
  },
  {
    red: 'x',
    nombre: 'X',
    descripcion: 'Tu usuario en X',
    prefijo: 'x.com/',
    enlace: (u) => `https://x.com/${u}`,
    placeholder: 'tu-usuario',
    Logo: LogoX,
    ficha: { claro: 'rgba(24,23,23,0.07)', oscuro: 'rgba(255,255,255,0.1)' },
    logo: { claro: '#181717', oscuro: '#ffffff' },
  },
  {
    red: 'discord',
    nombre: 'Discord',
    descripcion: 'Tu usuario para conectar con la comunidad',
    prefijo: null,
    enlace: null,
    placeholder: 'tu-usuario o tu-usuario#0000',
    Logo: LogoDiscord,
    ficha: { claro: 'rgba(88,101,242,0.1)', oscuro: 'rgba(88,101,242,0.2)' },
    logo: { claro: '#5865F2', oscuro: '#8B93F8' },
  },
];

const DOMINIO: Partial<Record<RedSocial, RegExp>> = {
  github: /^(?:https?:\/\/)?(?:www\.)?github\.com\//i,
  linkedin: /^(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/in\//i,
  instagram: /^(?:https?:\/\/)?(?:www\.)?instagram\.com\//i,
  x: /^(?:https?:\/\/)?(?:www\.)?(?:x|twitter)\.com\//i,
};

/** Quien pega la dirección entera se queda con el usuario, que es lo que se guarda. */
function usuarioDe(red: RedSocial, crudo: string): string {
  let valor = crudo.trim();
  const dominio = DOMINIO[red];
  if (dominio) valor = valor.replace(dominio, '');
  valor = valor.replace(/^@/, '');
  return red === 'discord' ? valor : valor.replace(/[/?#].*$/, '');
}

function aBorrador(p: MiPerfil): Borrador {
  return {
    biografia: p.biografia,
    fechaNacimiento: p.fechaNacimiento ?? '',
    direccion: p.direccion ?? '',
    distrito: p.distrito ?? '',
    redes: {
      github: p.redes.github ?? '',
      linkedin: p.redes.linkedin ?? '',
      instagram: p.redes.instagram ?? '',
      x: p.redes.x ?? '',
      discord: p.redes.discord ?? '',
    },
  };
}

export function PerfilGeneral({
  papel,
  editable = true,
  alGuardar,
}: {
  papel: Papel;
  editable?: boolean;
  alGuardar?: () => void;
}) {
  const { datos, cargando, error, recargar } = useConsulta((senal) => api.miPerfil(senal), [], {
    temas: ['personas'],
  });

  if (!datos) {
    return (
      <>
        <EstadoCarga cargando={false} error={error} recargar={recargar} que="tu perfil" />
        {(cargando || !error) && <PerfilGeneralEsqueleto />}
      </>
    );
  }
  /* La versión del servidor manda la llave: si administración cambió algo,
     el formulario se rearma con lo nuevo. */
  if (!editable)
    return (
      <View style={estilos.columna}>
        <TarjetaApartado titulo="Sobre mí">
          <Texto>{datos.biografia || 'Aún no has añadido una descripción.'}</Texto>
        </TarjetaApartado>
        <TarjetaApartado titulo="Información personal">
          <Campo icono={User} etiqueta="Nombres">
            <SoloLectura>{datos.nombres}</SoloLectura>
          </Campo>
          <Campo icono={User} etiqueta="Apellidos">
            <SoloLectura>{datos.apellidos}</SoloLectura>
          </Campo>
          <Campo icono={CalendarDays} etiqueta="Fecha de nacimiento">
            <Texto>{datos.fechaNacimiento ?? 'Sin registrar'}</Texto>
          </Campo>
          <Campo icono={MapPin} etiqueta="Dirección">
            <Texto>{datos.direccion || 'Sin registrar'}</Texto>
          </Campo>
          <Campo icono={GraduationCap} etiqueta="Nivel educativo">
            <SoloLectura>{datos.nivelEducativo ?? 'Sin matrícula activa'}</SoloLectura>
          </Campo>
          <Campo icono={Hash} etiqueta="Código">
            <SoloLectura>{datos.codigo ?? '—'}</SoloLectura>
          </Campo>
        </TarjetaApartado>
        <TarjetaApartado titulo="Redes sociales">
          {REDES.filter((r) => datos.redes[r.red]).length ? (
            REDES.filter((r) => datos.redes[r.red]).map((r) => (
              <Texto key={r.red}>
                {r.nombre}: {datos.redes[r.red]}
              </Texto>
            ))
          ) : (
            <Texto tono="variante">Aún no has añadido redes sociales.</Texto>
          )}
        </TarjetaApartado>
      </View>
    );
  return (
    <Formulario
      key={JSON.stringify(datos)}
      perfil={datos}
      papel={papel}
      alGuardar={() => {
        recargar();
        alGuardar?.();
      }}
    />
  );
}

function Formulario({ perfil, papel, alGuardar }: { perfil: MiPerfil; papel: Papel; alGuardar: () => void }) {
  const [guardado, setGuardado] = useState<Borrador>(() => aBorrador(perfil));
  const [borrador, setBorrador] = useState<Borrador>(guardado);
  const [dato, setDato] = useState<MiPerfil>(perfil);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null);

  useEffect(() => {
    if (aviso?.tipo !== 'ok') return;
    const t = setTimeout(() => setAviso(null), 3000);
    return () => clearTimeout(t);
  }, [aviso]);

  const hayCambios = JSON.stringify(borrador) !== JSON.stringify(guardado);
  const cambiar = <K extends keyof Borrador>(campo: K, valor: Borrador[K]) => {
    setBorrador((b) => ({ ...b, [campo]: valor }));
    setAviso(null);
  };
  const cambiarRed = (red: RedSocial, valor: string) => {
    setBorrador((b) => ({ ...b, redes: { ...b.redes, [red]: valor } }));
    setAviso(null);
  };

  async function guardar() {
    setGuardando(true);
    try {
      const redes: RedesSociales = {};
      for (const { red } of REDES) {
        const valor = usuarioDe(red, borrador.redes[red]);
        if (valor) redes[red] = valor;
      }
      const nuevo = await api.actualizarMiPerfil({
        biografia: borrador.biografia,
        redes,
        fechaNacimiento: borrador.fechaNacimiento || null,
        direccion: borrador.direccion,
        ...(papel === 'apoderado' ? { distrito: borrador.distrito } : {}),
      });
      const confirmado = aBorrador(nuevo);
      setDato(nuevo);
      setGuardado(confirmado);
      setBorrador(confirmado);
      setAviso({ tipo: 'ok', texto: 'Cambios guardados' });
      alGuardar();
    } catch (problema) {
      setAviso({ tipo: 'error', texto: mensajeAmable(problema) });
    } finally {
      setGuardando(false);
    }
  }

  return (
    <View style={estilos.columna}>
      <TarjetaApartado titulo="Sobre mí">
        <CampoTexto
          multiline
          maxLength={600}
          value={borrador.biografia}
          onChangeText={(v) => cambiar('biografia', v)}
          placeholder="Contanos un poco sobre vos..."
          accessibilityLabel="Biografía"
        />
        {papel === 'alumno' ? (
          <Campo icono={GraduationCap} etiqueta="Nivel educativo">
            <SoloLectura>{dato.nivelEducativo ?? 'Sin matrícula activa'}</SoloLectura>
          </Campo>
        ) : papel === 'docente' ? (
          <Campo icono={BookOpen} etiqueta="Especialidad">
            <SoloLectura>{dato.especialidad ?? 'Sin especialidad registrada'}</SoloLectura>
          </Campo>
        ) : (
          <Campo icono={BriefcaseBusiness} etiqueta="Ocupación">
            <SoloLectura>{dato.ocupacion ?? 'Sin ocupación registrada'}</SoloLectura>
          </Campo>
        )}
        <Campo icono={Hash} etiqueta="Código">
          <SoloLectura>{dato.codigo ?? '—'}</SoloLectura>
        </Campo>
      </TarjetaApartado>

      <TarjetaApartado
        titulo="Información personal"
        subtitulo={
          papel === 'apoderado'
            ? 'El nombre lo registra el colegio; podés mantener actualizado tu domicilio.'
            : 'El nombre lo registra el colegio; la fecha de nacimiento y la dirección las podés actualizar vos.'
        }
      >
        <Campo icono={User} etiqueta="Nombre">
          <SoloLectura>{dato.nombres}</SoloLectura>
        </Campo>
        <Campo icono={User} etiqueta="Apellido">
          <SoloLectura>{dato.apellidos}</SoloLectura>
        </Campo>
        {papel !== 'apoderado' && (
          <Campo icono={CalendarDays} etiqueta="Fecha de nacimiento">
            <SelectorFecha
              etiqueta="Fecha de nacimiento"
              valor={borrador.fechaNacimiento}
              maximo={new Date()}
              alCambiar={(v) => cambiar('fechaNacimiento', v)}
            />
          </Campo>
        )}
        <Campo icono={MapPin} etiqueta="Dirección">
          <CampoTexto
            maxLength={200}
            value={borrador.direccion}
            onChangeText={(v) => cambiar('direccion', v)}
            placeholder="Calle, número y distrito"
            accessibilityLabel="Dirección"
          />
        </Campo>
        {papel === 'apoderado' && (
          <Campo icono={MapPin} etiqueta="Distrito">
            <CampoTexto
              maxLength={80}
              value={borrador.distrito}
              onChangeText={(v) => cambiar('distrito', v)}
              placeholder="Distrito"
              accessibilityLabel="Distrito"
            />
          </Campo>
        )}
      </TarjetaApartado>

      {papel === 'apoderado' && (
        <TarjetaApartado
          titulo="Estudiantes a cargo"
          subtitulo="El colegio administra los vínculos y las matrículas asociadas a tu cuenta."
        >
          {dato.pupilos.length === 0 ? (
            <Texto tono="variante" style={{ fontSize: 14 }}>
              No hay estudiantes vinculados a esta cuenta.
            </Texto>
          ) : (
            dato.pupilos.map((pupilo) => <FichaPupilo key={pupilo.id} pupilo={pupilo} />)
          )}
        </TarjetaApartado>
      )}

      <TarjetaApartado titulo="Redes sociales" subtitulo="Compartí tus perfiles para que la comunidad te encuentre.">
        {REDES.map((r) => (
          <TarjetaRed
            key={r.red}
            {...r}
            valor={borrador.redes[r.red]}
            alCambiar={(v) => cambiarRed(r.red, v)}
            alSalir={(v) => cambiarRed(r.red, usuarioDe(r.red, v))}
          />
        ))}
      </TarjetaApartado>

      <PieFormulario
        rotulo="Guardar cambios"
        rotuloEnCurso="Guardando…"
        enCurso={guardando}
        deshabilitado={!hayCambios}
        alPulsar={() => void guardar()}
        aviso={aviso ? <AvisoFormulario tipo={aviso.tipo}>{aviso.texto}</AvisoFormulario> : null}
      />
    </View>
  );
}

function FichaPupilo({ pupilo }: { pupilo: MiPerfil['pupilos'][number] }) {
  const { c } = useTema();
  return (
    <View style={[estilos.pupilo, { borderColor: c.outlineVariant, backgroundColor: c.surfaceContainerLow }]}>
      <Users size={18} strokeWidth={1.75} color={c.onSurfaceVariant} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Texto numberOfLines={1} style={{ fontFamily: FUENTE.media, fontSize: 14, lineHeight: 20 }}>
          {pupilo.nombre}
        </Texto>
        <Texto numberOfLines={1} tono="variante" style={{ fontSize: 12, lineHeight: 16 }}>
          {pupilo.grado ?? 'Sin matrícula activa'} · {pupilo.parentesco}
        </Texto>
      </View>
    </View>
  );
}

function TarjetaRed({
  nombre,
  descripcion,
  prefijo,
  enlace,
  placeholder,
  Logo,
  ficha,
  logo,
  valor,
  alCambiar,
  alSalir,
}: (typeof REDES)[number] & {
  valor: string;
  alCambiar: (v: string) => void;
  alSalir: (v: string) => void;
}) {
  const { c, oscuro } = useTema();
  const [copiado, setCopiado] = useState(false);
  const [foco, setFoco] = useState(false);
  const usuario = valor.trim();

  useEffect(() => {
    if (!copiado) return;
    const t = setTimeout(() => setCopiado(false), 1600);
    return () => clearTimeout(t);
  }, [copiado]);

  return (
    <View style={[estilos.red, { backgroundColor: c.surfaceContainerLow }]}>
      <View style={estilos.cabeceraRed}>
        <View style={[estilos.fichaRed, { backgroundColor: oscuro ? ficha.oscuro : ficha.claro }]}>
          <Logo size={17} color={oscuro ? logo.oscuro : logo.claro} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 14, lineHeight: 18 }}>{nombre}</Texto>
          <Texto numberOfLines={1} tono="variante" style={{ fontSize: 11, lineHeight: 14 }}>
            {descripcion}
          </Texto>
        </View>
      </View>

      <View style={estilos.filaRed}>
        <View style={[estilos.campoRed, { borderColor: foco ? c.primary : c.outlineVariant, backgroundColor: c.surface }]}>
          {prefijo && (
            <Texto tono="variante" numberOfLines={1} style={{ paddingLeft: 12, flexShrink: 0 }}>
              {prefijo}
            </Texto>
          )}
          <TextInput
            value={valor}
            onChangeText={alCambiar}
            onFocus={() => setFoco(true)}
            onBlur={() => {
              setFoco(false);
              alSalir(valor);
            }}
            placeholder={placeholder}
            placeholderTextColor={c.onSurfaceVariant}
            accessibilityLabel={`Usuario de ${nombre}`}
            autoCapitalize="none"
            autoCorrect={false}
            spellCheck={false}
            style={[estilos.entradaRed, { color: c.onSurface, paddingLeft: prefijo ? 0 : 12 }]}
          />
        </View>
        {enlace ? (
          <BotonRed
            etiqueta={`Abrir mi ${nombre}`}
            deshabilitado={!usuario}
            alPulsar={() => void Linking.openURL(enlace(usuario))}
          >
            <ExternalLink size={15} strokeWidth={1.75} color={c.onSurfaceVariant} />
          </BotonRed>
        ) : (
          <BotonRed
            etiqueta={copiado ? 'Usuario copiado' : `Copiar mi usuario de ${nombre}`}
            deshabilitado={!usuario}
            alPulsar={() => void Clipboard.setStringAsync(usuario).then(() => setCopiado(true))}
          >
            {copiado ? (
              <Check size={15} strokeWidth={2} color={c.tertiary} />
            ) : (
              <Copy size={15} strokeWidth={1.75} color={c.onSurfaceVariant} />
            )}
          </BotonRed>
        )}
      </View>
    </View>
  );
}

function BotonRed({
  etiqueta,
  deshabilitado,
  alPulsar,
  children,
}: {
  etiqueta: string;
  deshabilitado: boolean;
  alPulsar: () => void;
  children: ReactNode;
}) {
  const { c } = useTema();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      disabled={deshabilitado}
      onPress={alPulsar}
      style={({ pressed }) => [
        estilos.botonRed,
        { borderColor: c.outlineVariant, opacity: deshabilitado ? 0.4 : 1 },
        pressed && { backgroundColor: c.surfaceContainer },
      ]}
    >
      {children}
    </Pressable>
  );
}

function PerfilGeneralEsqueleto() {
  const { c, oscuro, sombra } = useTema();
  const tarjeta = {
    backgroundColor: oscuro ? c.surfaceContainerLow : c.surface,
    boxShadow: oscuro ? undefined : sombra.sm,
  };
  return (
    <ZonaEsqueleto que="tu perfil">
      <View style={estilos.columna}>
        {[0, 1].map((i) => (
          <View key={i} style={[estilos.esqueleto, tarjeta]}>
            <Esqueleto ancho={128} alto={16} />
            <View style={{ height: 1, backgroundColor: c.outlineVariant }} />
            <Esqueleto ancho="100%" alto={92} radio={10} />
            <Esqueleto ancho="100%" alto={38} radio={10} />
            <Esqueleto ancho="100%" alto={38} radio={10} />
          </View>
        ))}
      </View>
    </ZonaEsqueleto>
  );
}

const estilos = StyleSheet.create({
  pupilo: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 12, padding: 16 },
  columna: { gap: 24 },
  red: { borderRadius: 12, padding: 16 },
  cabeceraRed: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  fichaRed: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  filaRed: { marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  campoRed: { flex: 1, minWidth: 0, height: 40, flexDirection: 'row', alignItems: 'center', borderRadius: 10, borderWidth: 1, overflow: 'hidden' },
  entradaRed: { flex: 1, minWidth: 0, height: '100%', paddingRight: 12, fontFamily: FUENTE.media, fontSize: 14 },
  botonRed: { width: 40, height: 40, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  esqueleto: { borderRadius: 16, padding: 20, gap: 16 },
});
