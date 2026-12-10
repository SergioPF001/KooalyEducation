import { useEffect, useRef, useState } from "react";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import {
  Bold,
  Code,
  ImagePlus,
  Italic,
  Link,
  List,
  ListOrdered,
  LoaderCircle,
  SquareCode,
  type LucideIcon,
} from "lucide-react";
import { ErrorApi, mensajeAmable, subirArchivo } from "@kooaly/api";
import { aMarkdown } from "./markdownForo";

/* ────────────────────────────────────────────────────────────
   Campo de escritura del foro: una barra de formato encima de
   un editor que ya muestra el texto como quedará publicado.

   Por dentro es Tiptap; hacia fuera entrega Markdown
   (`markdownForo`), que es lo que guarda el servidor y lo que
   `CuerpoForo` sabe leer. El campo arranca siempre vacío: solo
   se usa para escribir posts y respuestas nuevos.

   Las imágenes suben al almacén de archivos y quedan en el
   cuerpo como `![nombre](archivo:<id>)`: el backend deja verlas
   a quien entra al foro del aula donde se publicaron.
   ──────────────────────────────────────────────────────────── */

/** Lo que admite el almacén para una imagen. */
const ACEPTA_IMAGEN = "image/jpeg,image/png,image/webp";

/** Alto de un renglón del editor, para traducir `filas` a un alto mínimo. */
const RENGLON = 24;

/**
 * Imagen del almacén. Recuerda el id del archivo, que es lo que se guarda; el
 * `src` es un blob local que solo sirve para verla mientras se escribe. Al
 * pegar HTML de fuera no entra ninguna imagen: no tendría archivo detrás.
 */
const ImagenArchivo = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      archivoId: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-archivo"),
        renderHTML: (attrs) => (attrs.archivoId ? { "data-archivo": attrs.archivoId } : {}),
      },
    };
  },
  parseHTML() {
    return [{ tag: "img[data-archivo]" }];
  },
});

