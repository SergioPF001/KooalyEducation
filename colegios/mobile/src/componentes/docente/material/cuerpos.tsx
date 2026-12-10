import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { FileText, Link as LinkIcon, Paperclip, Trash2, Video } from 'lucide-react-native';
import { formatoPeso, subirArchivo, type ArchivoLocal } from '@/api/archivos';
import { ErrorApi, mensajeAmable } from '@/api/errores';
import { sePuedeVer, useVistaArchivo } from '@/componentes/portal/VisorArchivo';
import { Texto } from '@/componentes/ui/Texto';
import {
  claveDeBloque,
  ESTILO_CONTENIDO,
  type BloqueArchivo,
  type BloqueEditable,
  type BloqueEnlace,
  type ContenidoTipo,
} from '@/datos/docente/material/tipos';
import { conHuecosDeTexto, esGuardable, esImagen, OPCIONES_CONTENIDO } from '@/datos/docente/material/util';
import { FUENTE, useTema } from '@/tema/tema';
import { EditorTextoEnriquecido } from './EditorTextoEnriquecido';
import { BotonFila, Campo, CampoMaterial, FilaAdjunto, HojaAdjuntar, SelectorTipo } from './piezas';

/**
 * El cuerpo de un material según su tipo (`cuerpos.tsx` de la web): cada
 * pestaña solo deja hacer lo suyo. Elegir «Video» no deja escribir un párrafo
 * ni adjuntar un Excel.
 */

/** ¿Lo que hay todavía cabe en este tipo? Clase admite todo; los demás, una pieza. */
export function encajaEnTipo(bloques: BloqueEditable[], tipo: ContenidoTipo): boolean {
  if (tipo === 'clase') return true;
  const real = bloques.filter(esGuardable);
  if (real.length === 0) return true;
  if (real.length > 1) return false;
  const [unico] = real;
  if (!unico) return true;
  if (tipo === 'pdf') return unico.tipo === 'archivo' && unico.nombre.toLowerCase().endsWith('.pdf');
  return unico.tipo === tipo;
}

const describirError = (problema: unknown, nombre: string) =>
  problema instanceof ErrorApi
    ? mensajeAmable(problema)
    : problema instanceof Error
      ? problema.message
      : `No se pudo subir ${nombre}`;

export function CuerpoMaterial({
  tipo,
  bloques,
  alCambiarTipo,
  alCambiarBloques,
}: {
  tipo: ContenidoTipo;
  bloques: BloqueEditable[];
  alCambiarTipo: (tipo: ContenidoTipo) => void;
  alCambiarBloques: (bloques: BloqueEditable[]) => void;
}) {
  const cambiarTipo = (siguiente: ContenidoTipo) => {
    if (siguiente === tipo) return;
    if (siguiente === 'clase') {
      alCambiarBloques(conHuecosDeTexto(bloques));
      alCambiarTipo('clase');
      return;
    }
    if (!encajaEnTipo(bloques, siguiente)) {
      Alert.alert('Cambiar el tipo', `Cambiar a «${ESTILO_CONTENIDO[siguiente].label}» vacía el contenido actual. ¿Continuar?`, [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Continuar',
          style: 'destructive',
          onPress: () => {
            alCambiarBloques([]);
            alCambiarTipo(siguiente);
          },
        },
      ]);
      return;
    }
    /* Ya encaja: solo se sueltan los renglones vacíos que dejó Clase. */
    alCambiarBloques(bloques.filter(esGuardable));
    alCambiarTipo(siguiente);
  };

  return (
    <>
      <Campo etiqueta="Tipo de contenido">
        <SelectorTipo opciones={OPCIONES_CONTENIDO} valor={tipo} alCambiar={cambiarTipo} />
      </Campo>
      {tipo === 'clase' && <CuerpoClase bloques={bloques} alCambiar={alCambiarBloques} />}
      {tipo === 'pdf' && <CuerpoPdf bloques={bloques} alCambiar={alCambiarBloques} />}
      {(tipo === 'video' || tipo === 'enlace') && <CuerpoEnlace tipo={tipo} bloques={bloques} alCambiar={alCambiarBloques} />}
    </>
  );
}

/**
 * Clase: la secuencia libre —un párrafo, una separata, otro párrafo, una
 * imagen—. Es el único contenedor que mezcla piezas y por eso mantiene los
 * huecos de texto entre adjuntos.
 */
