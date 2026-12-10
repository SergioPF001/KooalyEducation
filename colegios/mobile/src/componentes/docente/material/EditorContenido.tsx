import { useState } from 'react';
import { View } from 'react-native';
import { Texto } from '@/componentes/ui/Texto';
import type { Bimestre, Contenido } from '@/datos/docente/material/tipos';
import { conHuecosDeTexto } from '@/datos/docente/material/util';
import { useRotuloPeriodo } from '@/datos/periodos';
import { FUENTE } from '@/tema/tema';
import { CuerpoMaterial } from './cuerpos';
import { MarcoEditor } from './MarcoEditor';
import { AvisoFallo, CabeceraLector, Campo, CampoMaterial } from './piezas';

/**
 * Edición de una lección ya guardada: el título y su cuerpo
 * (`EditorContenido` de la web). Trabaja sobre un borrador propio: hasta que
 * no se guarda, el temario queda intacto y «Cancelar» deja todo como estaba.
 */
export function EditorContenido({
  contenido,
  bimestre,
  guardando,
  fallo,
  alGuardar,
  alCancelar,
  alEliminar,
}: {
  contenido: Contenido;
  bimestre: Bimestre;
  guardando: boolean;
  fallo: string | null;
  alGuardar: (editado: Contenido) => void;
  alCancelar: () => void;
  alEliminar: () => void;
}) {
  const { singular } = useRotuloPeriodo();
  const [borrador, setBorrador] = useState<Contenido>(() => ({
    ...contenido,
    /* Los huecos de texto son solo de Clase: Video, PDF o Enlace guardan una pieza. */
    bloques: contenido.tipo === 'clase' ? conHuecosDeTexto(contenido.bloques) : contenido.bloques,
  }));
  const [inicial] = useState(() => JSON.stringify(borrador));

  const cambiar = <K extends keyof Contenido>(campo: K, valor: Contenido[K]) => setBorrador((prev) => ({ ...prev, [campo]: valor }));
  const subiendo = borrador.bloques.some((b) => 'subiendo' in b && b.subiendo);
  const sinTitulo = !borrador.titulo.trim();

  return (
    <MarcoEditor
      actual="Editar material"
      sucio={JSON.stringify(borrador) !== inicial}
      guardando={guardando}
      rotuloGuardar="Guardar cambios"
      puedeGuardar={!sinTitulo && !subiendo}
      alGuardar={() => alGuardar({ ...borrador, titulo: borrador.titulo.trim() })}
      alCancelar={alCancelar}
      alEliminar={alEliminar}
    >
      <CabeceraLector
        estado={borrador.publicado ? 'Publicado' : 'Borrador'}
        publicado={borrador.publicado}
        alAlternar={() => cambiar('publicado', !borrador.publicado)}
      />

      <Texto tono="variante" style={{ fontFamily: FUENTE.media, fontSize: 13, lineHeight: 20 }}>
        Editando material del {singular} {bimestre.numero} — {bimestre.titulo}
      </Texto>

      <Campo etiqueta="Título del material">
        <CampoMaterial
          value={borrador.titulo}
          onChangeText={(v) => cambiar('titulo', v)}
          placeholder={`Ej: Presentación del ${singular.toLowerCase()}`}
        />
      </Campo>

      <CuerpoMaterial
        tipo={borrador.tipo}
        bloques={borrador.bloques}
        alCambiarTipo={(t) => cambiar('tipo', t)}
        alCambiarBloques={(b) => cambiar('bloques', b)}
      />

      {subiendo && (
        <Texto variante="detalle" tono="variante" style={{ fontFamily: FUENTE.media }}>
          Esperá a que termine la subida para guardar.
        </Texto>
      )}
      {fallo && (
        <View>
          <AvisoFallo>{fallo}</AvisoFallo>
        </View>
      )}
    </MarcoEditor>
  );
}