export default function EditorForo({
  valor,
  onCambio,
  filas = 4,
  etiqueta,
  etiquetadoPor,
  autoFocus,
}: {
  /** Solo se lee para vaciar el editor cuando quien lo usa lo pone en "". */
  valor: string;
  onCambio: (markdown: string) => void;
  filas?: number;
  /** Nombre accesible del campo cuando no hay un rótulo visible. */
  etiqueta?: string;
  /** Id del rótulo visible que nombra al campo. */
  etiquetadoPor?: string;
  autoFocus?: boolean;
}) {
  const selectorImagen = useRef<HTMLInputElement>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState("");
  const [pidiendoEnlace, setPidiendoEnlace] = useState(false);

  /* La última versión de `onCambio`: el editor se crea una vez y su
     `onUpdate` no debe quedarse con la del primer render. */
  const alCambiar = useRef(onCambio);
  useEffect(() => {
    alCambiar.current = onCambio;
  }, [onCambio]);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        // Lo que el lector del foro no sabe pintar no se puede escribir.
        heading: false,
        blockquote: false,
        strike: false,
        underline: false,
        horizontalRule: false,
        link: {
          openOnClick: false,
          autolink: false,
          linkOnPaste: true,
          defaultProtocol: "https",
          isAllowedUri: (url, { defaultValidate }) =>
            defaultValidate(url) &&
            (/^(https?|mailto):/i.test(url) || !/^[a-z][\w+.-]*:/i.test(url)),
        },
      }),
      ImagenArchivo.configure({ allowBase64: false }),
    ],
    autofocus: autoFocus ? "end" : false,
    editorProps: {
      attributes: {
        class: "editor-foro px-3.5 py-2.5 text-[15px] leading-6 text-on-surface outline-none",
        style: `min-height: ${filas * RENGLON + 20}px`,
        role: "textbox",
        "aria-multiline": "true",
        ...(etiqueta ? { "aria-label": etiqueta } : {}),
        ...(etiquetadoPor ? { "aria-labelledby": etiquetadoPor } : {}),
      },
      handleKeyDown: (_vista, evento) => {
        if ((evento.ctrlKey || evento.metaKey) && evento.key.toLowerCase() === "k") {
          evento.preventDefault();
          setPidiendoEnlace(true);
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor }) => {
      alCambiar.current(editor.isEmpty ? "" : aMarkdown(editor.getJSON()));
    },
  });

  // Quien lo usa vacía el campo poniendo "" tras publicar o responder.
  useEffect(() => {
    if (valor === "" && editor && !editor.isEmpty) editor.commands.clearContent();
  }, [valor, editor]);

  const activos = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      negrita: e?.isActive("bold") ?? false,
      cursiva: e?.isActive("italic") ?? false,
      lista: e?.isActive("bulletList") ?? false,
      numerada: e?.isActive("orderedList") ?? false,
      enlace: e?.isActive("link") ?? false,
      codigo: e?.isActive("code") ?? false,
      bloque: e?.isActive("codeBlock") ?? false,
    }),
  });

  const subirImagen = async (archivo: File) => {
    if (!editor) return;
    setSubiendo(true);
    setError("");
    try {
      const subido = await subirArchivo("contenido", archivo);
      const nombre = archivo.name.replace(/\.[^.]+$/, "") || "imagen";
      editor
        .chain()
        .focus()
        .insertContent({
          type: "image",
          attrs: { src: URL.createObjectURL(archivo), alt: nombre, archivoId: subido.id },
        })
        .run();
    } catch (problema) {
      /* El aviso de tamaño se valida antes de subir y ya trae su propio
         texto; los fallos del servidor pasan por el mensaje amable. */
      setError(
        problema instanceof Error && !(problema instanceof ErrorApi)
          ? problema.message
          : `No se pudo subir la imagen: ${mensajeAmable(problema)}`,
      );
    } finally {
      setSubiendo(false);
    }
  };

  const alternarEnlace = () => {
    if (!editor) return;
    if (editor.isActive("link")) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
    } else {
      setPidiendoEnlace((v) => !v);
    }
  };

  return (
    <div className="flex flex-col gap-1.5">
      <div role="toolbar" aria-label="Formato" className="flex flex-wrap items-center gap-0.5">
        <BotonFormato
          Icono={Bold}
          rotulo="Negrita (Ctrl+B)"
          activo={activos?.negrita}
          onClick={() => editor?.chain().focus().toggleBold().run()}
        />
        <BotonFormato
          Icono={Italic}
          rotulo="Cursiva (Ctrl+I)"
          activo={activos?.cursiva}
          onClick={() => editor?.chain().focus().toggleItalic().run()}
        />
        <Separador />
        <BotonFormato
          Icono={List}
          rotulo="Lista"
          activo={activos?.lista}
          onClick={() => editor?.chain().focus().toggleBulletList().run()}
        />
        <BotonFormato
          Icono={ListOrdered}
          rotulo="Lista numerada"
          activo={activos?.numerada}
          onClick={() => editor?.chain().focus().toggleOrderedList().run()}
        />
        <Separador />
        <BotonFormato
          Icono={Link}
          rotulo={activos?.enlace ? "Quitar enlace" : "Enlace (Ctrl+K)"}
          activo={activos?.enlace || pidiendoEnlace}
          onClick={alternarEnlace}
        />
        <BotonFormato
          Icono={Code}
          rotulo="Código (Ctrl+E)"
          activo={activos?.codigo}
          onClick={() => editor?.chain().focus().toggleCode().run()}
        />
        <BotonFormato
          Icono={SquareCode}
          rotulo="Bloque de código"
          activo={activos?.bloque}
          onClick={() => editor?.chain().focus().toggleCodeBlock().run()}
        />
        <Separador />
        <BotonFormato
          Icono={subiendo ? LoaderCircle : ImagePlus}
          rotulo={subiendo ? "Subiendo imagen…" : "Imagen"}
          girando={subiendo}
          disabled={subiendo}
          onClick={() => selectorImagen.current?.click()}
        />
        <input
          ref={selectorImagen}
          type="file"
          accept={ACEPTA_IMAGEN}
          hidden
          onChange={(e) => {
            const archivo = e.target.files?.[0];
            e.target.value = "";
            if (archivo) void subirImagen(archivo);
          }}
        />
      </div>

      {pidiendoEnlace && editor && (
        <CampoEnlace editor={editor} onCerrar={() => setPidiendoEnlace(false)} />
      )}

      <EditorContent
        editor={editor}
        className="cursor-text rounded-lg border border-outline-variant bg-surface"
      />

      {error && (
        <p role="alert" className="text-xs leading-4 text-error">
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * La dirección de un enlace nuevo. Con texto seleccionado lo convierte en
 * enlace; sin selección, inserta la propia dirección ya enlazada.
 */
function CampoEnlace({ editor, onCerrar }: { editor: Editor; onCerrar: () => void }) {
  const [url, setUrl] = useState("");
  const [invalida, setInvalida] = useState(false);

  const aplicar = () => {
    const escrita = url.trim();
    if (!escrita) return;
    const href = /^[a-z][\w+.-]*:/i.test(escrita) ? escrita : `https://${escrita}`;
    if (!/^(https?|mailto):/i.test(href)) {
      setInvalida(true);
      return;
    }

    if (editor.state.selection.empty) {
      editor
        .chain()
        .focus()
        .insertContent({ type: "text", text: escrita, marks: [{ type: "link", attrs: { href } }] })
        .unsetMark("link")
        .insertContent(" ")
        .run();
    } else {
      editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
    }
    onCerrar();
  };

  return (
    <div className="flex items-center gap-2">
      <input
        autoFocus
        type="url"
        value={url}
        onChange={(e) => {
          setUrl(e.target.value);
          setInvalida(false);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            aplicar();
          } else if (e.key === "Escape") {
            // Que no cierre también el diálogo del post nuevo.
            e.stopPropagation();
            e.nativeEvent.stopImmediatePropagation();
            onCerrar();
            editor.commands.focus();
          }
        }}
        aria-label="Dirección del enlace"
        aria-invalid={invalida}
        placeholder="https://"
        className={`h-8 min-w-0 flex-1 rounded-lg border bg-surface px-3 text-sm text-on-surface outline-none placeholder:text-on-surface-variant focus:border-action focus:ring-[3px] focus:ring-brand-a20 ${
          invalida ? "border-error" : "border-outline-variant"
        }`}
      />
      <button
        type="button"
        onClick={aplicar}
        disabled={!url.trim()}
        className="flex h-8 items-center rounded-[7px] bg-action px-3 text-[13px] font-medium text-on-action outline-none transition-colors hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50"
      >
        Enlazar
      </button>
    </div>
  );
}

function BotonFormato({
  Icono,
  rotulo,
  onClick,
  activo,
  girando,
  disabled,
}: {
  Icono: LucideIcon;
  rotulo: string;
  onClick: () => void;
  activo?: boolean;
  girando?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      title={rotulo}
      aria-label={rotulo}
      aria-pressed={activo}
      disabled={disabled}
      /* Sin esto el clic le quita el foco al editor y el formato no se
         aplicaría sobre la selección. */
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`flex h-7 w-7 items-center justify-center rounded-md outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-wait ${
        activo
          ? "bg-surface-container text-on-surface"
          : "text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
      }`}
    >
      <Icono size={16} strokeWidth={1.75} className={girando ? "animate-spin" : undefined} />
    </button>
  );
}

function Separador() {
  return <span aria-hidden className="mx-1 h-4 w-px bg-outline-variant" />;
}