export function CuerpoClase({ bloques, alCambiar }: { bloques: BloqueEditable[]; alCambiar: (b: BloqueEditable[]) => void }) {
  const { c } = useTema();
  const [hoja, setHoja] = useState(false);
  /* Lo vigente se lee por referencia: las subidas terminan después. */
  const vigentes = useRef(bloques);
  useEffect(() => {
    vigentes.current = bloques;
  }, [bloques]);
  const cambiar = (lista: BloqueEditable[]) => {
    vigentes.current = lista;
    alCambiar(lista);
  };
  const ponerBloques = (siguientes: BloqueEditable[]) => cambiar(conHuecosDeTexto(siguientes));
  const editarBloque = (clave: string, parche: Partial<BloqueEditable>) =>
    cambiar(vigentes.current.map((b) => (b.clave === clave ? ({ ...b, ...parche } as BloqueEditable) : b)));
  const quitar = (clave: string) => ponerBloques(vigentes.current.filter((b) => b.clave !== clave));

  /** Mueve un adjunto un puesto arriba o abajo dentro del texto. */
  const mover = (clave: string, delta: number) => {
    const lista = vigentes.current;
    const indice = lista.findIndex((b) => b.clave === clave);
    const destino = indice + delta * 2;
    if (indice < 0 || destino < 0 || destino >= lista.length) return;
    const siguientes = [...lista];
    const [pieza] = siguientes.splice(indice, 1);
    if (pieza) siguientes.splice(destino, 0, pieza);
    ponerBloques(siguientes);
  };

  /** Suben en cuanto se eligen; cada ficha se completa al terminar. */
  const adjuntar = (elegidos: ArchivoLocal[]) => {
    const nuevos: BloqueArchivo[] = elegidos.map((archivo) => ({
      clave: claveDeBloque(),
      tipo: esImagen(archivo.nombre) ? 'imagen' : 'archivo',
      archivoId: '',
      nombre: archivo.nombre,
      peso: formatoPeso(archivo.bytes),
      subiendo: true,
    }));
    ponerBloques([...vigentes.current, ...nuevos]);
    elegidos.forEach((archivo, i) => {
      const clave = nuevos[i]?.clave;
      if (!clave) return;
      void subirArchivo('contenido', archivo)
        .then((guardado) => editarBloque(clave, { archivoId: guardado.id, peso: formatoPeso(guardado.bytes), subiendo: false }))
        .catch((problema: unknown) => editarBloque(clave, { subiendo: false, fallo: describirError(problema, archivo.nombre) }));
    });
  };

  return (
    <View style={estilos.campo}>
      <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 13, lineHeight: 20 }}>Contenido</Texto>
      <Texto variante="detalle" tono="variante">
        Escribí acá y adjuntá lo que haga falta donde corresponda. Los alumnos lo leen en este mismo orden.
      </Texto>
      <View style={[estilos.caja, { borderColor: c.outlineVariant, backgroundColor: c.surface }]}>
        {bloques.map((bloque) => {
          if (bloque.tipo === 'texto') {
            return (
              <EditorTextoEnriquecido
                key={bloque.clave}
                valor={bloque.texto}
                html={bloque.html}
                alCambiar={(texto) => editarBloque(bloque.clave, { texto, html: true })}
              />
            );
          }
          if (bloque.tipo === 'archivo' || bloque.tipo === 'imagen') {
            return (
              <FilaAdjunto
                key={bloque.clave}
                bloque={bloque}
                alSubir={() => mover(bloque.clave, -1)}
                alBajar={() => mover(bloque.clave, 1)}
                alQuitar={() => quitar(bloque.clave)}
              />
            );
          }
          /* Un video o enlace suelto de una lección antigua se muestra en vez de perderse. */
          if ('url' in bloque) return <FilaEnlace key={bloque.clave} bloque={bloque} alQuitar={() => quitar(bloque.clave)} />;
          return null;
        })}
        <Pressable
          accessibilityRole="button"
          onPress={() => setHoja(true)}
          style={({ pressed }) => [
            estilos.adjuntar,
            { borderTopColor: c.outlineVariant, backgroundColor: pressed ? c.surfaceContainer : 'transparent' },
          ]}
        >
          <Paperclip size={15} strokeWidth={1.75} color={c.onSurfaceVariant} />
          <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 13, color: c.onSurfaceVariant }}>Adjuntar archivo</Texto>
        </Pressable>
      </View>
      <HojaAdjuntar visible={hoja} alCerrar={() => setHoja(false)} alElegir={adjuntar} />
    </View>
  );
}

function FilaEnlace({ bloque, alQuitar }: { bloque: BloqueEnlace; alQuitar: () => void }) {
  const { c } = useTema();
  const Icono = bloque.tipo === 'video' ? Video : LinkIcon;
  return (
    <View style={[estilos.filaEnlace, { borderColor: c.outlineVariant, backgroundColor: c.surfaceContainerLow }]}>
      <Icono size={16} strokeWidth={1.75} color={c.onSurfaceVariant} />
      <Texto numberOfLines={1} style={{ flex: 1, fontFamily: FUENTE.media, fontSize: 13 }}>
        {bloque.titulo || bloque.url}
      </Texto>
      <BotonFila etiqueta="Quitar" Icono={Trash2} alPulsar={alQuitar} peligro />
    </View>
  );
}

/** PDF: una sola pieza, y tiene que ser un PDF. */
export function CuerpoPdf({ bloques, alCambiar }: { bloques: BloqueEditable[]; alCambiar: (b: BloqueEditable[]) => void }) {
  const { c } = useTema();
  const [hoja, setHoja] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);
  const actual = bloques.find((b): b is BloqueArchivo => 'archivoId' in b);
  const { abrir, vista } = useVistaArchivo(actual?.archivoId ?? '', actual?.nombre ?? '');

  const elegir = ([archivo]: ArchivoLocal[]) => {
    if (!archivo) return;
    const esPdf = archivo.mime === 'application/pdf' || archivo.nombre.toLowerCase().endsWith('.pdf');
    if (!esPdf) {
      setFallo('Acá solo se puede adjuntar un PDF.');
      return;
    }
    setFallo(null);
    const clave = claveDeBloque();
    alCambiar([{ clave, tipo: 'archivo', archivoId: '', nombre: archivo.nombre, peso: formatoPeso(archivo.bytes), subiendo: true }]);
    void subirArchivo('contenido', archivo)
      .then((guardado) =>
        alCambiar([{ clave, tipo: 'archivo', archivoId: guardado.id, nombre: archivo.nombre, peso: formatoPeso(guardado.bytes) }]),
      )
      .catch((problema: unknown) => {
        setFallo(describirError(problema, archivo.nombre));
        alCambiar([]);
      });
  };

  return (
    <Campo etiqueta="Archivo PDF">
      {fallo && (
        <Texto accessibilityRole="alert" style={{ fontFamily: FUENTE.media, fontSize: 12, color: c.error }}>
          {fallo}
        </Texto>
      )}
      {actual ? (
        <View style={[estilos.pdf, { borderColor: c.outlineVariant, backgroundColor: c.surfaceContainerLow }]}>
          <FileText size={16} strokeWidth={1.75} color={c.onSurfaceVariant} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Texto numberOfLines={1} style={{ fontFamily: FUENTE.media }}>
              {actual.nombre}
            </Texto>
            <Texto variante="detalle" tono="variante">
              {actual.subiendo ? 'Subiendo…' : actual.peso}
            </Texto>
          </View>
          {actual.archivoId !== '' && sePuedeVer(actual.nombre) && (
            <Pressable accessibilityRole="button" onPress={() => void abrir()} hitSlop={6}>
              <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 13, color: c.primary }}>Ver</Texto>
            </Pressable>
          )}
          <BotonFila etiqueta="Quitar" Icono={Trash2} alPulsar={() => alCambiar([])} peligro />
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          onPress={() => setHoja(true)}
          style={({ pressed }) => [
            estilos.subirPdf,
            { borderColor: pressed ? c.primary : c.outlineVariant, backgroundColor: pressed ? c.surfaceContainer : 'transparent' },
          ]}
        >
          <FileText size={20} strokeWidth={1.75} color={c.primary} />
          <Texto style={{ fontFamily: FUENTE.seminegrita, color: c.primary }}>Subir PDF</Texto>
        </Pressable>
      )}
      <HojaAdjuntar visible={hoja} alCerrar={() => setHoja(false)} alElegir={elegir} soloPdf multiple={false} />
      {vista}
    </Campo>
  );
}

/** Video y Enlace: una sola dirección y un título opcional. */
export function CuerpoEnlace({
  tipo,
  bloques,
  alCambiar,
}: {
  tipo: 'video' | 'enlace';
  bloques: BloqueEditable[];
  alCambiar: (b: BloqueEditable[]) => void;
}) {
  const actual = bloques.find((b): b is BloqueEnlace => b.tipo === tipo);
  const url = actual?.url ?? '';
  const titulo = actual?.titulo ?? '';

  const escribir = (parche: { url?: string; titulo?: string }) => {
    const siguienteUrl = parche.url ?? url;
    const siguienteTitulo = parche.titulo ?? titulo;
    if (!siguienteUrl.trim() && !siguienteTitulo.trim()) {
      alCambiar([]);
      return;
    }
    alCambiar([
      { clave: actual?.clave ?? claveDeBloque(), tipo, url: siguienteUrl, ...(siguienteTitulo ? { titulo: siguienteTitulo } : {}) },
    ]);
  };

  return (
    <>
      <Campo etiqueta={tipo === 'video' ? 'Enlace del video' : 'Enlace'}>
        <CampoMaterial
          value={url}
          onChangeText={(v) => escribir({ url: v })}
          placeholder={tipo === 'video' ? 'https://youtube.com/...' : 'https://...'}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
        />
      </Campo>
      <Campo etiqueta="Título (opcional)">
        <CampoMaterial value={titulo} onChangeText={(v) => escribir({ titulo: v })} placeholder="Cómo lo ve el alumno en la lista" />
      </Campo>
    </>
  );
}

const estilos = StyleSheet.create({
  campo: { gap: 8 },
  caja: { borderWidth: 1, borderRadius: 16, overflow: 'hidden' },
  adjuntar: { flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, paddingHorizontal: 16, paddingVertical: 12 },
  filaEnlace: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    paddingLeft: 16,
    paddingRight: 8,
    paddingVertical: 8,
  },
  pdf: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 16, paddingLeft: 16, paddingRight: 6, paddingVertical: 8 },
  subirPdf: {
    height: 96,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
});
